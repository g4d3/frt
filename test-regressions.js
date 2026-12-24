const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = require('path').resolve(__dirname, '..') + '/';
const src = fs.readFileSync(path + 'app.js', 'utf8');
const geo = JSON.parse(fs.readFileSync(path + 'countries-iso3.geojson', 'utf8'));
function between(start, end) { const a=src.indexOf(start), b=src.indexOf(end,a); if(a<0||b<0) throw new Error(start); return src.slice(a,b); }
const code = [
  between('  const OVERSEAS =', '\n\n  let db'),
  between('  function bbox(g)', '  function inRing'),
  between('  function inRing', '  function inPoly'),
  between('  function inPoly', '  function polysOf'),
  between('  function polysOf', '  function areasAt'),
  between('  function detect(lat, lng)', '\n\n  // ---------- stops ----------')
].join('\n');
const context = { db: { byIso: Object.fromEntries(['GUF','MTQ','GLP','REU','MYT'].map(x=>[x,{iso3:x}])) }, features: [], geo };
vm.createContext(context);
vm.runInContext(code + `\nfeatures = geo.features.map(f => ({ ...f, country: { iso3: f.properties.iso3, name: f.properties.name }, bbox: bbox(f.geometry) }));`, context);
function detect(lat,lng) { return vm.runInContext(`detect(${lat},${lng})`,context); }
function normal(lat,lng) {
  return vm.runInContext(`(() => { for (const f of features) { const b=f.bbox; if (${lng} < b[0] || ${lng} > b[2] || ${lat} < b[1] || ${lat} > b[3]) continue; if (polysOf(f.geometry).some(p => inPoly(${lng},${lat},p))) return f.country.iso3; } return ''; })()`,context);
}
const tests = [
 ['Reported Crimea coastal point',45.431,35.830,'UKR'], ['Crimea inland',45.381,35.830,'UKR'],
 ['Within coastal tolerance',45.441,35.830,'UKR'], ['Beyond coastal tolerance',45.451,35.830,''],
 ['Well beyond coastal tolerance',45.481,35.830,''], ['Kyiv',50.4501,30.5234,'UKR'], ['Moscow',55.7558,37.6173,'RUS'],
 ['Siachen remains unassigned',35.42,77.12,''], ['Tuvalu remains a known gap',-8.521,179.197,''],
 ['Null Island open sea',0,0,''], ['South Pacific open sea',-30,-120,''],
 ['Manhattan coastal fallback',40.758,-73.9855,'USA'], ['Miami coastal fallback',25.7617,-80.1918,'USA'],
 ['Mamoudzou',-12.7806,45.2278,'MYT'], ['Marigot',18.0731,-63.0822,'FRA'], ['Pointe-a-Pitre',16.24,-61.531,'GLP'],
 ['Jersey',49.214,-2.131,'GBR'], ['Guernsey',49.455,-2.585,'GBR'], ['Isle of Man',54.237,-4.549,'GBR'],
 ['South Georgia',-54.43,-36.58,'GBR'], ['St-Barthelemy',17.896,-62.852,'FRA'], ['Wallis',-13.282,-176.176,'FRA'],
 ['Norfolk Island',-29.041,167.955,'AUS'], ['Cook Islands',-21.236,-159.775,'NZL'], ['Niue',-19.054,-169.925,'NZL'],
 ['N Mariana',15.21,145.75,'USA'], ['Faeroe',62.01,-6.79,'DNK'], ['Aland',60.18,19.9,'FIN'], ['Vatican',41.902,12.453,'ITA'],
 ['French Guiana',4,-53,'GUF'], ['Martinique',14.641,-61.024,'MTQ'], ['Guadeloupe',16.25,-61.55,'GLP'],
 ['Reunion',-21.115,55.536,'REU'], ['Mayotte',-12.827,45.166,'MYT'], ['Kosovo',42.6,21,'XKX'],
 ['Somaliland',9.5,44,'SOM'], ['N Cyprus',35.2,33,'CYP'], ['Suva',-18.141,178.431,'FJI'],
 ['Chukotka',66,-169,'RUS'], ['Alaska',64,-150,'USA']
];
const results=[];
for (const [label,lat,lng,want] of tests) {
  const got=detect(lat,lng);
  results.push({label,lat,lng,want,got,pass:got===want});
  assert.strictEqual(got,want,label+': expected '+want+', got '+got);
}
assert.strictEqual(normal(45.431,35.830),'','Reported point should exercise the coastal fallback');
assert.strictEqual(normal(45.381,35.830),'UKR','Inland Crimea should be a normal polygon hit');
// Synthetic unit control only: query just across 180 degrees from a test polygon. Never added to map data.
const realFeatures = context.features;
let antimeridianGot = '';
try {
  context.features = [{ country: { iso3: 'TST', name: 'Synthetic test' }, bbox: [179.5, 0, 180, 1],
    geometry: { type: 'Polygon', coordinates: [[[179.5, 0], [180, 0], [180, 1], [179.5, 1], [179.5, 0]]] } }];
  antimeridianGot = detect(0.5, -179.99);
} finally { context.features = realFeatures; }
assert.strictEqual(antimeridianGot,'TST','Synthetic antimeridian prefilter control');
results.push({ label: 'Synthetic antimeridian prefilter control', lat: 0.5, lng: -179.99, want: 'TST', got: antimeridianGot, pass: true, synthetic: true });
const start=performance.now();
for(let i=0;i<20;i++) { detect(45.431,35.830); detect(0,0); }
const elapsedMs=performance.now()-start;
const out={passed:results.length,failed:0,reportedPointNormal:normal(45.431,35.830),reportedPointDetect:detect(45.431,35.830),inlandCrimeaNormal:normal(45.381,35.830),averageMsPerDetection:elapsedMs/40,results};
fs.writeFileSync(path + 'scripts/regression-results.json',JSON.stringify(out,null,2));
console.log(JSON.stringify({...out,results:undefined},null,2));
