const fs = require('fs');
const path = require('path');
const assert = require('assert');
const ROOT = path.resolve(__dirname, '..');
const FRT = require(path.join(ROOT, 'engine.js'));
const checks = [];
function check(name, fn) { fn(); checks.push({name, pass:true}); }
function read(name) { return fs.readFileSync(path.join(ROOT, name), 'utf8'); }

function rawDB() {
  return {
    countries: [{iso3:'COD', iso_num:'180', name:'Democratic Republic of the Congo', region:'Africa', subregion:'Middle Africa', tags:'', area_tags:'', aliases:''}],
    exposures: [], pathogens: [{id:'ebola', name:'Ebola disease', group:'VHF', inc_min_days:'2', inc_max_days:'21', incubation_text:'2–21 d', hcid:'yes', risk_window_days:'21', notes:'', source:'test', priority:'1', hcid_group:'', reservoir_vector:'', season:''}],
    rules: [], alerts: [], hcid: [], areas: [], version:'2026-12-24'
  };
}
const snapshot = {asOf:'2026-12-21', events:[{title:'Ebola disease, synthetic test', hcid:true, status:'active', countries:['COD'], fig:'Synthetic test only', src:[{u:'https://example.test/source', t:'Test source'}]}]};

check('feed rows preserve draft provenance', () => {
  const db = FRT.buildDB(rawDB());
  const rows = FRT.feedRows(db, snapshot, 'Outbreak watch tool', 'draft-unverified');
  assert.strictEqual(rows.alerts.length, 1);
  assert.strictEqual(rows.hcid.length, 1);
  for (const row of rows.alerts.concat(rows.hcid)) {
    assert.strictEqual(row.feed, true);
    assert.strictEqual(row.feed_label, 'Outbreak watch tool');
    assert.strictEqual(row.feed_status, 'draft-unverified');
  }
});

const raw = rawDB();
const initial = FRT.buildDB(raw);
const feed = FRT.feedRows(initial, snapshot, 'Outbreak watch tool', 'draft-unverified');
raw.alerts = feed.alerts;
raw.hcid = feed.hcid;
const db = FRT.buildDB(raw);
const stop = {id:1, iso3:'COD', place:'Synthetic', lat:null, lng:null, areas:[], arrive:'2026-12-01', depart:'2026-12-05', exposures:[], other:'', previous:false, transit:false};
const trip = {onset:'2026-12-10', returned:'', notes:'', stops:[stop]};
const analysed = FRT.analyse(db, trip, '2026-12-24');

check('short report carries draft warning and partner label', () => {
  const text = FRT.renderText(db, trip, analysed, {now:'2026-12-24 00:00', part:'pathogens', detailed:false});
  assert(text.includes('WARNING: DRAFT / UNVERIFIED PARTNER DATA'));
  assert(text.includes('WARNING: EDUCATIONAL TOOL ONLY'));
  assert(text.includes('Current outbreak (DRAFT / UNVERIFIED)'));
  assert(text.includes('HCIDs reported (Outbreak watch tool)'));
});

check('detailed report carries draft warning and does not relabel partner as UKHSA', () => {
  const text = FRT.renderText(db, trip, analysed, {now:'2026-12-24 00:00', part:'pathogens', detailed:true});
  assert(text.includes('WARNING: DRAFT / UNVERIFIED PARTNER DATA'));
  assert(text.includes('WARNING: EDUCATIONAL TOOL ONLY'));
  assert(text.includes('DRAFT / UNVERIFIED PARTNER ROW'));
  assert(text.includes('OUTBREAK WATCH TOOL COD'));
  assert(!text.includes('UKHSA COD: Current outbreak'));
  assert(text.includes('HCIDs REPORTED BY OUTBREAK WATCH TOOL FOR THE COUNTRIES VISITED'));
});

check('API query exposes feed metadata', () => {
  const result = FRT.query(db, {country:'COD', arrive:'2026-12-01', depart:'2026-12-05', onset:'2026-12-10', today:'2026-12-24'});
  assert.strictEqual(result.review_status.status, 'incomplete');
  assert(result.review_status.warning.includes('WARNING: EDUCATIONAL TOOL ONLY'));
  assert.strictEqual(result.hcid[0].feed, true);
  assert.strictEqual(result.hcid[0].feed_status, 'draft-unverified');
  assert.strictEqual(result.hcid[0].ukhsa_category, '');
  assert.strictEqual(result.alerts[0].feed_label, 'Outbreak watch tool');
  assert.strictEqual(result.alerts[0].feed_status, 'draft-unverified');
});

check('local UKHSA report has no partner draft warning', () => {
  const localRaw = rawDB();
  localRaw.hcid = [{country:'COD', area:'', hcid:'ebola', category:'a', category_text:'(a) Community transmission', last_reported:'2026', show:'yes', notes:'', source:'UKHSA test', checked:'2026-12-24'}];
  const localDB = FRT.buildDB(localRaw);
  const localAnalysis = FRT.analyse(localDB, trip, '2026-12-24');
  const text = FRT.renderText(localDB, trip, localAnalysis, {now:'2026-12-24 00:00', part:'pathogens', detailed:true});
  assert(text.includes('UKHSA COD'));
  assert(text.includes('WARNING: EDUCATIONAL TOOL ONLY'));
  assert(!text.includes('DRAFT / UNVERIFIED PARTNER DATA'));
});

