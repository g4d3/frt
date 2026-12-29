/* UI: map, stops, report. Depends on engine.js (window.FRT); Leaflet + topojson are optional. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isDraftFeedRow = row => !!row && row.feed_status === 'draft-unverified';
  const isDraftHcid = h => [h.country].concat((h.areas || []).map(a => a.row)).some(isDraftFeedRow);
  const rowSourceLabel = row => {
    if (!row) return '';
    if (row.feed) return row.feed_label || 'Partner feed';
    const source = String(row.source || '').trim();
    return source && !/^UKHSA\b/i.test(source) ? source : 'UKHSA';
  };
  const todayISO = () => new Date().toISOString().slice(0, 10);

  // DATA_DIR lets index.html point at a different folder ('' = files at the top level of the site).
  const D = typeof window.DATA_DIR === 'string' ? window.DATA_DIR : 'data/';
  const FILES = { countries: D + 'countries.csv', exposures: D + 'exposures.csv', pathogens: D + 'pathogens.csv',
    rules: D + 'exposure_map.csv', alerts: D + 'alerts.csv', hcid: D + 'hcid_risk.csv' };
  // Preferred source is the local GeoJSON keyed by ISO3 (properties.iso3), built from the same
  // Natural Earth 50m data with a territory->sovereign crosswalk and the project Crimea policy.
  // TopoJSON sources remain as fallbacks with numeric-id/name matching, but without those policies.
  const BOUNDARIES = [D + 'countries-iso3.geojson', D + 'countries-50m.json', 'https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json'];
  // French overseas departments sit inside France's polygon in Natural Earth: split them out.
  const OVERSEAS = [['GUF', 2, 6, -55, -51.5], ['MTQ', 14.3, 15, -61.3, -60.7], ['GLP', 15.8, 16.6, -61.9, -60.9],
    ['REU', -21.5, -20.8, 55.1, 55.9], ['MYT', -13.1, -12.6, 44.9, 45.4]];
  // Last-resort snap for pins just outside the generalized 50m coastline. Normal polygon hits
  // always win. This is approximate: a near-shore sea/lake pin can snap to the nearest country.
  const COASTAL_TOLERANCE_KM = 5;

  let db, map, boundaryLayer, areaLayer, features = [], areaFeatures = [];
  const state = { stops: [], onset: '', returned: '', notes: '' };
  let nextId = 1;
  const markers = {};

  // ---------- boot ----------
  init().catch(err => {
    console.error(err);
    $('#stops').innerHTML = `<p class="error">Could not load the data files (${esc(err.message)}). If you opened index.html directly from your computer, run a local web server instead (see README).</p>`;
  });

  // Single-file build: data embedded as window.EMBEDDED[path]; normal build: fetched from /data.
  function getText(path) {
    if (window.EMBEDDED && path in window.EMBEDDED) return Promise.resolve(window.EMBEDDED[path]);
    return fetch(path, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.text(); });
  }
  async function init() {
    const txt = await Promise.all(Object.values(FILES).map(getText));
    const raw = {}; Object.keys(FILES).forEach((k, i) => { raw[k] = FRT.parseCSV(txt[i]); });
    raw.version = await getText(D + 'version.txt').catch(() => '');
    try {
      const geo = JSON.parse(await getText(D + 'areas.geojson'));
      areaFeatures = geo.features.filter(f => f.geometry && f.properties && f.properties.id);
      areaFeatures.forEach(f => { f.bbox = bbox(f.geometry); f.tagList = String(f.properties.tags || '').split(';').map(t => t.trim()).filter(Boolean); });
      raw.areas = areaFeatures.map(f => f.properties);
    } catch (e) { console.warn('areas.geojson not loaded', e); raw.areas = []; }
    db = FRT.buildDB(raw);
    await addFeed(raw);
    renderFeedWarning();
    buildCountryOptions();
    initApps();
    bindGlobal();
    initMap();
    renderAll();
    renderData();
    setOverlay();
  }

  // ---------- live outbreak feed from the partner site (config.js) ----------
  const CFG = window.FRT_CONFIG || {};
  function renderFeedWarning() {
    const el = $('#feed-warning'); if (!el) return;
    const watchVisible = $('#app-watch') && !$('#app-watch').hidden;
    const show = !watchVisible && !!(db && db.feed && db.feed.ok) && !!CFG.outbreakFeed && CFG.outbreakFeedStatus === 'draft-unverified';
    el.hidden = !show;
    if (show) el.textContent = CFG.outbreakFeedWarning || 'DRAFT / UNVERIFIED PARTNER DATA: confirm against current UKHSA, NaTHNaC or original sources.';
  }
  async function addFeed(raw) {
    const el = $('#feed-status'); const url = CFG.outbreakFeed;
    if (!url) { if (el) el.textContent = 'Outbreaks: local list (alerts.csv)'; return; }
    const label = (CFG.partner && CFG.partner.name) || 'Outbreak watch';
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), CFG.feedTimeoutMs || 6000);
      const text = await fetch(url, { signal: ctl.signal, cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); });      clearTimeout(t);
      // A JSON feed is parsed directly; an HTML page (Outbreak Watch) has its SNAPSHOT block extracted.
      const isHTML = /^\s*</.test(text);
      const json = isHTML ? null : JSON.parse(text);
      const rows = typeof CFG.mapFeed === 'function' ? CFG.mapFeed(json || text, db)
        : isHTML ? FRT.feedFromHTML(db, text, label, CFG.outbreakFeedStatus || '') : FRT.feedRows(db, json, label, CFG.outbreakFeedStatus || '');
      FRT.tagFeedRows(rows, label, CFG.outbreakFeedStatus || '');
      // Feed alerts are fresher than hand-kept alerts.csv: drop a manual row for the same country+pathogen.
      // Hand-kept hcid_risk.csv rows win instead (see engine.js feedRows), so the feed only adds new HCID listings.
      const feedKeys = new Set((rows.alerts || []).filter(a => a.pathogen).map(a => a.where + '|' + a.pathogen));
      raw.alerts = raw.alerts.filter(a => !(a.pathogen && feedKeys.has(a.where + '|' + a.pathogen))).concat(rows.alerts || []);
      raw.hcid = raw.hcid.concat(rows.hcid || []);
      db = FRT.buildDB(raw);
      db.feed = { label, ok: true, n: (rows.alerts || []).length, skipped: (rows.skipped || []).length,
        updated: (json && (json.updated || json.asOf)) || rows.asOf || '',
        status: CFG.outbreakFeedStatus || '', warning: CFG.outbreakFeedWarning || '' };
      if (el) {
        el.textContent = `Outbreaks: live from ${label}${db.feed.updated ? ' (updated ' + String(db.feed.updated).slice(0, 16).replace('T', ' ') + ')' : ''} + local list` +
          (db.feed.status === 'draft-unverified' ? ' · DRAFT / UNVERIFIED' : '');
        el.classList.toggle('warn', db.feed.status === 'draft-unverified');
      }
    } catch (e) {
      console.warn('outbreak feed failed', e);
      if (el) { el.textContent = `Outbreaks: ${label} feed unavailable – using local list`; el.classList.add('warn'); }
    }
  }

  // ---------- the two big tabs: this tool / partner tool ----------
  function initApps() {
    const qs = new URLSearchParams(location.search);
    if (qs.get('embed') === '1') document.body.classList.add('embedded');      // shown inside the partner's site
    const p = CFG.partner || {};
    if (p.name) $('[data-app="watch"]').textContent = p.name;
    $$('.apps [data-app]').forEach(b => b.addEventListener('click', () => showApp(b.dataset.app)));
    if (qs.get('app') === 'watch') showApp('watch');
  }
  function showApp(name) {
    $$('.apps [data-app]').forEach(b => b.setAttribute('aria-selected', b.dataset.app === name));
    const watch = name === 'watch';
    $('#app-watch').hidden = !watch;
    $('header.top').hidden = watch; $('main.layout').hidden = watch;
    if (watch) {
      const p = CFG.partner || {}, fr = $('#watch-frame');
      $('#watch-missing').hidden = !!p.url; fr.hidden = !p.url || p.embed === false;
      if (p.url) { $('#watch-open').href = p.url; $('#watch-open').hidden = false; }
      if (p.url && p.embed !== false && !fr.src) fr.src = p.url + (p.url.includes('?') ? '&' : '?') + 'embed=1';
    } else if (map && map.invalidateSize) setTimeout(() => map.invalidateSize(), 50);
    renderFeedWarning();
  }

  // ---------- "report a problem" -> pre-filled GitHub issue (no patient details) ----------
  function issueUrl(c, s) {
    const base = CFG.issuesUrl || 'https://github.com/g4d3/frt/issues/new';
    const exps = s ? (s.exposures || []).map(id => (db.expById[id] || {}).label || id).join('; ') : '';
    const body = [`Country: ${c.name} (${c.iso3})`, `Data version: ${db.version || '?'}`, exps ? `Exposures ticked: ${exps}` : '',
      '', 'Which exposure / pathogen is wrong or missing?', '', 'What should it say?', '', 'Source (link or reference):', '',
      '_Please do not include any patient details._'].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
    return `${base}?title=${encodeURIComponent('Data problem: ' + c.name)}&labels=data&body=${encodeURIComponent(body)}`;
  }

  // ---------- place search (OpenStreetMap Nominatim; searches only when asked, per its usage policy) ----------
  async function placeSearch(q) {
    const box = $('#search-results'); q = q.trim(); if (!q) return;
    box.hidden = false; box.innerHTML = '<li class="hint">Searching…</li>';
    try {
      const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=en&q=' + encodeURIComponent(q);
      const list = await fetch(url, { headers: { 'Accept': 'application/json' } }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
      if (!list.length) { box.innerHTML = '<li class="hint">No places found – try adding the country.</li>'; return; }
      box.innerHTML = list.map((r, i) => `<li><button type="button" data-i="${i}"><b>${esc(r.name || r.display_name.split(',')[0])}</b><small>${esc(r.display_name)}</small></button></li>`).join('');
      $$('button', box).forEach(b => b.addEventListener('click', () => {
        const r = list[+b.dataset.i], ll = { lat: +r.lat, lng: +r.lon };
        box.hidden = true; $('#search-q').value = '';
        if (map) map.setView([ll.lat, ll.lng], Math.max(map.getZoom ? map.getZoom() : 0, 8));
        addStop(ll, r.name || r.display_name.split(',')[0]);
      }));
    } catch (e) { box.innerHTML = '<li class="hint">Search is unavailable right now – click the map instead.</li>'; }
  }

  // ---------- incubation timeline (report tab) ----------
  function renderTimeline(res) {
    const el = $('#timeline'); if (!el) return;
    const O = FRT.dayNum(state.onset);
    const stays = res.stops.filter(r => !r.previous && r.country && r.stop.arrive);
    if (O == null || !stays.length) { el.innerHTML = '<p class="hint">Enter the fever-onset date and at least one dated stay to draw the incubation timeline.</p>'; return; }
    const A = r => FRT.dayNum(r.stop.arrive), D = r => FRT.dayNum(r.stop.depart) ?? FRT.dayNum(r.stop.arrive);
    // one row per pathogen: where it is listed, and its exposure window [onset - max, onset - min]
    const rows = {};
    stays.forEach(r => r.groups.forEach(g => g.items.forEach(x => {
      const e = rows[x.p.id] || (rows[x.p.id] = { p: x.p, at: [] });
      if (!e.at.includes(r)) e.at.push(r);
    })));
    let list = Object.values(rows).filter(e => e.p.min != null && e.p.max != null).map(e => {
      const w0 = O - e.p.max, w1 = O - e.p.min;
      const hits = e.at.map(r => [Math.max(w0, A(r)), Math.min(w1, D(r)), r]).filter(h => h[0] <= h[1]);
      return Object.assign(e, { w0, w1, hits });
    });
    list.sort((a, b) => (!!b.hits.length - !!a.hits.length) || (a.p.prio - b.p.prio) || a.p.name.localeCompare(b.p.name));
    const nFit = list.filter(e => e.hits.length).length;
    if ($('#tl-fit-only') && $('#tl-fit-only').checked) list = list.filter(e => e.hits.length);
    const lo = Math.min(...stays.map(A)) - 3, hi = O + 2, span = hi - lo;
    const X = d => (Math.min(Math.max(d, lo), hi) - lo) / span * 100;
    const day = n => { const t = new Date(Date.UTC(1970, 0, 1) + n * 864e5); return t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); };
    const step = [1, 2, 7, 14, 30, 60, 90, 180, 365].find(st => span / st <= 8) || 365;
    const ticks = []; for (let d = O; d >= lo; d -= step) ticks.push(d);
    const bands = stays.map((r, i) => `<div class="tl-band${i % 2 ? ' alt' : ''}${r.transit ? ' transit' : ''}" style="left:${X(A(r))}%;width:${Math.max(X(D(r) + 1) - X(A(r)), .4)}%"></div>`).join('');
    const head = stays.map(r => `<span class="tl-stay" style="left:${X(A(r))}%;width:${Math.max(X(D(r) + 1) - X(A(r)), .4)}%" title="${esc(r.country.name + (r.stop.place ? ' – ' + r.stop.place : '') + ': ' + r.stop.arrive + ' to ' + (r.stop.depart || '?'))}">${esc(r.n)}</span>`).join('');
    const bar = e => {
      const clipL = e.w0 < lo, clipR = e.w1 > hi;
      const tip = `${e.p.name}\nIncubation ${e.p.incubation_text || (e.p.min + '–' + e.p.max + ' d')}\nExposure window ${day(e.w0)} – ${day(e.w1)}` +
        `\nListed at: ${e.at.map(r => r.n + '. ' + r.country.name).join(', ')}` + (e.hits.length ? `\nWindow overlaps stay ${e.hits.map(h => h[2].n).join(', ')}` : '\nWindow does not overlap a stay where it is listed');
      const segs = e.hits.map(h => `<i class="tl-hit" style="left:${X(h[0])}%;width:${Math.max(X(h[1] + 1) - X(h[0]), .6)}%"></i>`).join('');
      const win = e.w1 < lo ? `<i class="tl-early">◂ before ${esc(day(lo))}</i>` : e.w0 > hi ? '' : `<i class="tl-win${clipL ? ' cl' : ''}${clipR ? ' cr' : ''}" style="left:${X(e.w0)}%;width:${Math.max(X(e.w1 + 1) - X(e.w0), .6)}%"></i>`;
      return `<div class="tl-row${e.hits.length ? ' fit' : ''}" data-tip="${esc(tip)}"><span class="tl-name">${esc(e.p.name)}<small>${esc(e.at.map(r => r.n).join(', '))}</small></span><span class="tl-track">${bands}${win}${segs}<b class="tl-onset" style="left:${X(O)}%"></b></span></div>`;
    };
    el.innerHTML = `<div class="tl-head"><h2>Incubation timeline</h2>
        <label class="hint"><input type="checkbox" id="tl-fit-only"${$('#tl-fit-only') && $('#tl-fit-only').checked ? ' checked' : ''}> Only pathogens whose window overlaps a stay (${nFit} of ${Object.keys(rows).length})</label></div>
      <div class="tl-key"><span><i class="k-band"></i>Stay (numbered)</span><span><i class="k-win"></i>Possible exposure window (onset minus incubation)</span><span><i class="k-hit"></i>Window overlaps a stay where it is listed</span><span><i class="k-onset"></i>Fever onset</span></div>
      <div class="tl">
        <div class="tl-row tl-top"><span class="tl-name"></span><span class="tl-track">${head}</span></div>
        ${list.map(bar).join('') || '<p class="hint">No pathogen windows overlap a stay.</p>'}
        <div class="tl-row tl-axis"><span class="tl-name"></span><span class="tl-track">${ticks.map(d => `<em style="left:${X(d)}%">${d === O ? 'onset' : day(d)}</em>`).join('')}</span></div>
      </div>
      <p class="hint">Bars are clipped at the chart edges (◂ ▸ = continues). Previous travel is not drawn. Hover a row for details. This shows timing only, not likelihood.</p>`;
    $('#tl-fit-only').addEventListener('change', () => renderTimeline(res));
    const tipEl = $('#tl-tip');
    $$('.tl-row[data-tip]', el).forEach(row => {
      row.addEventListener('mousemove', ev => { tipEl.textContent = row.dataset.tip; tipEl.hidden = false;
        tipEl.style.left = Math.min(ev.clientX + 14, innerWidth - tipEl.offsetWidth - 8) + 'px'; tipEl.style.top = (ev.clientY + 14) + 'px'; });
      row.addEventListener('mouseleave', () => { tipEl.hidden = true; });
    });
  }

  function buildCountryOptions() {
    const opts = '<option value="">– choose country –</option>' +
      db.countries.map(c => `<option value="${c.iso3}">${esc(c.name)}</option>`).join('');
    $('#tpl-stop').content.querySelector('[data-f="iso3"]').innerHTML = opts;
    $('#data-country').innerHTML = opts;
    countryOpts = opts;
  }
  let countryOpts = '';

  // ---------- map ----------
  function initMap() {
    if (!window.L) {
      $('#map').innerHTML = '<div class="nomap">Map could not load (offline or blocked). Use “+ Add without map”; everything else works.</div>';
      return;
    }
    map = L.map('map', { worldCopyJump: true, minZoom: 2 }).setView([12, 20], 2);
    // Free, keyless base maps. The first one is the default; the others are in the layer picker (top right).
    const osm = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
    const esri = 'Tiles &copy; Esri';
    const bases = {
      'Street map – English labels (Esri)': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18,
        attribution: esri + ' &mdash; Esri, HERE, Garmin, USGS, &copy; OpenStreetMap contributors' }),
      'Street map – local-language labels (OpenStreetMap)': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: osm }),
      'Light grey, English labels (Esri)': L.layerGroup([
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: esri + ' &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors' }),
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 })]),
      'Terrain (OpenTopoMap)': L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxZoom: 17, subdomains: 'abc',
        attribution: 'Map data: ' + osm + ', SRTM &mdash; style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' }),
      'Satellite (Esri)': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18,
        attribution: esri + ' &mdash; Esri, Maxar, Earthstar Geographics, GIS User Community' })
    };
    bases['Street map – English labels (Esri)'].addTo(map);
    L.control.layers(bases, null, { position: 'topright', collapsed: true }).addTo(map);
    map.on('click', e => addStop(e.latlng.wrap()));
    addLegend();
    map.on('popupopen',  () => { if (legendDiv) legendDiv.style.display = 'none'; });
    map.on('popupclose', () => { if (legendDiv) legendDiv.style.display = ''; });
    drawAreas();
    loadBoundaries();
  }

  async function loadBoundaries() {
    for (const url of BOUNDARIES) {
      try {
        const r = await fetch(url); if (!r.ok) continue;
        const json = await r.json();
        const isTopo = json.type === 'Topology';
        if (isTopo && !window.topojson) continue;
        features = isTopo ? topojson.feature(json, json.objects.countries).features
          : json.type === 'FeatureCollection' ? json.features : [];
        if (!features.length) continue;
        features.forEach(f => { f.country = featureCountry(f); f.bbox = bbox(f.geometry); });
        // Territories that share a country (Jersey -> GBR, French Guiana -> GUF split from France)
        // are labelled with their own name in the tooltip.
        const counts = {};
        features.forEach(f => { const k = f.country && f.country.iso3; if (k) counts[k] = (counts[k] || 0) + 1; });
        features.forEach(f => { f.shared = !!(f.country && counts[f.country.iso3] > 1); });
        reportBoundaryGaps();
        // draw copies whose rings are "unwrapped" across the 180° line (Russia, Fiji, Alaska) – otherwise
        // Leaflet draws them as bands across the whole map. Detection still uses the original geometry.
        const draw = features.filter(f => String(parseInt(f.id, 10)) !== '10' && (!f.country || f.country.iso3 !== 'ATA'))     // skip Antarctica
          .map(f => ({ type: 'Feature', id: f.id, properties: f.properties, country: f.country, geometry: unwrapGeom(f.geometry) }));
        boundaryLayer = L.geoJSON({ type: 'FeatureCollection', features: draw }, {
          style: styleFeature,
          onEachFeature: (f, layer) => layer.bindTooltip(() => countryTip(f), { sticky: true, className: 'ctip' })
        }).addTo(map);
        state.stops.forEach(s => { if (!s.manualCountry && !s.iso3 && s.lat != null) s.iso3 = detect(s.lat, s.lng); });
        renderAll();
        renderData();
        return;
      } catch (e) { /* try next source */ }
    }
  }
  // Surface boundary gaps on the Data tab instead of failing silently: features with no country
  // match, and countries.csv rows with no polygon (a pin there cannot register a country).
  function reportBoundaryGaps() {
    const isoKeyed = features.some(f => f.properties && f.properties.iso3);
    if (!isoKeyed) db.problems.push('Map boundaries: ISO3 GeoJSON not loaded; fallback sources do not include the territory crosswalk or project Crimea policy');
    const unmatched = features.filter(f => !f.country).map(f => (f.properties && f.properties.name) || String(f.id));
    const covered = new Set(features.map(f => f.country && f.country.iso3).filter(Boolean));
    const noPolygon = db.countries.filter(c => !covered.has(c.iso3)).map(c => c.name + ' (' + c.iso3 + ')');
    if (unmatched.length) db.problems.push('Map boundaries: no country match for ' + unmatched.join(', '));
    if (noPolygon.length) db.problems.push('Map boundaries: no polygon for ' + noPolygon.join(', ') + ' – pins there will not register a country');
  }
  function unwrapRing(r) {
    const out = [r[0].slice()];
    for (let i = 1; i < r.length; i++) {
      let x = r[i][0]; const px = out[i - 1][0];
      while (x - px > 180) x -= 360;
      while (x - px < -180) x += 360;
      out.push([x, r[i][1]]);
    }
    return out;
  }
  function unwrapGeom(g) {
    if (g.type === 'Polygon') return { type: 'Polygon', coordinates: g.coordinates.map(unwrapRing) };
    if (g.type === 'MultiPolygon') return { type: 'MultiPolygon', coordinates: g.coordinates.map(p => p.map(unwrapRing)) };
    return g;
  }
  function countryTip(f) {
    const c = f.country; if (!c) return esc((f.properties && f.properties.name) || '');
    // Shared countries (territories mapped to a sovereign) keep their own name in the tooltip.
    const label = f.shared && f.properties && f.properties.name && f.properties.name !== c.name
      ? f.properties.name + ' (' + c.name + ')' : c.name;
    const m = overlay();
    if (m === 'hcid') {
      const names = Array.from(new Set((db.hcidBy[c.iso3] || []).filter(h => h.show)
        .map(h => (db.pathogens[h.hcid] ? db.pathogens[h.hcid].name.split(' – ')[0].split(' (')[0] : h.hcid) +
          (h.area ? ' (area)' : '') + (h.feed_status === 'draft-unverified' ? ' [DRAFT / UNVERIFIED]' : ''))));
      return `<b>${esc(label)}</b>` + (names.length ? '<br>' + names.map(esc).join('<br>') : '<br>No HCIDs listed');
    }
    return esc(label);
  }
  function featureCountry(f) {
    // ISO3-keyed GeoJSON (countries-iso3.geojson) needs no numeric-id or name matching.
    const iso3 = f.properties && f.properties.iso3;
    if (iso3 && db.byIso[iso3]) return db.byIso[iso3];
    if (f.id != null && db.byNum[String(parseInt(f.id, 10))]) return db.byNum[String(parseInt(f.id, 10))];
    const n = (f.properties && f.properties.name || '').toLowerCase();
    return db.byName[n] || null;
  }
  // ---------- map overlays: malaria (default) | hcid | areas | none ----------
  const HCID_NOT_SHADED = ['avian_flu'];   // listed by UKHSA in most countries, so shading it hides everything else
  const overlay = () => { const r = document.querySelector('input[name="overlay"]:checked'); return r ? r.value : 'hcid'; };
  const isMalariaArea = p => /malaria/.test(String(p.tags || '') + ' ' + p.id);
  const hcidPick = () => { const el = $('#hcid-pick'); return el ? el.value : 'all'; };
  const hcidRowOn = h => h.show && (hcidPick() === 'all' ? !HCID_NOT_SHADED.includes(h.hcid) : h.hcid === hcidPick());
  const hcidAreaIds = (all) => new Set(db.hcid.filter(h => h.area && (all ? h.show : hcidRowOn(h))).map(h => h.area));
  function areaFilter() {
    const m = overlay();
    if (m === 'malaria') return p => isMalariaArea(p);
    if (m === 'hcid') { const ids = hcidAreaIds(false); return p => ids.has(p.id); }
    if (m === 'areas') { const ids = hcidAreaIds(true); return p => !isMalariaArea(p) && !ids.has(p.id); }
    return () => false;
  }
  function areaStyle(f) {
    const t = String(f.properties.tags || ''), m = overlay();
    if (t.includes('malaria_cdc_chemo')) return { color: '#a3201a', weight: 1, fillColor: '#c8352c', fillOpacity: 0.3 };
    if (t.includes('malaria_cdc_rural')) return { color: '#7b3f86', weight: 1, fillColor: '#a466ae', fillOpacity: 0.3 };
    if (t.includes('malaria_cdc_avoid')) return { color: '#c56a12', weight: 1, fillColor: '#f0a04b', fillOpacity: 0.3 };
    if (m === 'malaria') return { color: '#c56a12', weight: 1.5, dashArray: '5 4', fillColor: '#f0a04b', fillOpacity: 0.2 };
    if (m === 'hcid') return { color: '#7a1f5c', weight: 1.5, dashArray: '5 4', fillColor: '#7a1f5c', fillOpacity: 0.18 };
    return { color: '#5a3d99', weight: 1.5, dashArray: '5 4', fillColor: '#5a3d99', fillOpacity: 0.1 };
  }
  function drawAreas() {
    if (!map || !window.L) return;
    if (areaLayer) map.removeLayer(areaLayer);
    const keep = areaFilter();
    areaLayer = L.geoJSON({ type: 'FeatureCollection', features: areaFeatures.filter(f => keep(f.properties)) }, {
      style: areaStyle,
      onEachFeature: (f, layer) => layer.bindTooltip(esc(f.properties.name), { sticky: true, className: 'ctip' })
    }).addTo(map);
  }
  function styleFeature(f) {
    const m = overlay(), c = f.country, t = c ? c.tags : [];
    let fill = 'transparent', op = 0, color = '#7a8a8c', weight = 0.5, dash = null;
    if (c && m === 'malaria') {
      if (t.includes('malaria_high')) { fill = '#b8322a'; op = 0.32; }
      else if (t.includes('malaria_risk')) { fill = '#e08a2c'; op = 0.25; }
    } else if (c && m === 'hcid') {
      const rows = (db.hcidBy[c.iso3] || []).filter(hcidRowOn);
      if (rows.some(h => !h.area)) { fill = '#7a1f5c'; op = 0.28; }
      else if (rows.length) { fill = '#7a1f5c'; op = 0.08; }
    }
    return { color, weight, fillColor: fill, fillOpacity: op, dashArray: dash };
  }
  const LEGENDS = {
    malaria: '<b>Malaria</b>' +
      '<div><i style="background:#b8322a;opacity:.55"></i>High-risk country (whole country)</div>' +
      '<div><i style="background:#e08a2c;opacity:.5"></i>Present in parts (country level)</div>' +
      '<div><i style="background:#c8352c;opacity:.6"></i>CDC: chemoprophylaxis</div>' +
      '<div><i style="background:#a466ae;opacity:.6"></i>CDC: chemoprophylaxis, rural areas</div>' +
      '<div><i style="background:#f0a04b;opacity:.6"></i>CDC: mosquito avoidance only</div>' +
      '<small>Where a CDC map exists (34 countries) only its zones are shown, clipped to the country border. Zones traced from CDC maps – verify on NaTHNaC/CDC.</small>',
hcid: '<b>HCIDs (local + partner sources)</b>' +
  '<div><i style="background:#7a1f5c;opacity:.5"></i>Country with an HCID listed</div>' +
      '<div><i class="area" style="border-color:#7a1f5c;background:#efdbe7"></i>Named HCID area</div>' +
      '<small>Listed reports, not a risk level. Partner rows marked DRAFT / UNVERIFIED are not approved for clinical use. Pick one HCID above the map; hover a country for details. "All" leaves out avian influenza (still in the report).</small>',
    areas: '<b>Other mapped risk areas</b>' +
      '<div><i class="area"></i>e.g. valley fever, Lyme, leishmaniasis</div>' +
      '<small>Rough outlines – hover for the name.</small>',
    none: '<small>No overlay.</small>'
  };
  let legendDiv = null;
  function addLegend() {
    const lg = L.control({ position: 'bottomleft' });
    lg.onAdd = () => { legendDiv = L.DomUtil.create('div', 'legend'); legendDiv.innerHTML = LEGENDS[overlay()]; return legendDiv; };
    lg.addTo(map);
  }
  function fillHcidPick() {
    const el = $('#hcid-pick'); if (!el || el.options.length > 1) return;
    const ids = Array.from(new Set(db.hcid.filter(h => h.show).map(h => h.hcid))).filter(id => db.pathogens[id]);
    ids.sort((a, b) => db.pathogens[a].name.localeCompare(db.pathogens[b].name)).forEach(id => {
      const o = document.createElement('option'); o.value = id; o.textContent = db.pathogens[id].name.split(' – ')[0]; el.appendChild(o);
    });
  }
  function setOverlay() {
    fillHcidPick();
    if ($('#hcid-pick')) $('#hcid-pick').hidden = overlay() !== 'hcid';
    if (boundaryLayer) boundaryLayer.setStyle(styleFeature);
    drawAreas();
    if (legendDiv) legendDiv.innerHTML = LEGENDS[overlay()];
  }
  function bbox(g) {
    let a = [180, 90, -180, -90];
    const walk = c => { if (typeof c[0] === 'number') { a = [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[0]), Math.max(a[3], c[1])]; } else c.forEach(walk); };
    walk(g.coordinates); return a;
  }
  function inRing(x, y, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  function inPoly(x, y, poly) { return inRing(x, y, poly[0]) && !poly.slice(1).some(h => inRing(x, y, h)); }
  function polysOf(g) { return g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; }
  function lngDelta(a, b) { let d = a - b; while (d > 180) d -= 360; while (d < -180) d += 360; return d; }
  // Squared equirectangular distance from a point to a segment, adequate for this 5 km local snap.
  // Longitude differences are wrapped so segments and queries near the antimeridian behave sanely.
  function segmentDistanceSqKm(lat, lng, a, b) {
    const kx = 111.320 * Math.cos(lat * Math.PI / 180), ky = 110.574;
    const px = lngDelta(lng, a[0]) * kx, py = (lat - a[1]) * ky;
    const dx = lngDelta(b[0], a[0]) * kx, dy = (b[1] - a[1]) * ky;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq ? Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq)) : 0;
    const x = px - t * dx, y = py - t * dy;
    return x * x + y * y;
  }
  function nearestCoastalCountry(lat, lng, maxKm) {
    const latPad = maxKm / 110.574;
    const lngPad = maxKm / (111.320 * Math.max(0.05, Math.cos(lat * Math.PI / 180)));
    let best = null, bestSq = maxKm * maxKm;
    for (const f of features) {
      if (!f.country) continue;
      const b = f.bbox;
      const lngNear = [lng - 360, lng, lng + 360].some(x => x >= b[0] - lngPad && x <= b[2] + lngPad);
      if (!lngNear || lat < b[1] - latPad || lat > b[3] + latPad) continue;
      for (const poly of polysOf(f.geometry)) for (const ring of poly) {
        for (let i = 1; i < ring.length; i++) {
          const dSq = segmentDistanceSqKm(lat, lng, ring[i - 1], ring[i]);
          if (dSq < bestSq) { bestSq = dSq; best = f.country; }
        }
      }
    }
    return best;
  }
  function areasAt(lat, lng) {
    if (lat == null) return [];
    return areaFeatures.filter(f => { const b = f.bbox;
      return !(lng < b[0] || lng > b[2] || lat < b[1] || lat > b[3]) && polysOf(f.geometry).some(p => inPoly(lng, lat, p)); })
      .map(f => ({ id: f.properties.id, name: f.properties.name, tags: f.tagList }));
  }
  function detect(lat, lng) {
    let found = null;
    for (const f of features) {
      const b = f.bbox; if (lng < b[0] || lng > b[2] || lat < b[1] || lat > b[3]) continue;
      const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      if (polys.some(p => inPoly(lng, lat, p))) { found = f.country; break; }
    }
    if (!found || found.iso3 === 'FRA') {
      const o = OVERSEAS.find(([, a, b, c, d]) => lat >= a && lat <= b && lng >= c && lng <= d);
      if (o && db.byIso[o[0]]) return o[0];
    }
    if (found) return found.iso3;
    const coastal = nearestCoastalCountry(lat, lng, COASTAL_TOLERANCE_KM);
    return coastal ? coastal.iso3 : '';
  }

  // ---------- stops ----------
  function addStop(latlng, place) {
    const s = { id: nextId++, lat: latlng ? latlng.lat : null, lng: latlng ? latlng.lng : null,
      iso3: latlng ? detect(latlng.lat, latlng.lng) : '', areas: latlng ? areasAt(latlng.lat, latlng.lng) : [], place: place || '', arrive: '', depart: '', exposures: [], other: '', manualCountry: false };
    const prev = FRT.sortStops(state.stops).filter(x => !x.previous).slice(-1)[0];
    if (prev && prev.depart) s.arrive = prev.depart; // sensible default: next leg starts where the last ended
    state.stops.push(s);
    renderAll();
    const card = $(`.stop[data-id="${s.id}"]`);
    showTab('trip');
    if (latlng) openPinForm(s);
    else if (card) { const f = $('[data-f="iso3"]', card); if (f) f.focus(); }
  }

  // ---------- pop-up form at the pin: country, place, dates ----------
  const shortDate = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '?';
  function stopNum(s) { const sorted = FRT.sortStops(state.stops); return FRT.stopLabels(sorted)[sorted.indexOf(s)]; }
  // Previous travel keeps month and year only: switching it on drops the exact dates (and back)
  function setPrevious(s, on) {
    s.previous = !!on;
    if (on) { if (!s.prevYear) s.prevYear = (s.depart || s.arrive || '').slice(0, 4); s.arrive = ''; s.depart = ''; }
    else { s.prevYear = ''; }
  }
  function openPinForm(s) {
    const m = markers[s.id]; if (!m || !m.bindPopup) return;
    const f = document.createElement('form');
    f.className = 'pinform';
    f.innerHTML = `<div class="pf-head"><span class="pf-num">${stopNum(s)}</span><select data-pf="iso3" aria-label="Country">${countryOpts}</select></div>
      <input data-pf="place" placeholder="Place (town, park, lake…) – optional" autocomplete="off">
      <div class="pf-ticks"><label class="pf-prev"><input type="checkbox" data-pf="previous"> Previous travel <small>(year only)</small></label>
        <label class="pf-prev"><input type="checkbox" data-pf="transit"> Transit only</label></div>
      <div class="pf-dates"><label>Arrived<input type="date" data-pf="arrive"></label><label>Left<input type="date" data-pf="depart"></label></div>
      <div class="pf-dates pf-months"><label>Year<input type="number" inputmode="numeric" min="1950" max="2100" step="1" placeholder="e.g. 2019" data-pf="prevYear"></label></div>
      <div class="pf-btns"><button type="submit">Done – click next place</button><button type="button" class="ghost danger" data-pf-del>Remove</button></div>`;
    ['iso3', 'place', 'arrive', 'depart', 'prevYear'].forEach(k => { $(`[data-pf="${k}"]`, f).value = s[k] || ''; });
    $('[data-pf="previous"]', f).checked = !!s.previous;
    $('[data-pf="transit"]', f).checked = !!s.transit;
    const showMode = () => { f.classList.toggle('is-prev', !!s.previous); };
    showMode();
    const upd = e => {
      const k = e.target.dataset.pf; if (!k) return;
      if (k === 'transit') { s.transit = e.target.checked; renderAll(); return; }
      if (k === 'previous') {
        setPrevious(s, e.target.checked); showMode();
        ['arrive', 'depart', 'prevYear'].forEach(x => { $(`[data-pf="${x}"]`, f).value = s[x] || ''; });
        renderAll(); $('.pf-num', f).textContent = stopNum(s);
        $(s.previous ? '[data-pf="prevYear"]' : '[data-pf="arrive"]', f).focus();
        return;
      }
      s[k] = e.target.value;
      if (k === 'iso3') s.manualCountry = true;
      if (k === 'arrive' && s.depart && s.depart < s.arrive) { s.depart = ''; $('[data-pf="depart"]', f).value = ''; }
      if (k === 'arrive' && !s.depart) $('[data-pf="depart"]', f).min = s.arrive;
      renderAll();
      $('.pf-num', f).textContent = stopNum(s);
    };
    f.addEventListener('change', upd);
    f.addEventListener('input', e => { if (e.target.dataset.pf === 'place') { s.place = e.target.value; updateReport(); syncMarkers(FRT.sortStops(state.stops)); } });
    f.addEventListener('submit', e => { e.preventDefault(); closePinForm(s); });
    $('[data-pf-del]', f).addEventListener('click', () => { closePinForm(s); state.stops = state.stops.filter(x => x !== s); renderAll(); });
    if (!isNarrow() || !openSheet(s, f)) {   // narrow screen: the form opens as a bottom sheet instead of a map popup
      if (m.unbindPopup) m.unbindPopup();
      m.bindPopup(f, { className: 'pinpop', minWidth: 240, maxWidth: 280, autoClose: true, closeOnClick: false, autoPanPadding: [20, 20] }).openPopup();
    }
    setTimeout(() => { const t = $(!s.iso3 ? '[data-pf="iso3"]' : s.previous ? '[data-pf="prevYear"]' : (s.arrive ? '[data-pf="depart"]' : '[data-pf="arrive"]'), f); if (t) t.focus({ preventScroll: true }); }, 50);
  }

  // ---------- pin form as a bottom sheet on narrow screens: the map stays visible and usable above it ----------
  // NARROW matches the layout breakpoint in style.css ("map on top, panels below").
  const NARROW = window.matchMedia('(max-width:1100px),(orientation:portrait)');
  const isNarrow = () => NARROW.matches;
  let sheetStop = null;   // the stop whose form is in the sheet (null = popup mode or closed)
  function openSheet(s, f) {
    const sheet = $('#pin-sheet'); if (!sheet) return false;
    sheetStop = s;
    sheet.innerHTML = '';
    sheet.appendChild(f);
    sheet.hidden = false;
    const scrim = $('#pin-sheet-backdrop'); if (scrim) scrim.hidden = false;
    if (map) {   // keep the pin in view above the sheet
      map.setView([s.lat, s.lng], Math.max(map.getZoom(), 5));
      map.panBy([0, Math.min(Math.round((sheet.offsetHeight || 160) / 2), 120)], { animate: false });
    }
    return true;
  }
  function hideSheet() {
    const sheet = $('#pin-sheet'); if (sheet) { sheet.hidden = true; sheet.innerHTML = ''; }
    const scrim = $('#pin-sheet-backdrop'); if (scrim) scrim.hidden = true;
    sheetStop = null;
  }
  function closePinForm(s) {
    if (sheetStop === s) hideSheet();
    const m = s ? markers[s.id] : null;
    if (m && m.closePopup) m.closePopup();
  }
  function stopById(id) { return state.stops.find(s => s.id === +id); }

  function renderAll() {
    const sorted = FRT.sortStops(state.stops);
    const box = $('#stops');
    const focusedId = document.activeElement && document.activeElement.closest('.stop') ? document.activeElement.closest('.stop').dataset.id : null;
    const focusedField = document.activeElement && (document.activeElement.dataset.f || document.activeElement.dataset.exp);
    box.innerHTML = '';
    const labels = FRT.stopLabels(sorted);
    sorted.forEach((s, i) => box.appendChild(renderStop(s, labels[i])));
    $('#empty').hidden = sorted.length > 0;
    $('#stop-count').textContent = sorted.length ? `(${sorted.length})` : '';
    if (focusedId && focusedField) {
      const el = $(`.stop[data-id="${focusedId}"] [data-f="${focusedField}"], .stop[data-id="${focusedId}"] [data-exp="${focusedField}"]`);
      if (el) el.focus({ preventScroll: true });
    }
    syncMarkers(sorted);
    updateReport();
  }

  function renderStop(s, n) {
    const el = $('#tpl-stop').content.firstElementChild.cloneNode(true);
    el.dataset.id = s.id;
    $('.num', el).textContent = n;
    $('[data-f="iso3"]', el).value = s.iso3 || '';
    $('[data-f="place"]', el).value = s.place;
    $('[data-f="arrive"]', el).value = s.arrive;
    $('[data-f="depart"]', el).value = s.depart;
    $('[data-f="previous"]', el).checked = !!s.previous;
    $('[data-f="prevYear"]', el).value = FRT.prevYear(s);
    el.classList.toggle('is-prev', !!s.previous);
    $('[data-f="other"]', el).value = s.other;
    if (s.lat == null) { $('[data-act="locate"]', el).hidden = true; $('[data-act="edit"]', el).hidden = true; }
    else {   // pinned: place and dates are edited in the box at the pin, so the card just shows them
      el.classList.add('pinned');
      const c = db.byIso[s.iso3];
      const when = (s.previous ? FRT.stopDates(s) + ' · previous travel' : (s.arrive || s.depart ? shortDate(s.arrive) + ' – ' + shortDate(s.depart) : 'no dates yet')) + (s.transit ? ' · transit only' : '');
      $('.sum', el).innerHTML = `<b>${esc(c ? c.name : 'Country?')}${s.place ? ' – ' + esc(s.place) : ''}</b><small>${esc(when)}</small>`;
    }
    renderStopDetails(el, s);
    return el;
  }

  function renderStopDetails(el, s) {
    const c = db.byIso[s.iso3];
    const rel = c ? FRT.relevantExposures(db, s) : {};
    // exposures grouped
    const groups = {};
    db.exposures.filter(e => e.id !== 'any').forEach(e => (groups[e.group] = groups[e.group] || []).push(e));
    $('.exp-groups', el).innerHTML = Object.entries(groups).map(([g, list]) => `
      <fieldset><legend>${esc(g)}</legend>${list.map(e => {
        const k = rel[e.id] || 0, on = s.exposures.includes(e.id);
        return `<label class="chk${k ? ' rel' : ''}${on ? ' on' : ''}" title="${esc(e.ask)}">
          <input type="checkbox" data-exp="${e.id}"${on ? ' checked' : ''}> <span>${esc(e.label)}</span>${k ? `<b>${k}</b>` : ''}</label>`;
      }).join('')}</fieldset>`).join('');
    $('.exp-hint', el).textContent = c ? `· numbers = possible infections ${s.lat != null ? 'at this pin' : 'in ' + c.name} · hover for questions to ask` : '· choose a country first';
    // alerts
    const alerts = c ? FRT.alertsFor(db, s.iso3, todayISO()) : [];
    $('.alerts', el).innerHTML = alerts.map(a => {
      const draft = a.feed_status === 'draft-unverified';
      const cls = `${a.stale ? ' stale' : ''}${draft ? ' draft' : !a.stale && !a.pathogen ? ' info' : ''}`;
      const prefix = `${a.stale ? 'STALE – re-check: ' : ''}${draft ? 'DRAFT / UNVERIFIED: ' : ''}${a.pathogen ? 'Alert: ' : 'Note: '}`;
      return `<div class="alert${cls}"><strong>${prefix}${esc(a.title)}</strong><br>${esc(a.detail)} <a href="${esc(a.source_url)}" target="_blank" rel="noopener">source</a> <small>(checked ${esc(a.date_checked)})</small>${draft ? '<br><b>Partner row: not verified or approved for clinical use. Confirm against the original source.</b>' : ''}</div>`;
    }).join('');
    renderPreview(el, s);
  }

  function renderPreview(el, s) {
    const c = db.byIso[s.iso3];
    if (c) {
      const res = FRT.analyse(db, { stops: [s], onset: state.onset }, todayISO()).stops[0];
      const seen = new Map();
      res.groups.forEach(g => g.items.forEach(x => { if (!seen.has(x.p.id) || x.t.status === 'fits') seen.set(x.p.id, x); }));
      const chips = Array.from(seen.values()).map(x =>
        `<span class="chip ${x.p.hcid ? 'hcid' : ''} t-${x.t.status}${x.dep ? ' dep' : ''}" title="Incubation ${esc(x.p.incubation_text)}${x.t.status !== 'unknown' ? ' · ' + FRT.TIMING_LABEL[x.t.status] : ''}${x.dep ? ' · only in parts of ' + esc(c.name) + ' – drop a pin to check' : ''}">${esc(x.p.name)}</span>`).join('');
      let where = '';
      if (s.lat != null && (res.areas.length || c.areaTags.length)) where = `<div class="area-line">${res.areas.length ? 'Pin is inside: <b>' + res.areas.map(esc).join('</b>; <b>') + '</b>' : 'Pin is outside all mapped risk areas.'}</div>`;
      else if (c.areaTags.length) where = `<div class="area-line">No pin: dashed items occur only in parts of ${esc(c.name)}.</div>`;
      const exNames = Array.from(new Set(res.excluded.map(x => db.pathogens[x.pathogen].name)));
      const ex = exNames.length ? `<div class="excl"><b>Not at this pin</b> (other parts of ${esc(c.name)}): ${exNames.map(esc).join(', ')}</div>` : '';
      const shortLab = id => { const e = db.expById[id] || {}; return e.short || e.label || id; };
      const hcDraft = res.hcid.some(isDraftHcid);
      const hc = res.hcid.length ? `<div class="hcidbox">${hcDraft ? '<div class="feed-draft"><b>DRAFT / UNVERIFIED PARTNER ROWS:</b> not verified or approved for clinical use. Confirm against current UKHSA, NaTHNaC or original sources.</div>' : ''}<div class="pv-head">HCIDs listed for ${esc(c.name)} <small>(local and partner reports; listed, not a risk estimate)</small></div><ul>${res.hcid.map(h => {
        const draft = isDraftHcid(h);
        const source = h.country ? esc(rowSourceLabel(h.country)) + ': ' : '';
        const cat = h.country ? `${source}${esc(h.country.category_text)}, ${esc(h.country.last_reported)}` : '';
        const areaLabel = a => `${esc(a.name)} [${esc(rowSourceLabel(a.row))}]`;
        const inArea = h.areas.filter(a => a.inside === true).map(a => `<div class="hc-area">Pin is inside: ${areaLabel(a)}</div>`).join('');
        const outArea = h.areas.length && !h.areas.some(a => a.inside === true) ? `<div class="hc-area muted">${h.areas[0].inside === null ? 'No pin – areas' : 'Pin outside areas'}: ${h.areas.map(areaLabel).join('; ')}</div>` : '';
        return `<li class="hc-${h.win.state}${draft ? ' draft' : ''}"><b>${esc(h.p.name)}</b>${h.p.hcid_group ? ` <small>[${esc(h.p.hcid_group)}]</small>` : ''}${draft ? ' <span class="draft-label">DRAFT / UNVERIFIED</span>' : ''}<div>${cat}</div>${inArea}${outArea}
          <div class="hc-win">${esc(h.win.text)}</div>
          <div class="muted">${h.ticked.length ? '<b>Recorded:</b> ' + h.ticked.map(x => esc(shortLab(x))).join(', ') + ' · ' : ''}Ask about: ${h.ask.map(x => esc(shortLab(x))).join(', ')}</div>
          ${h.p.reservoir_vector ? `<div class="muted">Spread: ${esc(h.p.reservoir_vector)}</div>` : ''}</li>`;
      }).join('')}</ul></div>` : '';
      $('.preview', el).innerHTML = `${where}${hc}<div class="pv-head">Possible infections for this stop <small>(${seen.size})</small></div>${chips}${ex}`;
      $('.links', el).innerHTML = FRT.links(c).map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(' · ') +
        ` · <a class="report-issue" href="${esc(issueUrl(c, s))}" target="_blank" rel="noopener">Report a problem with ${esc(c.name)} data</a>`;
    } else {
      $('.preview', el).innerHTML = '<div class="pv-head muted">Choose the country to see possible infections.</div>';
      $('.links', el).innerHTML = '';
    }
  }

  function syncMarkers(sorted) {
    if (!map) return;
    const ids = new Set(sorted.map(s => s.id));
    Object.keys(markers).forEach(id => { if (!ids.has(+id)) { map.removeLayer(markers[id]); delete markers[id]; } });
    const labels = FRT.stopLabels(sorted);
    sorted.forEach((s, i) => {
      if (s.lat == null) return;
      const icon = L.divIcon({ className: 'pin' + (s.previous ? ' prev' : ''), html: `<span><b>${labels[i]}</b></span>`, iconSize: [28, 28], iconAnchor: [14, 28] });
      if (!markers[s.id]) {
        const m = L.marker([s.lat, s.lng], { draggable: true, icon, keyboard: true }).addTo(map);
        m.on('dragend', () => {
          const ll = m.getLatLng().wrap(); s.lat = ll.lat; s.lng = ll.lng; s.areas = areasAt(s.lat, s.lng);
          if (!s.manualCountry) s.iso3 = detect(s.lat, s.lng);
          renderAll();
        });
        m.on('click', () => { openPinForm(s); if (sheetStop) return;   // the bottom sheet is open: do not scroll away from it
          const c = $(`.stop[data-id="${s.id}"]`); if (c) { showTab('trip'); c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 1200); } });
        markers[s.id] = m;
      } else { markers[s.id].setIcon(icon); markers[s.id].setLatLng([s.lat, s.lng]); }
      const c = db.byIso[s.iso3];
      const when = (s.previous ? (FRT.prevYear(s) ? FRT.stopDates(s) : 'add year') + ' · previous'
        : (s.arrive || s.depart ? shortDate(s.arrive) + ' – ' + shortDate(s.depart) : 'add dates')) + (s.transit ? ' · transit' : '');
      const lab = `<b>${esc(s.place || (c ? c.name : 'Country?'))}</b><br>${esc(when)}`;
      if (markers[s.id].unbindTooltip) markers[s.id].unbindTooltip();
      markers[s.id].bindTooltip(lab, { permanent: true, direction: 'right', offset: [12, -16], className: 'pinlabel' });
    });
  }

  // ---------- events ----------
  function bindGlobal() {
    const stops = $('#stops');
    stops.addEventListener('input', e => {
      const card = e.target.closest('.stop'); if (!card) return;
      const s = stopById(card.dataset.id), f = e.target.dataset.f;
      if (f === 'place' || f === 'other') { s[f] = e.target.value; updateReport(); if (f === 'place') syncMarkers(FRT.sortStops(state.stops)); }
    });
    stops.addEventListener('change', e => {
      const card = e.target.closest('.stop'); if (!card) return;
      const s = stopById(card.dataset.id), f = e.target.dataset.f;
      if (e.target.dataset.exp) {
        const id = e.target.dataset.exp;
        s.exposures = e.target.checked ? s.exposures.concat(id) : s.exposures.filter(x => x !== id);
        e.target.closest('.chk').classList.toggle('on', e.target.checked);
        refreshPreview(card, s); updateReport(); return;
      }
      if (f === 'iso3') { s.iso3 = e.target.value; s.manualCountry = true; renderAll(); }
      else if (f === 'previous') { setPrevious(s, e.target.checked); renderAll(); }
      else if (f === 'prevYear') { s.prevYear = e.target.value; renderAll(); }
      else if (f === 'arrive' || f === 'depart') {
        s[f] = e.target.value;
        if (f === 'arrive' && s.depart && s.depart < s.arrive) s.depart = '';
        renderAll();
      }
    });
    stops.addEventListener('click', e => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      const card = b.closest('.stop'), s = stopById(card.dataset.id);
      if (b.dataset.act === 'del') { state.stops = state.stops.filter(x => x !== s); renderAll(); }
      if (b.dataset.act === 'edit' && map && s.lat != null) { map.setView([s.lat, s.lng], Math.max(map.getZoom(), 5)); openPinForm(s); }
      if (b.dataset.act === 'locate' && map && s.lat != null) map.setView([s.lat, s.lng], Math.max(map.getZoom(), 6));
    });
    $('#onset').addEventListener('change', e => { state.onset = e.target.value; renderAll(); });
    $('#returned').addEventListener('change', e => { state.returned = e.target.value; updateReport(); });
    $('#notes').addEventListener('input', e => { state.notes = e.target.value; updateReport(); });
    $('#add-stop').addEventListener('click', () => addStop(null));
    $('#place-search').addEventListener('submit', e => { e.preventDefault(); placeSearch($('#search-q').value); });
    document.addEventListener('click', e => { if (!e.target.closest('#place-search')) $('#search-results').hidden = true; });
    $('#clear').addEventListener('click', () => {
      if (!state.stops.length && !state.onset) return;
      const b = $('#clear');
      if (b.dataset.confirm) { hideSheet(); state.stops = []; state.onset = state.returned = state.notes = '';
        ['#onset', '#returned', '#notes'].forEach(s => { $(s).value = ''; }); delete b.dataset.confirm; b.textContent = 'Clear all'; renderAll(); }
      else { b.dataset.confirm = '1'; b.textContent = 'Click again to clear'; setTimeout(() => { delete b.dataset.confirm; b.textContent = 'Clear all'; }, 3000); }
    });
    document.querySelectorAll('input[name="overlay"]').forEach(r => r.addEventListener('change', setOverlay));
    if ($('#hcid-pick')) $('#hcid-pick').addEventListener('change', setOverlay);
    if ($('#detailed')) $('#detailed').addEventListener('change', updateReport);
    $$('.tabs [data-tab]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
    $('#go-report').addEventListener('click', () => showTab('report'));
    $('#go-path').addEventListener('click', () => showTab('pathogens'));
    $('#download').addEventListener('click', () => download('pathogens'));
    $('#download-itin').addEventListener('click', () => download('itinerary'));
    const copier = (pre, msg) => async () => {
      try { await navigator.clipboard.writeText($(pre).textContent); $(msg).textContent = 'Copied'; }
      catch (_) { const r = document.createRange(); r.selectNodeContents($(pre)); getSelection().removeAllRanges(); getSelection().addRange(r); $(msg).textContent = 'Selected – press Ctrl/Cmd+C'; }
      setTimeout(() => { $(msg).textContent = ''; }, 2500);
    };
    $('#copy').addEventListener('click', copier('#report', '#copied'));
    $('#copy-itin').addEventListener('click', copier('#report-itin', '#copied-itin'));
    $('#paste-load').addEventListener('click', loadPasted);
    // pathogen lists (tab and stop cards) appear only once the user confirms they are an infection specialist
    $('#specialist').addEventListener('change', e => { setSpecialist(e.target.checked); });
    setSpecialist(false);
    $('#data-country').addEventListener('change', renderDataTable);
    $('#export-expanded').addEventListener('click', exportExpanded);
    // bottom sheet (narrow screens): tap the scrim or press Escape to close it; rotate back to wide = drop it
    const scrim = $('#pin-sheet-backdrop'); if (scrim) scrim.addEventListener('click', hideSheet);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetStop) hideSheet(); });
    if (NARROW.addEventListener) NARROW.addEventListener('change', () => { if (!NARROW.matches) hideSheet(); });
  }
  function refreshPreview(card, s) { renderPreview(card, s); }
  function showTab(name) {
    $$('.tabs [data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    $$('.tab').forEach(t => { t.hidden = t.id !== 'tab-' + name; });
    if (name === 'report' || name === 'pathogens') updateReport();
  }
  function setSpecialist(on) {
    state.specialist = !!on;
    $('#specialist').checked = !!on;
    document.body.classList.toggle('specialist', !!on);
    $('#path-content').hidden = !on;
    $('[data-tab="pathogens"]').hidden = !on;          // no Pathogens tab or button unless ticked
    $('#go-path').hidden = !on;
    if (!on && !$('#tab-pathogens').hidden) showTab('about');
    updateReport();
  }

  // ---------- paste an itinerary produced by this site back in (no need to re-drop pins) ----------
  function parseItinerary(text) {
    const lines = text.replace(/\r/g, '').split('\n');
    const out = { stops: [], onset: '', returned: '', notes: '', skipped: [] };
    const byLabel = {};
    db.exposures.forEach(e => { [e.short, e.label, e.id].filter(Boolean).forEach(l => { byLabel[l.toLowerCase()] = e.id; }); });
    let cur = null, field = null, prevSection = false;
    const flush = () => {
      if (!cur) return;
      const acts = cur._acts.join(' ').trim();
      if (acts && !/^(none recorded|transit only)$/i.test(acts)) acts.split(/;\s*/).forEach(a => {
        const id = byLabel[a.trim().toLowerCase()]; if (id) cur.exposures.push(id); else if (a.trim()) out.skipped.push('activity "' + a.trim() + '"');
      });
      cur.other = cur._other.join(' ').trim(); delete cur._acts; delete cur._other;
      out.stops.push(cur); cur = null;
    };
    for (let raw of lines) {
      const ln = raw.trim();
      if (/^DETAILED ITINERARY|^POSSIBLE PATHOGENS/i.test(ln)) break;           // stop at the pathogen section if pasted too
      if (!ln) { field = null; continue; }
      let m;
      if ((m = /^Fever onset:\s*(\d{4}-\d{2}-\d{2})?.*?Returned to UK:\s*(\d{4}-\d{2}-\d{2})?/i.exec(ln))) { out.onset = m[1] || ''; out.returned = m[2] || ''; continue; }
      if (/^PREVIOUS TRAVEL$/i.test(ln)) { flush(); prevSection = true; continue; }
      if (/^ITINERARY/i.test(ln)) { flush(); prevSection = false; continue; }
      if ((m = /^Notes:\s*(.*)$/i.exec(ln)) && !cur) { out.notes = m[1]; field = 'notes'; continue; }
      if ((m = /^(P?\d+)\.\s+(.*)$/.exec(ln))) {
        flush();
        let rest = m[2], previous = /^P/.test(m[1]) || prevSection, arrive = '', depart = '', prevYear = '';
        let d;
        if ((d = /^(\d{4}-\d{2}-\d{2}|\?) to (\d{4}-\d{2}-\d{2}|\?)\s+(.*)$/.exec(rest))) { arrive = d[1] === '?' ? '' : d[1]; depart = d[2] === '?' ? '' : d[2]; rest = d[3]; previous = false; }
        else if ((d = /^(\d{4}|\?)\s+(.*)$/.exec(rest))) { prevYear = d[1] === '?' ? '' : d[1]; rest = d[2]; previous = true; }
        cur = { raw: rest, previous, arrive, depart, prevYear, exposures: [], _acts: [], _other: [] };
        field = 'head'; continue;
      }
      if (cur && (m = /^Activities:\s*(.*)$/i.exec(ln))) { cur._acts.push(m[1]); field = 'acts'; continue; }
      if (cur && (m = /^Other:\s*(.*)$/i.exec(ln))) { cur._other.push(m[1]); field = 'other'; continue; }
      if (cur && field === 'head') { cur.raw += ' ' + ln; continue; }
      if (cur && field === 'acts') { cur._acts.push(ln); continue; }
      if (cur && field === 'other') { cur._other.push(ln); continue; }
      if (field === 'notes') { out.notes += ' ' + ln; continue; }
    }
    flush();
    // "Country – Place (transit only) (lat, lng)" or "(no map pin)"
    out.stops.forEach(st => {
      let r = st.raw.trim(), m;
      st.lat = st.lng = null;
      if ((m = /\((-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\)\s*$/.exec(r))) { st.lat = +m[1]; st.lng = +m[2]; r = r.slice(0, m.index).trim(); }
      else r = r.replace(/\(no map pin\)\s*$/i, '').trim();
      if (/\(transit only\)$/i.test(r)) { st.transit = true; r = r.replace(/\(transit only\)$/i, '').trim(); }
      const dash = r.indexOf(' – ');
      const cname = (dash >= 0 ? r.slice(0, dash) : r).trim();
      st.place = dash >= 0 ? r.slice(dash + 3).trim() : '';
      const c = db.byName[cname.toLowerCase()];
      st.iso3 = c ? c.iso3 : (st.lat != null ? detect(st.lat, st.lng) : '');
      if (!st.iso3) out.skipped.push('country "' + cname + '"');
      delete st.raw;
    });
    return out;
  }
  function loadPasted() {
    const msg = $('#paste-msg'), txt = $('#paste-text').value;
    if (!txt.trim()) { msg.textContent = 'Paste the itinerary text first.'; return; }
    const r = parseItinerary(txt);
    if (!r.stops.length) { msg.textContent = 'No places found – paste the text from "ITINERARY" onwards.'; return; }
    state.stops = r.stops.map(st => Object.assign(st, { id: nextId++, areas: st.lat != null ? areasAt(st.lat, st.lng) : [], manualCountry: true }));
    state.onset = r.onset; state.returned = r.returned; state.notes = r.notes;
    $('#onset').value = state.onset; $('#returned').value = state.returned; $('#notes').value = state.notes;
    renderAll();
    const pinned = state.stops.filter(s => s.lat != null);
    if (map && pinned.length && map.fitBounds && window.L && L.latLngBounds) map.fitBounds(L.latLngBounds(pinned.map(s => [s.lat, s.lng])), { padding: [40, 40], maxZoom: 7 });
    msg.textContent = `Loaded ${state.stops.length} place${state.stops.length > 1 ? 's' : ''}` + (r.skipped.length ? ` – not recognised: ${r.skipped.join(', ')}` : '.');
    $('#paste-text').value = '';
  }

  // ---------- report ----------
  function currentText(part) {
    const res = FRT.analyse(db, state, todayISO());
    const now = new Date();
    const stamp = now.toISOString().slice(0, 10) + ' ' + now.toTimeString().slice(0, 5);
    const detailed = part === 'pathogens' && !!($('#detailed') && $('#detailed').checked);
    return { res, text: FRT.renderText(db, state, res, { now: stamp, part, detailed }) };
  }
  function updateReport() {
    if (!db) return;
    const empty = 'Add at least one place stayed to build the report.';
    const itin = currentText('itinerary');
    $('#report-itin').textContent = state.stops.length ? itin.text : empty;
    const res = itin.res;
    if (state.specialist) {
      $('#report').textContent = state.stops.length ? currentText('pathogens').text : empty;
      renderTimeline(res);
      $('#report-count').textContent = res.summary.length ? res.summary.length : '';
      $('#report-count').className = 'badge' + (res.hcid.length ? ' warn' : '');
    } else {
      $('#report').textContent = ''; $('#timeline').innerHTML = '';
      $('#report-count').textContent = ''; $('#report-count').className = 'badge';
    }
  }
  function download(part) {
    if (part === 'pathogens' && !state.specialist) return;
    const { text } = currentText(part);
    const blob = new Blob([text.replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${part === 'pathogens' ? 'possible-pathogens' : 'travel-itinerary'}-${todayISO()}.txt`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- data tab ----------
  function renderData() {
    $('#db-version').textContent = db.version || 'not set';
    if ($('#about-version')) $('#about-version').textContent = db.version || 'not set';
    $('#db-problems').innerHTML = db.problems.length
      ? `<div class="alert"><strong>${db.problems.length} problem(s) in the data files:</strong><ul>${db.problems.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>` : '';
  }
  function renderDataTable() {
    const iso = $('#data-country').value, c = db.byIso[iso];
    if (!c) { $('#data-table').innerHTML = ''; return; }
    const issue = `<p><a class="report-issue" href="${esc(issueUrl(c))}" target="_blank" rel="noopener">Report a problem with ${esc(c.name)} data</a></p>`;
    const rows = [];
    db.exposures.forEach(e => FRT.rulesFor(db, iso, e.id).forEach(r => rows.push([e.label, db.pathogens[r.pathogen].name + (r.dep ? ' (parts of country only)' : ''), db.pathogens[r.pathogen].incubation_text, r.note, r.where, r.source])));
    (db.hcidBy[iso] || []).forEach(h => rows.unshift([`HCID (${rowSourceLabel(h)})${isDraftFeedRow(h) ? ' – DRAFT / UNVERIFIED' : ''}${h.show ? '' : ' – hidden'}`, db.pathogens[h.hcid].name, db.pathogens[h.hcid].incubation_text,
      `${h.category_text}, ${h.last_reported}${h.notes ? ' – ' + h.notes : ''}`, h.area ? 'area: ' + h.area : 'country', h.source]));
    FRT.alertsFor(db, iso, todayISO()).forEach(a => rows.unshift([`ALERT${isDraftFeedRow(a) ? ' (DRAFT / UNVERIFIED PARTNER)' : ''}`, a.pathogen ? db.pathogens[a.pathogen].name : '', '', a.title, a.where, a.source_url]));
    $('#data-table').innerHTML = issue + `<p class="muted">${esc(c.name)} · region <code>${esc(c.region)}</code> · subregion <code>${esc(c.subregion)}</code> · tags <code>${esc(c.tags.join('; ') || 'none')}</code>${c.areaTags.length ? ` · limited to mapped areas: <code>${esc(c.areaTags.join('; '))}</code>` : ''}</p>
      ${c.areaTags.length ? `<p class="muted">Mapped areas: ${db.areas.filter(a => (!a.countries.length || a.countries.includes(c.iso3)) && a.tags.some(t => c.areaTags.includes(t))).map(a => esc(a.name)).join(' · ')}</p>` : ''}
      <div class="scroll"><table><thead><tr><th>Exposure</th><th>Pathogen</th><th>Incubation</th><th>Note</th><th>Matched by (where)</th><th>Source</th></tr></thead>
      <tbody>${rows.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function exportExpanded() {
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['country', 'iso3', 'exposure', 'pathogen', 'incubation', 'parts_of_country_only', 'note', 'source'].join(',')];
    db.countries.forEach(c => db.exposures.forEach(e => FRT.rulesFor(db, c.iso3, e.id).forEach(r => {
      const p = db.pathogens[r.pathogen];
      lines.push([c.name, c.iso3, e.label, p.name, p.incubation_text, r.dep ? 'yes' : '', r.note, r.source].map(q).join(','));
    })));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv' }));
    a.download = `country-exposure-pathogen-${db.version || todayISO()}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
  }
})();
