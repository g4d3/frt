/* Exposure engine: pure functions, no DOM. Works in the browser (window.FRT) and in Node (require). */
(function (api) {
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.FRT = api;
})((function () {
  'use strict';

  // ---------- CSV ----------
  function parseCSV(text) {
    const rows = []; let row = [], field = '', q = false;
    text = String(text).replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
        else field += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else field += c;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    const live = rows.filter(r => r.some(x => x.trim() !== '') && !String(r[0]).trim().startsWith('#'));
    if (!live.length) return [];
    const head = live[0].map(h => h.trim());
    return live.slice(1).map(r => {
      const o = {}; head.forEach((h, i) => { o[h] = (r[i] || '').trim(); }); return o;
    });
  }
  const list = s => String(s || '').split(';').map(x => x.trim()).filter(Boolean);
  const lc = s => s.toLowerCase();

  // ---------- Database ----------
  function buildDB(raw) {
    const db = { countries: [], byIso: {}, byNum: {}, byName: {}, exposures: [], expById: {},
      pathogens: {}, rules: [], alerts: [], areas: [], hcid: [], hcidBy: {}, version: (raw.version || '').trim(), problems: [] };
    raw.countries.forEach(c => {
      const areaTags = list(c.area_tags).map(lc);
      const tags = Array.from(new Set(list(c.tags).concat(list(c.area_tags))));
      const core = ['global', lc(c.iso3), lc(c.region), lc(c.subregion)];
      // tokens = everything that can apply somewhere in the country; baseTokens = applies country-wide
      const country = Object.assign({}, c, { tags, areaTags,
        tokens: new Set(core.concat(tags.map(lc))),
        baseTokens: new Set(core.concat(tags.map(lc).filter(t => !areaTags.includes(t)))) });
      db.countries.push(country);
      db.byIso[c.iso3] = country;
      if (c.iso_num) db.byNum[String(parseInt(c.iso_num, 10))] = country;
      [c.name].concat(list(c.aliases)).forEach(n => { db.byName[lc(n)] = country; });
    });
    db.countries.sort((a, b) => a.name.localeCompare(b.name));
    raw.exposures.forEach(e => { db.exposures.push(e); db.expById[e.id] = e; });
    raw.pathogens.forEach(p => {
      db.pathogens[p.id] = Object.assign({}, p, {
        min: num(p.inc_min_days), max: num(p.inc_max_days),
        hcid: lc(p.hcid || '') === 'yes', window: num(p.risk_window_days), prio: num(p.priority) ?? 5 });
    });
    const known = new Set(['global']);
    db.countries.forEach(c => [c.iso3, c.region, c.subregion].concat(c.tags || [], c.areaTags || []).forEach(t => t && known.add(lc(t))));
    raw.rules.forEach((r, i) => {
      list(r.where).concat(list(r.except)).forEach(t => { if (!known.has(lc(t))) db.problems.push(`exposure_map row ${i + 1}: unknown place or tag "${t}"`); });
      if (!db.expById[r.exposure]) db.problems.push(`exposure_map row ${i + 1}: unknown exposure "${r.exposure}"`);
      if (!db.pathogens[r.pathogen]) db.problems.push(`exposure_map row ${i + 1}: unknown pathogen "${r.pathogen}"`);
      db.rules.push(Object.assign({}, r, { w: list(r.where).map(lc), x: list(r.except).map(lc) }));
    });
    (raw.alerts || []).forEach(a => db.alerts.push(Object.assign({}, a, { w: list(a.where).map(lc) })));
    // areas: metadata only ({id, name, tags, note}); geometry stays in the app
    (raw.areas || []).forEach(a => db.areas.push({ id: a.id, name: a.name, note: a.note || '', tags: list(a.tags).map(lc), countries: list(a.countries) }));
    (raw.hcid || []).forEach((h, i) => {
      if (!db.pathogens[h.hcid]) { db.problems.push(`hcid_risk row ${i + 1}: unknown pathogen "${h.hcid}"`); return; }
      if (!db.byIso[h.country]) db.problems.push(`hcid_risk row ${i + 1}: unknown country "${h.country}"`);
      if (h.area && !db.areas.some(a => a.id === h.area)) db.problems.push(`hcid_risk row ${i + 1}: area "${h.area}" not in areas.geojson`);
      const row = Object.assign({}, h, { show: lc(h.show || 'yes') !== 'no' });
      db.hcid.push(row); (db.hcidBy[h.country] = db.hcidBy[h.country] || []).push(row);
    });
    return db;
  }
  function num(v) { const n = parseFloat(v); return isNaN(n) ? null : n; }

  function applies(country, w, x) {
    if (!country) return false;
    return ok(country.tokens, w, x);
  }
  function ok(t, w, x) { return w.some(k => t.has(k)) && !(x || []).some(k => t.has(k)); }

  /** Matching context for a stop (or a bare ISO3 code = whole country, no pin). */
  function ctxFor(db, stopOrIso) {
    const stop = typeof stopOrIso === 'string' ? { iso3: stopOrIso } : stopOrIso;
    const c = db.byIso[stop.iso3]; if (!c) return null;
    const pin = stop.lat != null && stop.lng != null && stop.lat !== '';
    const areaTags = [].concat(...(stop.areas || []).map(a => a.tags || [])).map(lc);
    const hcidSet = new Set((db.hcidBy[c.iso3] || []).filter(h => h.show).map(h => h.hcid));
    return { c, pin, hcidSet, base: c.baseTokens,
      tokens: pin ? new Set([...c.baseTokens, ...areaTags]) : c.tokens,
      full: new Set([...c.tokens, ...areaTags]) };
  }
  /** -> null if the rule does not apply; else {dep} where dep = area-limited and not assessed (no pin) */
  function matchRule(ctx, r, p) {
    // HCIDs: the countries come from hcid_risk.csv (show = yes), not from the rule's "where".
    if (p && p.hcid) return ctx.hcidSet.has(p.id) ? { dep: false, viaArea: false } : null;
    if (!ok(ctx.tokens, r.w, r.x)) return null;
    return { dep: !ctx.pin && !ok(ctx.base, r.w, r.x), viaArea: ctx.pin && !ok(ctx.base, r.w, r.x) };
  }
  function rulesFor(db, stopOrIso, exposureId) {
    const ctx = ctxFor(db, stopOrIso); if (!ctx) return [];
    const out = [];
    db.rules.forEach(r => {
      if (r.exposure !== exposureId || !db.pathogens[r.pathogen]) return;
      const m = matchRule(ctx, r, db.pathogens[r.pathogen]); if (m) out.push(Object.assign({}, r, m));
    });
    return out;
  }
  /** Rules that apply somewhere in the country but not at this pin (area-limited). */
  function excludedFor(db, stop) {
    const ctx = ctxFor(db, stop); if (!ctx || !ctx.pin) return [];
    const exps = (stop.transit ? [] : ['any']).concat(stop.exposures || []);
    // pathogens already listed at this pin (by any ticked exposure) are not repeated as "not at this pin"
    const listed = new Set(db.rules.filter(r => exps.includes(r.exposure) && db.pathogens[r.pathogen] &&
      matchRule(ctx, r, db.pathogens[r.pathogen])).map(r => r.pathogen));
    const out = [], byKey = {};
    db.rules.forEach(r => {
      if (!exps.includes(r.exposure) || !db.pathogens[r.pathogen] || db.pathogens[r.pathogen].hcid || listed.has(r.pathogen)) return;
      if (ok(ctx.tokens, r.w, r.x) || !ok(ctx.full, r.w, r.x)) return;
      const names = db.areas.filter(a => (!a.countries.length || a.countries.includes(ctx.c.iso3)) &&
        a.tags.some(t => r.w.includes(t) && ctx.c.areaTags.includes(t))).map(a => a.name);
      const k = r.exposure + '|' + r.pathogen;
      if (byKey[k]) { names.forEach(n => { if (!byKey[k].areaNames.includes(n)) byKey[k].areaNames.push(n); }); return; }
      byKey[k] = Object.assign({}, r, { areaNames: names }); out.push(byKey[k]);
    });
    return out;
  }
  /** exposure id -> number of distinct pathogens it maps to for this stop (or whole country) */
  function relevantExposures(db, stopOrIso) {
    const ctx = ctxFor(db, stopOrIso), out = {};
    if (!ctx) return out;
    db.rules.forEach(r => {
      if (matchRule(ctx, r, db.pathogens[r.pathogen])) (out[r.exposure] = out[r.exposure] || new Set()).add(r.pathogen);
    });
    Object.keys(out).forEach(k => { out[k] = out[k].size; });
    return out;
  }
  /** HCIDs listed by local and partner source rows for a stop's country, with area, timing and exposure links. Lists only – no risk estimate. */
  function hcidFor(db, s, onset, today) {
    const c = db.byIso[s.iso3]; if (!c) return [];
    const pin = s.lat != null && s.lng != null;
    const inside = new Set((s.areas || []).map(a => a.id));
    const by = {};
    (db.hcidBy[c.iso3] || []).filter(h => h.show).forEach(h => {
      const p = db.pathogens[h.hcid]; if (!p) return;
      const e = by[p.id] || (by[p.id] = { p, country: null, areas: [] });
      if (h.area) {
        const a = db.areas.find(x => x.id === h.area);
        e.areas.push({ row: h, name: a ? a.name : h.area, inside: pin ? inside.has(h.area) : null });
      } else e.country = h;
    });
    const expFor = pid => Array.from(new Set(db.rules.filter(r => r.pathogen === pid && r.exposure !== 'any').map(r => r.exposure)));
    // previous travel: year only, so use 31 December of that year (the latest it could have ended)
    const D = s.previous ? (prevYear(s) ? dayNum(prevYear(s) + '-12-31') : null) : (dayNum(s.depart) ?? dayNum(s.arrive)), O = dayNum(onset), T = dayNum(today);
    return Object.values(by).map(e => {
      const w = e.p.window || 21; let win;
      if (D == null) win = { state: 'nodates', text: 'add dates to apply the ' + w + '-day window' };
      else if (O != null) win = (O - D) <= w ? { state: 'in', text: `left ${O - D} d before onset – within the ${w}-day window` }
        : { state: 'out', text: `left ${O - D} d before onset – outside the ${w}-day window` };
      else win = (T - D) <= w ? { state: 'in', text: `left ${T - D} d ago – within the ${w}-day window` }
        : { state: 'noonset', text: `left ${T - D} d ago – add onset date to apply the ${w}-day window` };
      const exps = expFor(e.p.id);
      const ticked = exps.filter(x => (s.exposures || []).includes(x));
      return Object.assign(e, { win, ticked, ask: exps.filter(x => !ticked.includes(x)) });
    }).sort((a, b) => a.p.name.localeCompare(b.p.name));
  }

  function alertsFor(db, iso3, today) {
    const c = db.byIso[iso3];
    return db.alerts.filter(a => applies(c, a.w, [])).map(a => Object.assign({}, a, {
      stale: !!(a.review_by && today && a.review_by < today) }));
  }

  // ---------- Dates ----------
  function dayNum(s) {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5;
  }
  function timing(stop, onset, p) {
    const A = dayNum(stop.arrive), D = dayNum(stop.depart) ?? A, O = dayNum(onset);
    if (A == null || O == null || p.min == null || p.max == null) return { status: 'unknown' };
    const lo = O - D, hi = O - A; // days from exposure to onset: [lo, hi]
    if (hi < 0) return { status: 'before', lo, hi };
    if (hi < p.min) return { status: 'early', lo, hi };
    if (lo > p.max) return { status: 'late', lo, hi };
    return { status: 'fits', lo, hi };
  }
  const TIMING_LABEL = {
    fits: 'timing fits', early: 'onset sooner than usual incubation', late: 'beyond usual incubation',
    before: 'onset before arrival', unknown: 'timing not assessed' };
  const TIMING_RANK = { fits: 0, unknown: 1, late: 2, early: 3, before: 4 };

  // ---------- Analysis ----------
  function analyse(db, trip, today) {
    const stops = sortStops(trip.stops), labels = stopLabels(stops);
    const summary = {}; const hcid = [];
    const out = stops.map((s, i) => {
      const c = db.byIso[s.iso3];
      const res = { n: labels[i], previous: !!s.previous, transit: !!s.transit, stop: s, country: c, alerts: c ? alertsFor(db, s.iso3, today) : [], groups: [], excluded: [], hcid: [] };
      if (!c) return res;
      res.pin = s.lat != null && s.lng != null;
      res.areas = (s.areas || []).map(a => a.name);
      res.excluded = excludedFor(db, s);
      res.hcid = hcidFor(db, s, trip.onset, today);
      res.hcid.forEach(h => { if (h.win.state === 'in') hcid.push({ p: h.p, n: labels[i], country: c.name }); });
      const add = (label, exp, items) => {
        const seen = {};
        items.forEach(it => {
          const p = db.pathogens[it.pathogen]; if (!p) return;
          if (seen[p.id]) {
            if (it.note && !seen[p.id].notes.includes(it.note)) seen[p.id].notes.push(it.note);
            if (!it.dep) seen[p.id].dep = false;
            return;
          }
          const t = timing(s, trip.onset, p);
          seen[p.id] = { p, notes: it.note ? [it.note] : [], src: it.source || '', t, dep: !!it.dep };
        });
        const list = Object.values(seen).sort((a, b) =>
          (TIMING_RANK[a.t.status] - TIMING_RANK[b.t.status]) || (a.p.prio - b.p.prio) || a.p.name.localeCompare(b.p.name));
        if (list.length) res.groups.push({ label, exp, items: list });
        list.forEach(x => {
          const k = x.p.id;
          const e = summary[k] || (summary[k] = { p: x.p, best: x.t.status, where: {}, dep: true });
          if (!x.dep) e.dep = false;
          if (TIMING_RANK[x.t.status] < TIMING_RANK[e.best]) e.best = x.t.status;
          const key = `${i + 1}. ${c.name}`, why = exp === 'any' ? 'any stay' : label;
          (e.where[key] = e.where[key] || []).includes(why) || e.where[key].push(why);
        });
      };
      const base = (s.transit ? [] : rulesFor(db, s, 'any')).concat(res.alerts.filter(a => a.pathogen)
        .map(a => ({ pathogen: a.pathogen, note: 'CURRENT OUTBREAK: ' + a.title, source: a.source_url })));
      add(s.transit ? 'Transit through ' + c.name : 'Any stay in ' + c.name, 'any', base);
      (s.exposures || []).forEach(eid => {
        const e = db.expById[eid]; if (!e || eid === 'any') return;
        add(e.label, eid, rulesFor(db, s, eid));
      });
      return res;
    });


    const sumList = Object.values(summary).sort((a, b) =>
      (TIMING_RANK[a.best] - TIMING_RANK[b.best]) || (a.p.prio - b.p.prio) || a.p.name.localeCompare(b.p.name));
    return { stops: out, summary: sumList, hcid };
  }

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function prevYear(s) { return String(s.prevYear || s.prevFrom || '').slice(0, 4); }
  function fmtMonth(ym) { const m = /^(\d{4})-(\d{2})/.exec(ym || ''); return m ? `${MONTHS[+m[2] - 1]} ${m[1]}` : '?'; }
  // "P1, P2…" for previous travel, "1, 2…" for the current trip
  function stopLabels(sorted) { let p = 0, c = 0; return sorted.map(s => s.previous ? 'P' + (++p) : String(++c)); }
  function stopDates(s, arrow) {
    if (s.previous) return prevYear(s) || '?';
    return `${s.arrive || '?'}${arrow || ' to '}${s.depart || '?'}`;
  }
  // Previous travel (month/year only) comes first, in date order, then the current trip.
  function sortStops(stops) {
    return stops.slice().sort((a, b) => {
      if (!!a.previous !== !!b.previous) return a.previous ? -1 : 1;
      if (a.previous) { const x = prevYear(a) || '9999', y = prevYear(b) || '9999'; return x < y ? -1 : x > y ? 1 : 0; }
      const x = dayNum(a.arrive), y = dayNum(b.arrive);
      if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return x - y;
    });
  }

  // ---------- Links ----------
  function slug(s) {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[()']/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  function links(c) {
    return [
      ['NaTHNaC country page', 'https://travelhealthpro.org.uk/countries/' + (c.nathnac_slug || slug(c.name))],
      ['NaTHNaC outbreak surveillance', 'https://travelhealthpro.org.uk/outbreaks'],
      ['UKHSA HCID country-specific risk', 'https://www.gov.uk/guidance/high-consequence-infectious-disease-country-specific-risk'],
      ['CDC Yellow Book: malaria & yellow fever by country', 'https://www.cdc.gov/yellow-book/hcp/preparing-international-travelers/yellow-fever-vaccine-and-malaria-prevention-information-by-country.html']
    ];
  }

  // ---------- Text report ----------
  const CLINICAL_REVIEW_WARNING = 'WARNING: EDUCATIONAL TOOL ONLY. Clinical review is incomplete. Local outbreak figures, Nipah area coverage and HCID rows require re-check against current sources. Confirm against current UKHSA, NaTHNaC, ECDC and original sources before any clinical use.';
  const DRAFT_FEED_STATUS = 'draft-unverified';
  const DRAFT_FEED_WARNING = 'WARNING: DRAFT / UNVERIFIED PARTNER DATA. Outbreak Watch material is not verified or approved for clinical use. Confirm against current UKHSA, NaTHNaC or the original sources.';
  const rowIsDraft = row => !!row && row.feed_status === DRAFT_FEED_STATUS;
  const rowSourceLabel = row => {
    if (!row) return '';
    if (row.feed) return row.feed_label || 'Partner feed';
    const source = String(row.source || '').trim();
    return source && !/^UKHSA\b/i.test(source) ? source : 'UKHSA';
  };
  const hcidSourceRows = h => [h.country].concat((h.areas || []).map(a => a.row)).filter(Boolean);
  const hcidHasFeed = h => hcidSourceRows(h).some(row => row.feed);
  const hcidIsDraft = h => hcidSourceRows(h).some(rowIsDraft);
  const hcidLabels = rows => Array.from(new Set(rows.flatMap(hcidSourceRows).map(rowSourceLabel).filter(Boolean)));
  const hcidLabel = rows => hcidLabels(rows).join(' / ') || 'local sources';
  const resultHasFeedHcid = result => result.stops.some(r => r.hcid.some(hcidHasFeed));
  const resultHasDraftFeed = result => result.stops.some(r =>
    r.alerts.some(rowIsDraft) || r.hcid.some(hcidIsDraft));
  function fmtDays(lo, hi) { return lo === hi ? `${lo} d` : `${Math.max(lo, 0)}–${hi} d`; }
  function incShort(p) { return p.max >= 365 ? `${p.min} d – ${Math.round(p.max / 365)} y` : fmtDays(p.min, p.max); }
  // Short report: dates, activities, pathogen names + incubation. Built to paste into a clerking note.
  function renderShort(db, trip, result, meta) {
    const L = [], push = s => L.push(s);
    const wrap = (s, ind) => wrapText(s, 72 - ind).map(x => ' '.repeat(ind) + x);
    const expLab = id => { const e = db.expById[id] || {}; return e.short || e.label || id; };
    const flag = { early: 'onset sooner than usual incubation', late: 'outside usual incubation', before: 'onset before arrival' };
    const part = meta.part || 'both';
    push(part === 'pathogens' ? 'POSSIBLE PATHOGENS BY PLACE' : 'TRAVEL & EXPOSURE HISTORY');
    push(`Generated: ${meta.now}   Exposure database version: ${db.version || 'unknown'}`);
    push('Lists POSSIBLE exposures by geography only.');
    wrap(CLINICAL_REVIEW_WARNING, 0).forEach(push);
    if (resultHasDraftFeed(result)) wrap(DRAFT_FEED_WARNING, 0).forEach(push);
    push('');
    push(`Fever onset: ${trip.onset || 'not recorded'}   Returned to UK: ${trip.returned || 'not recorded'}`);
    if (trip.notes) wrap('Notes: ' + trip.notes, 0).forEach(push);
    // 1. itinerary: places, dates, coordinates, activities (previous travel first)
    const itin = r => {
      const s = r.stop, c = r.country;
      const where = `${c ? c.name : 'Country not set'}${s.place ? ' – ' + s.place : ''}`;
      const xy = s.lat != null ? ` (${(+s.lat).toFixed(3)}, ${(+s.lng).toFixed(3)})` : ' (no map pin)';
      wrap(`${r.n}. ${stopDates(s)}  ${where}${s.transit ? ' (transit only)' : ''}${xy}`, 0).forEach((ln, i) => push(i ? '   ' + ln : ln));
      const acts = (s.exposures || []).filter(id => id !== 'any').map(expLab);
      wrap('Activities: ' + (acts.length ? acts.join('; ') : (s.transit ? 'transit only' : 'none recorded')), 3).forEach(push);
      if (s.other) wrap('Other: ' + s.other, 3).forEach(push);
    };
    const prev = result.stops.filter(r => r.previous), cur = result.stops.filter(r => !r.previous);
    if (part !== 'pathogens') {
      if (prev.length) { push(''); push('PREVIOUS TRAVEL'); prev.forEach(itin); }
      push('');
      push(prev.length ? 'ITINERARY – THIS TRIP' : 'ITINERARY');
      cur.forEach(itin);
      if (part === 'itinerary') return L.join('\n') + '\n';
    }
    // 2. detailed itinerary: possible pathogens and incubation periods
    push('');
    push('DETAILED ITINERARY – POSSIBLE PATHOGENS (INCUBATION)');
    prev.concat(cur).forEach(r => {
      const s = r.stop, c = r.country;
      const ago = (!s.previous && trip.onset && s.depart) ? ` (left ${dayNum(trip.onset) - dayNum(s.depart)} d before onset)` : '';
      push('');
      push(`${r.n}. ${c ? c.name : 'Country not set'}${s.place ? ' – ' + s.place : ''}: ${stopDates(s)}${s.previous ? ' (previous travel)' : ''}${s.transit ? ' (transit only)' : ''}${ago}`);
      if (!c) return;
      if (!s.previous) r.alerts.forEach(a => wrap('Current outbreak' + (rowIsDraft(a) ? ' (DRAFT / UNVERIFIED)' : '') + ': ' + a.title, 3).forEach(push));
      if (r.hcid.length) {
        const nm = h => {
          const ins = h.areas.filter(a => a.inside === true);
          const where = (!h.country && h.areas.length) ? (ins.length ? ' [pin in reported area]' : (h.areas[0].inside === null ? ' [area not assessed]' : ' [pin outside reported area]')) : '';
          return h.p.name.split(' – ')[0] + where;
        };
        const grp = { in: [], out: [], other: [] };
        r.hcid.forEach(h => (grp[h.win.state] || grp.other).push(nm(h)));
        const parts = [];
        if (grp.in.length) parts.push('left within incubation window: ' + grp.in.join('; '));
        if (grp.out.length) parts.push('outside window: ' + grp.out.join('; '));
        if (grp.other.length) parts.push('window not assessed: ' + grp.other.join('; '));
        wrap('HCIDs reported (' + hcidLabel(r.hcid) + ') – ' + parts.join('. '), 3).forEach(push);
      }
      const seen = {};
      r.groups.forEach(g => g.items.forEach(x => {
        const e = seen[x.p.id]; if (!e) seen[x.p.id] = x; else if (!x.dep) e.dep = false;
      }));
      const items = Object.values(seen).filter(x => !x.p.hcid).sort((a, b) =>
        (TIMING_RANK[a.t.status] - TIMING_RANK[b.t.status]) || (a.p.prio - b.p.prio) || a.p.name.localeCompare(b.p.name));
      const fits = items.filter(x => !flag[x.t.status]), misfit = items.filter(x => flag[x.t.status]);
      if (fits.length) {
        push('   Possible pathogens (incubation):');
        fits.forEach(x => {
          const extra = x.dep ? 'area not assessed' : '';
          wrap(`- ${x.p.name} (${incShort(x.p)})${extra ? ' – ' + extra : ''}`, 5).forEach((ln, i) => push(i ? '  ' + ln : ln));
        });
      }
      if (misfit.length) wrap('Timing outside usual incubation: ' + misfit.map(x => `${x.p.name} (${incShort(x.p)})${x.dep ? ' [area not assessed]' : ''}`).join('; '), 3).forEach(push);
      const ex = Array.from(new Set(r.excluded.map(x => (db.pathogens[x.pathogen] || {}).name).filter(Boolean)));
      if (ex.length) wrap(`Elsewhere in ${c.name}, not at this pin: ` + ex.join('; '), 3).forEach(push);
    });
    return L.join('\n') + '\n';
  }

  function renderText(db, trip, result, meta) {
    if (!meta.detailed) return renderShort(db, trip, result, meta);
    const L = []; const hr = '='.repeat(72), sub = '-'.repeat(72);
    const push = s => L.push(s);
    const wrap = (s, ind) => wrapText(s, 72 - ind).map(x => ' '.repeat(ind) + x);
    push(hr);
    push('FEVER IN THE RETURNING TRAVELLER – TRAVEL & EXPOSURE HISTORY');
    push(hr);
    push(`Generated: ${meta.now}    Exposure database version: ${db.version || 'unknown'}`);
    push('Lists POSSIBLE exposures by geography only.');
    wrap(CLINICAL_REVIEW_WARNING, 0).forEach(push);
    if (resultHasDraftFeed(result)) wrap(DRAFT_FEED_WARNING, 0).forEach(push);
    push('');
    push('TRAVEL SUMMARY');
    push(`  Fever onset:        ${trip.onset || 'not recorded'}`);
    push(`  Returned to UK:     ${trip.returned || 'not recorded'}`);
    push(`  Countries visited:  ${result.stops.length}`);
    result.stops.forEach(r => {
      const s = r.stop;
      const ago = (trip.onset && s.depart) ? `  (left ${dayNum(trip.onset) - dayNum(s.depart)} d before onset)` : '';
      push(`   ${r.n}. ${(r.country ? r.country.name : 'Country not set')}${s.place ? ' – ' + s.place : ''}: ${stopDates(s, ' → ')}${s.previous ? ' (previous travel)' : ''}${ago}`);
    });
    if (trip.notes) { push(''); push('GENERAL NOTES'); wrap(trip.notes, 2).forEach(push); }
    push('');

    push(sub);
    push('HCIDs REPORTED BY ' + hcidLabel(result.stops.flatMap(r => r.hcid)).toUpperCase() + ' FOR THE COUNTRIES VISITED');
    push(sub);
    wrap('From the labelled local and partner source rows shown below. Local rows are principally UKHSA; Expert and other local sources are named explicitly. Lists what has been reported – not a risk estimate. Risk assessment: ACDP VHF algorithm / UKHSA airborne-HCID guidance; Imported Fever Service 0844 778 8990.', 2).forEach(push);
    const expLab = id => { const e = db.expById[id] || {}; return e.short || e.label || id; };
    result.stops.forEach(r => {
      if (!r.country) return;
      push('');
      push(`  Stop ${r.n}: ${r.country.name}${r.stop.place ? ' – ' + r.stop.place : ''}`);
      if (!r.hcid.length) { push(resultHasFeedHcid(result) ? '    No HCIDs listed in the local or partner source rows for this country.' : '    No HCIDs listed in the local source rows for this country.'); return; }
      r.hcid.forEach(h => {
        const head = `${h.p.name}${h.p.hcid_group ? ' [' + h.p.hcid_group + ']' : ''}${hcidIsDraft(h) ? ' [DRAFT / UNVERIFIED PARTNER ROW]' : ''}`;
        wrapText(head, 66).forEach((ln, i) => push((i ? '      ' : '    * ') + ln));
        if (h.country) {
          const source = rowSourceLabel(h.country).toUpperCase();
          wrap(`${source} ${r.country.iso3}: ${h.country.category_text}, ${h.country.last_reported}${rowIsDraft(h.country) ? ' – DRAFT / UNVERIFIED' : ''}${hcNote(h.country.notes) ? ' – ' + hcNote(h.country.notes) : ''}`, 6).forEach(push);
        }
        const ins = h.areas.filter(a => a.inside === true), outs = h.areas.filter(a => a.inside !== true);
        ins.forEach(a => wrap(`PIN IS INSIDE: ${a.name} [${rowSourceLabel(a.row)}] – ${a.row.category_text}, ${a.row.last_reported}${rowIsDraft(a.row) ? ' – DRAFT / UNVERIFIED' : ''}${a.row.notes ? '. ' + a.row.notes : ''}`, 6).forEach(push));
        if (outs.length) wrap((h.areas[0].inside === null ? 'No pin – areas not assessed: ' : 'Also reported in (pin outside): ') + outs.map(a => `${a.name} [${rowSourceLabel(a.row)}${rowIsDraft(a.row) ? '; DRAFT / UNVERIFIED' : ''}]`).join('; '), 6).forEach(push);
        wrap('Timing: ' + h.win.text, 6).forEach(push);
        if (h.p.reservoir_vector) wrap('Spread: ' + h.p.reservoir_vector, 6).forEach(push);
        if (h.p.season) wrap('Season: ' + h.p.season, 6).forEach(push);
        wrap(`Recorded: ${h.ticked.length ? h.ticked.map(expLab).join('; ') : 'none'}${h.ask.length ? '  |  Ask about: ' + h.ask.map(expLab).join('; ') : ''}`, 6).forEach(push);
      });
    });
    push('');

    result.stops.forEach(r => {
      const s = r.stop;
      push(sub);
      push(`STOP ${r.n}: ${r.country ? r.country.name + ' (' + r.country.iso3 + ')' : 'COUNTRY NOT SET'}${s.place ? ' – ' + s.place : ''}`);
      push(sub);
      if (s.lat != null) push(`  Map pin:   ${(+s.lat).toFixed(3)}, ${(+s.lng).toFixed(3)}`);
      push(`  Dates:     ${s.previous ? stopDates(s) + ' (previous travel)' : (s.arrive || '?') + ' to ' + (s.depart || '?') + stayLen(s)}`);
      if (r.country && r.pin && (r.areas.length || r.country.areaTags.length)) {
        wrap('Mapped risk areas at pin: ' + (r.areas.length ? r.areas.join('; ') : 'none (outside all mapped areas)'), 2).forEach(push);
      } else if (r.country && r.country.areaTags.length) {
        wrap('No map pin: risks that are limited to parts of ' + r.country.name + ' are listed but marked AREA NOT ASSESSED.', 2).forEach(push);
      }
      const exps = (s.exposures || []).map(id => db.expById[id] ? db.expById[id].label : id);
      push('  Exposures recorded:');
      if (exps.length) exps.forEach(e => push('    - ' + e)); else push('    (none ticked)');
      if (s.other) wrap('Other / details: ' + s.other, 4).forEach(push);
      r.alerts.forEach(a => {
        push(`  ALERT${a.stale ? ' (STALE – re-check source)' : ''}${rowIsDraft(a) ? ' (DRAFT / UNVERIFIED PARTNER ROW)' : ''}: ${a.title}`);
        wrap(a.detail + ` [checked ${a.date_checked}]`, 4).forEach(push);
      });
      if (!r.country) { push('  Set the country to list exposures.'); push(''); return; }
      r.groups.forEach(g => {
        push('');
        push(`  [${g.label}]`);
        g.items.forEach(x => {
          let line = `    - ${x.p.name}${x.p.hcid ? ' [HCID]' : ''} | incubation ${x.p.incubation_text}`;
          if (x.t.status !== 'unknown') line += ` | ${TIMING_LABEL[x.t.status]} (exposure→onset ${fmtDays(x.t.lo, x.t.hi)})`;
          if (x.dep) line += ' | AREA NOT ASSESSED (only parts of country)';
          wrapText(line.replace(/^    - /, ''), 66).forEach((ln, i) => push((i ? '        ' : '    - ') + ln));
          x.notes.concat(x.p.notes ? [x.p.notes] : []).forEach(n => wrap(n, 8).forEach(push));
        });
      });
      if (r.excluded.length) {
        const ex = {};
        r.excluded.forEach(x => {
          const p = db.pathogens[x.pathogen], k = p.id;
          const e = ex[k] || (ex[k] = { p, exps: [], areas: [] });
          const lab = x.exposure === 'any' ? 'any stay' : (db.expById[x.exposure] || {}).label || x.exposure;
          if (!e.exps.includes(lab)) e.exps.push(lab);
          x.areaNames.forEach(a => { if (!e.areas.includes(a)) e.areas.push(a); });
        });
        push('');
        push('  [Not at this pin – limited to other parts of ' + r.country.name + ']');
        Object.values(ex).forEach(e => wrapText(`${e.p.name} (${e.exps.join('; ')})${e.areas.length ? ' – mapped area: ' + e.areas.join('; ') : ''}. Check the pin is accurate and ask about side trips.`, 66)
          .forEach((ln, i) => push((i ? '        ' : '    - ') + ln)));
      }
      push('');
      push('  Check current data:');
      links(r.country).forEach(([t, u]) => push(`    ${t}: ${u}`));
      push('');
    });

    push(sub);
    push('SUMMARY – ALL POSSIBLE PATHOGENS (deduplicated)');
    push(sub);
    result.summary.forEach(e => {
      wrapText(`* ${e.p.name}`, 70).forEach((ln, i) => push((i ? '    ' : '  ') + ln));
    });
    push('');
    push(sub);
    push('KEY CONTACTS & REFERENCES');
    push(sub);
    [
      'Imported Fever Service (UKHSA RIPL), 24/7: 0844 778 8990',
      'UKHSA Outbreaks under monitoring: https://www.gov.uk/government/publications/outbreaks-under-monitoring-in-2026',
      'NaTHNaC / TravelHealthPro: https://travelhealthpro.org.uk/countries',
      'BIA guidelines (fever, malaria, eosinophilia): https://www.britishinfection.org/guidance/published-guidelines',
      'Thwaites & Day. Approach to fever in the returning traveler. NEJM 2017;376:548-60',
      'Thakker et al. UK guidelines for eosinophilia in returning travellers and migrants. J Infect 2025;90:106328',
      'Fever in Returning Travellers – Infection Quick Reference Guide (v5, July 2025)'
    ].forEach(s => wrap(s, 2).forEach(push));
    push('');
    return L.join('\n');
  }
  /** Drop note fragments that only repeat the UKHSA category wording. */
  function hcNote(n) {
    return String(n || '').split(';').map(x => x.trim())
      .filter(x => x && !/^(community or zoonotic|zoonotic|community transmission.*)$/i.test(x)).join('; ');
  }
  function stayLen(s) {
    const a = dayNum(s.arrive), d = dayNum(s.depart);
    return (a != null && d != null && d >= a) ? ` (${d - a + 1} days)` : '';
  }
  function wrapText(s, width) {
    const words = String(s).split(/\s+/); const out = []; let line = '';
    words.forEach(w => {
      if ((line + ' ' + w).trim().length > width && line) { out.push(line); line = w; }
      else line = (line ? line + ' ' : '') + w;
    });
    if (line) out.push(line);
    return out.length ? out : [''];
  }

  // ---------- API for other sites ----------
  // FRT.load(base) fetches the data files from a deployed copy of this site and returns a db.
  // Example: FRT.load('https://g4d3.github.io/frt/').then(db => FRT.query(db, {...}))
  async function load(base, opts) {
    base = base == null ? '' : String(base);
    if (base && !base.endsWith('/')) base += '/';
    const get = n => fetch(base + n, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(n + ' ' + r.status); return r.text(); });
    const tryBoth = async n => { try { return await get(n); } catch (e) { return get('data/' + n); } };   // flat site or data/ folder
    const files = { countries: 'countries.csv', exposures: 'exposures.csv', pathogens: 'pathogens.csv', rules: 'exposure_map.csv', alerts: 'alerts.csv', hcid: 'hcid_risk.csv' };
    const raw = {};
    await Promise.all(Object.keys(files).map(async k => { raw[k] = parseCSV(await tryBoth(files[k])); }));
    raw.version = await tryBoth('version.txt').catch(() => '');
    let geo = [];
    try { geo = JSON.parse(await tryBoth('areas.geojson')).features.filter(f => f.geometry && f.properties && f.properties.id); } catch (e) { /* areas optional */ }
    raw.areas = geo.map(f => f.properties);
    const db = buildDB(raw); db.geo = geo;
    return db;
  }
  function pipRing(x, y, R) { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [xi, yi] = R[i], [xj, yj] = R[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
  function areasAt(db, lat, lng) {
    return (db.geo || []).filter(f => {
      const g = f.geometry, P = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      return P.some(p => pipRing(lng, lat, p[0]) && !p.slice(1).some(h => pipRing(lng, lat, h)));
    }).map(f => ({ id: f.properties.id, name: f.properties.name, tags: String(f.properties.tags || '').split(';').map(t => t.trim()).filter(Boolean) }));
  }
  // One stay -> plain JSON-friendly result. q = {country: ISO3, lat?, lng?, exposures?: [ids], arrive?, depart?, onset?, today?}
  function query(db, q) {
    const iso = String(q.country || q.iso3 || '').toUpperCase();
    const hasPin = q.lat != null && q.lng != null;
    const stop = { id: 1, iso3: iso, place: q.place || '', lat: hasPin ? +q.lat : null, lng: hasPin ? +q.lng : null,
      areas: hasPin ? areasAt(db, +q.lat, +q.lng) : [], arrive: q.arrive || '', depart: q.depart || '', exposures: q.exposures || [] };
    const today = q.today || new Date().toISOString().slice(0, 10);
    const r = analyse(db, { onset: q.onset || '', stops: [stop] }, today).stops[0];
    const c = db.byIso[iso];
    if (!c) return { error: 'unknown country ' + iso, version: db.version,
      review_status: { status: 'incomplete', warning: CLINICAL_REVIEW_WARNING } };
    const seen = {};
    r.groups.forEach(g => g.items.forEach(x => {
      const e = seen[x.p.id] || (seen[x.p.id] = { id: x.p.id, name: x.p.name, group: x.p.group, hcid: !!x.p.hcid,
        incubation: { min_days: x.p.min, max_days: x.p.max, text: x.p.incubation_text }, timing: x.t.status, area_not_assessed: !!x.dep, exposures: [] });
      const ex = g.exp && (g.exp.id || g.exp); if (ex && typeof ex === 'string' && !e.exposures.includes(ex)) e.exposures.push(ex);
      if (!x.dep) e.area_not_assessed = false;
    }));
    return {
      version: db.version,
      review_status: { status: 'incomplete', warning: CLINICAL_REVIEW_WARNING },
      country: { iso3: c.iso3, name: c.name }, pin_areas: stop.areas.map(a => a.name),
      possible: Object.values(seen),
      not_at_this_pin: Array.from(new Set(r.excluded.map(x => x.pathogen))).map(id => ({ id, name: (db.pathogens[id] || {}).name || id })),
      hcid: r.hcid.map(h => ({ id: h.p.id, name: h.p.name,
        ukhsa_category: h.country && !h.country.feed && /^UKHSA\b/i.test(h.country.source || '') ? h.country.category : '',
        last_reported: h.country ? h.country.last_reported : '',
        areas: h.areas.map(a => ({ name: a.name, pin_inside: a.inside, source: rowSourceLabel(a.row), last_reported: a.row.last_reported,
          feed: !!a.row.feed, feed_label: a.row.feed_label || '', feed_status: a.row.feed_status || '' })), window: h.win.state,
        feed: hcidHasFeed(h), feed_status: (hcidSourceRows(h).find(row => row.feed) || {}).feed_status || '',
        source: h.country ? rowSourceLabel(h.country) : '', source_labels: hcidLabels([h]) })), 
      alerts: r.alerts.map(a => ({ title: a.title, detail: a.detail, pathogen: a.pathogen || '', date_checked: a.date_checked, source_url: a.source_url,
        feed: !!a.feed, feed_label: a.feed_label || '', feed_status: a.feed_status || '' }))
    };
  }
  // Every country -> exposure -> pathogens (for building a lookup on another site)
  function table(db) {
    const out = [];
    db.countries.forEach(c => db.exposures.forEach(e => rulesFor(db, c.iso3, e.id).forEach(m => {
      const p = db.pathogens[m.pathogen] || {};
      out.push({ iso3: c.iso3, country: c.name, exposure: e.id, pathogen: p.id, name: p.name, inc_min_days: p.min, inc_max_days: p.max, part_of_country_only: !!m.dep });
    })));
    return out;
  }

    const plusDays = (iso, n) => { const d = new Date(String(iso).slice(0, 10) + 'T00:00:00Z'); return isNaN(d.getTime()) ? '' : new Date(d.getTime() + n * 864e5).toISOString().slice(0, 10); };
  const norm = s => lc(String(s)).replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
  // Outbreak Watch country names that differ from countries.csv names/aliases (same list as their trip/ow-feed.js).
  const FEED_ALIASES = { 'congo (democratic republic)': 'COD', 'democratic republic of the congo': 'COD', 'congo': 'COG', 'united states': 'USA', 'south korea': 'KOR',
    'north korea': 'PRK', 'côte d’ivoire': 'CIV', "côte d'ivoire": 'CIV' };
  
  // Preserve partner provenance on every feed row. UI and downloaded reports use feed_status
  // to keep draft/unverified material visibly distinct from local source rows.
  function tagFeedRows(rows, label, status) {
    (rows.alerts || []).concat(rows.hcid || []).forEach(row => {
      row.feed = true;
      row.feed_label = label || 'Partner feed';
      row.feed_status = status || '';
    });
    return rows;
  }

  // Live outbreak feed (partner API) -> alerts.csv / hcid_risk.csv style rows. See API.md for the expected JSON.
  function feedRows(db, json, label, status) {
    let items = Array.isArray(json) ? json : (json.outbreaks || json.items || json.data || []);
    // Outbreak Watch "SNAPSHOT" shape: {asOf, events:[{id,title,hcid,status,start,end,countries[],fig,points[],src:[{u,t}]}]}
    if (!Array.isArray(json) && Array.isArray(json.events)) {
      items = [];
            // Outbreak Watch rebuilds weekly: flag feed rows STALE 8 days after the snapshot date.
      const review = json.asOf ? plusDays(json.asOf, 8) : '';
      json.events.filter(e => e && e.status !== 'ended' && !e.endemic).forEach(e => (e.countries || []).forEach(c => items.push({
        country: typeof c === 'string' ? c : (c.iso3 || c.iso || c.name || ''),
        disease: String(e.title || '').split(',')[0], title: e.title,
        detail: [e.fig, e.sporadic ? 'sporadic' : '', e.unverified ? 'unverified' : ''].filter(Boolean).join('; '),
        date: e.end || json.asOf || e.start || '', url: (e.src && e.src[0] && e.src[0].u) || '', hcidFlag: e.hcid,
        review_by: review
      })));
    }
    const alerts = [], hcid = [], skipped = [], dedupe = new Set();
    const findPath = v => { if (!v) return ''; const k = norm(v); if (db.pathogens[k]) return k;
      const P = Object.values(db.pathogens);
      const hit = P.find(p => norm(p.name).startsWith(k) || norm(p.name).includes(k)) ||
        P.find(p => { const base = norm(p.name).split(' (')[0].split(' - ')[0]; return base.length > 3 && k.includes(base); });      return hit ? hit.id : ''; };
    const findIso = v => { if (!v) return ''; const u = String(v).toUpperCase(); if (db.byIso[u]) return u;
      const alias = FEED_ALIASES[norm(v)]; if (alias && db.byIso[alias]) return alias;
      const c = db.byName[lc(v)] || db.byName[norm(v)]; return c ? c.iso3 : ''; };
    items.forEach(it => {
      const iso = findIso(it.iso3 || it.country || it.country_code);
      const pid = findPath(it.pathogen || it.disease);
      if (!iso) { skipped.push(it); return; }
      const date = String(it.date || it.updated || it.reported || '').slice(0, 10);
      const key = iso + '|' + (it.title || pid); if (dedupe.has(key)) return; dedupe.add(key);
      // an event the partner marks as not an HCID (e.g. H9N2) must not switch on the HCID listing
      const apid = (pid && db.pathogens[pid].hcid && it.hcidFlag === false) ? '' : pid;
      alerts.push({ where: iso, pathogen: apid, title: it.title || ((db.pathogens[pid] || {}).name || it.disease || 'Outbreak') + ' – ' + (db.byIso[iso].name),
        detail: [String(it.detail || it.summary || '').trim(), `[${label}]`].filter(Boolean).join(' '), date_checked: date, review_by: it.review_by || '', source_url: it.url || it.source_url || '' });
            const hcidListed = (db.hcidBy[iso] || []).some(h => h.hcid === pid && h.show);
      if (pid && db.pathogens[pid].hcid && it.hcidFlag !== false && !hcidListed) hcid.push({ country: iso, area: '', hcid: pid, category: 'a', category_text: 'Current outbreak (' + label + ')',
        last_reported: date, show: 'yes', notes: it.title || '', source: label, checked: date });
    });
    return tagFeedRows({ alerts, hcid, skipped }, label, status);
  }

  // Outbreak Watch keeps its outbreak list in a SNAPSHOT object inside index.html, between
  // /*OUTBREAKS-START*/ and /*OUTBREAKS-END*/ markers. Extract it and convert as above.
  // Note: this evaluates that marked block as JavaScript, so it trusts the partner page (the same
  // approach as Outbreak Watch's own trip/ow-feed.js). A plain JSON feed avoids this.
  function feedFromHTML(db, html, label, status) {
    const a = String(html).indexOf('/*OUTBREAKS-START*/'), b = String(html).indexOf('/*OUTBREAKS-END*/');
    if (a < 0 || b < a) throw new Error('OUTBREAKS block not found in the page');
    const json = new Function(html.slice(a, b) + '\n;return (typeof SNAPSHOT !== "undefined") ? SNAPSHOT : null;')();
    if (!json || !Array.isArray(json.events)) throw new Error('SNAPSHOT with events[] not found in the page');
    return Object.assign(feedRows(db, json, label, status), { asOf: json.asOf || '' });
  }
  
  return { prevYear, stopLabels, stopDates, fmtMonth, load, query, table, areasAt, feedRows, feedFromHTML, tagFeedRows, parseCSV, buildDB, hcidFor, hcNote, rulesFor, excludedFor, ctxFor, relevantExposures, alertsFor, analyse, renderText, timing,
    dayNum, sortStops, links, slug, TIMING_LABEL };
})());