check('Expert area provenance is not relabelled as UKHSA', () => {
  const expertRaw = rawDB();
  expertRaw.areas = [{id:'test_area', name:'Synthetic test area', tags:'', countries:'COD', note:''}];
  expertRaw.hcid = [{country:'COD', area:'test_area', hcid:'ebola', category:'a', category_text:'(a) Community transmission', last_reported:'2026', show:'yes', notes:'', source:'Expert (synthetic test)', checked:'2026-12-24'}];
  const expertDB = FRT.buildDB(expertRaw);
  const expertAnalysis = FRT.analyse(expertDB, trip, '2026-12-24');
  const text = FRT.renderText(expertDB, trip, expertAnalysis, {now:'2026-12-24 00:00', part:'pathogens', detailed:true});
  const flat = text.replace(/\s+/g, ' ');
  assert(flat.includes('Expert (synthetic test)'));
  assert(!flat.includes('HCIDs REPORTED BY UKHSA'));
  const result = FRT.query(expertDB, {country:'COD', arrive:'2026-12-01', depart:'2026-12-05', onset:'2026-12-10', today:'2026-12-24'});
  assert.strictEqual(result.hcid[0].ukhsa_category, '');
  assert.strictEqual(result.hcid[0].areas[0].source, 'Expert (synthetic test)');
  assert.deepStrictEqual(result.hcid[0].source_labels, ['Expert (synthetic test)']);
});

check('website contains privacy, review and feed warnings', () => {
  const html = read('index.html');
  for (const needle of ['id="feed-warning"', 'id="currency-warning"', 'OpenStreetMap Nominatim', 'its own localStorage', 'Clinical review status:', 're-review pending', 'Telangana', '13,759', 'six editable CSV files', 'country selectors were not removed']) {
    assert(html.includes(needle), 'index.html missing: ' + needle);
  }
  assert.strictEqual((html.match(/<small(?:\s|>)/g) || []).length, (html.match(/<\/small>/g) || []).length, 'Unbalanced small tags');
  const config = read('config.js');
  assert(config.includes("outbreakFeedStatus: 'draft-unverified'"));
  assert(config.includes("issuesUrl: 'https://github.com/g4d3/frt/issues/new'"));
  assert(read('app.js').includes('db.feed && db.feed.ok'), 'Draft warning must require a successfully loaded feed');
});

check('documentation has no obsolete layout or absolute privacy claims', () => {
  const docs = ['README.md', 'API.md', 'frt-exposure-tool-README.md'].map(read).join('\n');
  for (const stale of ['css/style.css', 'js/app.js', 'data/countries.csv', 'CARTO light', 'No patient data leaves the browser', 'Nothing is sent back to this site', 'five CSV files']) {
    assert(!docs.includes(stale), 'Stale documentation phrase: ' + stale);
  }
  assert(read('README.md').includes('Esri Street Map with English labels'));
  assert(read('README.md').includes('countries-iso3.geojson'));
  assert(read('API.md').includes('new Function'));
  assert(read('API.md').includes('46,915'));
  assert(read('API.md').includes('review_status'));
});

check('review checklist covers every Expert row', () => {
  const text = read('REVIEW-CHECKLIST.md');
  const section1 = text.split('## 1.')[1].split('## 2.')[0];
  const section2 = text.split('## 2.')[1].split('## 3.')[0];
  assert.strictEqual((section1.match(/^- \[[ /xX]\]/gm) || []).length, 21);
  assert.strictEqual((section2.match(/^- \[[ /xX]\]/gm) || []).length, 40);
  assert(text.includes('141 unticked checklist items, 15 partial and 0 completed'));
  assert(text.includes('HCID re-review pending'));
  assert(text.includes('Telangana'));
  assert(text.includes('13,759'));
});

check('helpers are under scripts and version is current', () => {
  for (const name of ['build-boundaries.js', 'test-regressions.js', 'verification.json', 'features-match.csv']) {
    assert(!fs.existsSync(path.join(ROOT, name)), 'Unexpected root helper: ' + name);
    assert(fs.existsSync(path.join(ROOT, 'scripts', name)), 'Missing script helper: ' + name);
  }
  assert.strictEqual(read('version.txt').trim(), '2026-12-24');
  for (const name of ['GOVERNANCE.md', 'SECURITY.md', 'THIRD_PARTY_NOTICES.md', 'CITATION.cff']) {
    assert(fs.existsSync(path.join(ROOT, name)), 'Missing governance file: ' + name);
  }
});

const out = {passed:checks.length, failed:0, syntheticFeedTest:true, checks};
fs.writeFileSync(path.join(ROOT, 'scripts', 'governance-results.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify(out, null, 2));
