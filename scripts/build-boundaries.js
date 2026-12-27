/* Build countries-iso3.geojson from world-atlas countries-50m TopoJSON + g4d3/frt countries.csv.
 * Keys every feature by ISO3, applies a territory->sovereign crosswalk, splits the
 * French overseas departments out of France's MultiPolygon using the OVERSEAS boxes from app.js,
 * and moves the existing Natural Earth Crimea polygon from Russia to Ukraine (project policy
 * confirmed by the repository owner on 24 Dec 2026). No replacement border geometry is drawn.
 *
 * Usage (from the repo root):
 *   curl -o scripts/countries-50m.topojson https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json
 *   node scripts/build-boundaries.js
 * Inputs : scripts/countries-50m.topojson (world-atlas@2.0.2, Natural Earth 1:50m), countries.csv
 * Outputs: countries-iso3.geojson (used by app.js), scripts/features-match.csv (audit of every match)
 * The input topojson used for the committed file had SHA-256
 *   BDQs3B4wFrzX2xYw3pVoTWe3n+PIxGAyHoeu9GlQI5Q= (base64), matching jsDelivr's published hash.
 * Known source limits at 1:50m: Tuvalu has no polygon; Siachen Glacier is deliberately unassigned
 * (disputed, no ISO3); tiny islands and coastal pins can fall outside the generalized coastline.
 * app.js has a separate, limited 5 km nearest-coast fallback for otherwise unmatched coastal pins.
 */
const fs = require('fs');
const path = require('path');
const DIR = path.resolve(__dirname, '..') + '/'; // repository root, independent of current directory
const SCRIPT_DIR = __dirname + '/';
const topo = JSON.parse(fs.readFileSync(SCRIPT_DIR + 'countries-50m.topojson', 'utf8'));
const csvText = fs.readFileSync(DIR + 'countries.csv', 'utf8');

// ---- CSV (same rules as FRT.parseCSV) ----
function parseCSV(text) {
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const live = rows.filter(r => r.some(x => x.trim() !== '') && !String(r[0]).trim().startsWith('#'));
  const head = live[0].map(h => h.trim());
  return live.slice(1).map(r => { const o = {}; head.forEach((h, i) => { o[h] = (r[i] || '').trim(); }); return o; });
}
const list = s => String(s || '').split(';').map(x => x.trim()).filter(Boolean);
const lc = s => s.toLowerCase();
const countries = parseCSV(csvText);
const byNum = {}, byName = {}, byIso = {};
countries.forEach(c => {
  byIso[c.iso3] = c;
  if (c.iso_num) byNum[String(parseInt(c.iso_num, 10))] = c;
  [c.name].concat(list(c.aliases)).forEach(n => { byName[lc(n)] = c; });
});

// Territory -> sovereign crosswalk for Natural Earth features with no row in countries.csv.
const CROSSWALK = {
  'Vatican': 'ITA',
  'N. Mariana Is.': 'USA',
  'S. Geo. and the Is.': 'GBR',
  'Br. Indian Ocean Ter.': 'GBR',
  'Pitcairn Is.': 'GBR',
  'Jersey': 'GBR',
  'Guernsey': 'GBR',
  'Isle of Man': 'GBR',
  'Niue': 'NZL',
  'Cook Is.': 'NZL',
  'Wallis and Futuna Is.': 'FRA',
  'St-Martin': 'FRA',
  'St-Barthélemy': 'FRA',
  'Åland': 'FIN',
  'Faeroe Is.': 'DNK',
  'Heard I. and McDonald Is.': 'AUS',
  'Norfolk Island': 'AUS',
  'Indian Ocean Ter.': 'AUS'   // Christmas Island and Cocos (Keeling) Islands, Australian external territory
};
// Deliberately not assigned to any country (disputed, no ISO3). Reported, not silently dropped.
const SKIP = { 'Siachen Glacier': 'disputed India/Pakistan, no ISO3' };
// Same boxes as OVERSEAS in app.js: [iso3, latMin, latMax, lngMin, lngMax]
const OVERSEAS = [['GUF', 2, 6, -55, -51.5], ['MTQ', 14.3, 15, -61.3, -60.7], ['GLP', 15.8, 16.6, -61.9, -60.9],
  ['REU', -21.5, -20.8, 55.1, 55.9], ['MYT', -13.1, -12.6, 44.9, 45.4]];

// ---- TopoJSON decode ----
const tr = topo.transform;
const arcs = topo.arcs.map(arc => {
  const pts = []; let x = 0, y = 0;
  for (const p of arc) {
    if (tr) { x += p[0]; y += p[1]; pts.push([x * tr.scale[0] + tr.translate[0], y * tr.scale[1] + tr.translate[1]]); }
    else pts.push([p[0], p[1]]);
  }
  return pts;
});
function ring(arcIdxs) {
  const out = [];
  for (const idx of arcIdxs) {
    let a = idx < 0 ? arcs[-idx - 1].slice().reverse() : arcs[idx];
    if (out.length) a = a.slice(1);
    for (const p of a) out.push(p);
  }
  return out;
}
function polysOf(g) {
  if (g.type === 'Polygon') return [g.arcs.map(ring)];
  if (g.type === 'MultiPolygon') return g.arcs.map(poly => poly.map(ring));
  return [];
}
const r3 = n => Math.round(n * 1000) / 1000;
function roundRing(r) {
  const out = [];
  for (const p of r) {
    const q = [r3(p[0]), r3(p[1])];
    if (!out.length || out[out.length - 1][0] !== q[0] || out[out.length - 1][1] !== q[1]) out.push(q);
  }
  if (out.length && (out[0][0] !== out[out.length - 1][0] || out[0][1] !== out[out.length - 1][1])) out.push(out[0].slice());
  return out;
}
function bboxOf(ringPts) {
  let a = [180, 90, -180, -90];
  for (const p of ringPts) {
    a[0] = Math.min(a[0], p[0]); a[1] = Math.min(a[1], p[1]);
    a[2] = Math.max(a[2], p[0]); a[3] = Math.max(a[3], p[1]);
  }
  return a; // [lngMin, latMin, lngMax, latMax]
}

const geoms = topo.objects.countries.geometries;
const outFeatures = [];
const unmatched = [], crosswalkApplied = [], fraSplit = {}, droppedRings = [], skipped = [], viaName = [], noId = [];
const isoSeen = {};
const matchRows = [['id', 'name', 'via', 'iso3']];

for (const g of geoms) {
  const name = (g.properties && g.properties.name) || '';
  if (SKIP[name]) { skipped.push({ name, reason: SKIP[name] }); matchRows.push([String(g.id), name, 'skipped', '']); continue; }
  if (g.id == null) noId.push(name);
  let iso3 = null, via = '';
  if (g.id != null && byNum[String(parseInt(g.id, 10))]) { iso3 = byNum[String(parseInt(g.id, 10))].iso3; via = 'iso_num'; }
  else if (byName[lc(name)]) { iso3 = byName[lc(name)].iso3; via = 'name'; }
  else if (CROSSWALK[name]) { iso3 = CROSSWALK[name]; via = 'crosswalk'; crosswalkApplied.push({ name, id: String(g.id), iso3 }); }
  matchRows.push([String(g.id), name, via || 'unmatched', iso3 || '']);
  if (via === 'name') viaName.push({ id: String(g.id), name, iso3 });
  if (!iso3) { unmatched.push({ id: String(g.id), name }); continue; }

  let polys = polysOf(g);
  // Split French overseas departments out of France's polygons.
  if (iso3 === 'FRA') {
    const groups = { FRA: [] };
    for (const poly of polys) {
      const b = bboxOf(poly[0]);
      const hit = OVERSEAS.find(([, la0, la1, ln0, ln1]) =>
        b[1] >= la0 - 0.2 && b[3] <= la1 + 0.2 && b[0] >= ln0 - 0.2 && b[2] <= ln1 + 0.2);
      const key = hit ? hit[0] : 'FRA';
      (groups[key] = groups[key] || []).push(poly);
      if (hit) { (fraSplit[key] = fraSplit[key] || []).push(b.map(v => Math.round(v * 100) / 100)); }
    }
    for (const [key, ps] of Object.entries(groups)) {
      if (!ps.length) continue;
      outFeatures.push(makeFeature(key, key === 'FRA' ? name : (byIso[key] ? byIso[key].name : key), ps));
      isoSeen[key] = true;
    }
    continue;
  }
  outFeatures.push(makeFeature(iso3, name, polys));
  isoSeen[iso3] = true;
}

function makeFeature(iso3, name, polys) {
  const rounded = [];
  for (const poly of polys) {
    const rings = [];
    for (const r of poly) {
      const rr = roundRing(r);
      if (rr.length < 4) { droppedRings.push({ iso3, name, points: rr.length }); continue; }
      rings.push(rr);
    }
    if (rings.length) rounded.push(rings);
  }
  const geometry = rounded.length === 1
    ? { type: 'Polygon', coordinates: rounded[0] }
    : { type: 'MultiPolygon', coordinates: rounded };
  return { type: 'Feature', properties: { iso3, name }, geometry };
}

// Project policy confirmed 24 Dec 2026: Crimea registers as Ukraine (UKR), not Russia (RUS).
// Move the existing source polygon between the two features; do not draw or alter its rings.
// The pinned world-atlas@2.0.2 source has exactly one Russian polygon with this rounded bbox.
const CRIMEA_BBOX = [32.507, 44.387, 36.575, 46.22]; // [lngMin, latMin, lngMax, latMax]
function assignCrimeaToUkraine() {
  const from = outFeatures.find(f => f.properties.iso3 === 'RUS');
  const to = outFeatures.find(f => f.properties.iso3 === 'UKR');
  if (!from || !to || from.geometry.type !== 'MultiPolygon' || to.geometry.type !== 'MultiPolygon') {
    throw new Error('Crimea policy expects MultiPolygon features for both RUS and UKR');
  }
  const matches = from.geometry.coordinates.filter(poly => {
    const b = bboxOf(poly[0]);
    return CRIMEA_BBOX.every((v, i) => Math.abs(b[i] - v) < 0.00001);
  });
  if (matches.length !== 1) throw new Error('Expected exactly one source Crimea polygon, found ' + matches.length);
  const crimea = matches[0];
  from.geometry.coordinates = from.geometry.coordinates.filter(poly => poly !== crimea);
  to.geometry.coordinates.push(crimea);
  matchRows.push(['', 'Crimea polygon (existing Natural Earth geometry)', 'policy: moved from RUS', 'UKR']);
  return { from: 'RUS', to: 'UKR', bbox: CRIMEA_BBOX, ringsChanged: 0 };
}
const crimeaPolicy = assignCrimeaToUkraine();

const fc = { type: 'FeatureCollection', features: outFeatures };
fs.writeFileSync(DIR + 'countries-iso3.geojson', JSON.stringify(fc));
fs.writeFileSync(SCRIPT_DIR + 'features-match.csv', matchRows.map(r => r.map(v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v).join(',')).join('\n'));

const csvMissing = countries.filter(c => !isoSeen[c.iso3]).map(c => c.iso3 + ' ' + c.name);
const isoNotInCsv = Object.keys(isoSeen).filter(i => !byIso[i]);
const size = fs.statSync(DIR + 'countries-iso3.geojson').size;
console.log(JSON.stringify({
  inputFeatures: geoms.length,
  outputFeatures: outFeatures.length,
  unmatched,
  skipped,
  noId,
  viaName,
  crosswalkApplied,
  crimeaPolicy,
  fraSplit,
  droppedRings: droppedRings.slice(0, 20),
  droppedRingCount: droppedRings.length,
  csvMissing,
  isoNotInCsv,
  distinctIso3: Object.keys(isoSeen).length,
  sizeBytes: size
}, null, 2));
