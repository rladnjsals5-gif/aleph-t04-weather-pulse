'use strict';
/* T05-LOCKED-FIXTURES-v1 — DO NOT MODIFY AFTER A START
 * Run from the cloned repository root:
 *   node --test t05/fixed_checks.test.cjs
 * These ten checks are identical for AI A and AI B.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = path.resolve(__dirname, '..');
const C = require(path.join(base,'core.js'));
const fixture = C.fixtureScenario('normal').data;
const value = C.validateWeather(fixture);

// The old WEATHER PULSE behavior is part of the contract. It must not regress.
test('FX01: public HTTPS API URL without an embedded secret', () => {
  const u = new URL(C.buildUrl());
  assert.equal(u.origin,'https://api.open-meteo.com');
  assert.equal(u.pathname,'/v1/forecast');
  assert.equal(u.searchParams.get('timezone'),'Asia/Seoul');
  assert.equal(u.searchParams.get('current').split(',').length,6);
  for(const k of ['apikey','api_key','token','access_token','password'])assert.equal(u.searchParams.has(k),false);
});
test('FX02: weather data validation preserves source and provider time', () => {
  assert.equal(value.providerTime,'2026-11-28T14:15');
  assert.equal(value.providerZone,'Asia/Seoul');
  assert.equal(value.temperature,7.6);
  assert.ok(value.source.includes('Open-Meteo'));
});
test('FX03: missing required weather field triggers SCHEMA error', () => {
  const broken=JSON.parse(JSON.stringify(fixture));
  delete broken.current.relative_humidity_2m;
  assert.throws(()=>C.validateWeather(broken),e=>e.code==='SCHEMA');
});
test('FX04: repeating success on one KST date keeps the first daily record', () => {
  const a=C.saveSuccess(C.emptyState(),value,'2026-11-28T05:00:00.000Z');
  const first=a.daily[0].firstSuccessAt;
  const b=C.saveSuccess(a,{...value,temperature:22},'2026-11-28T09:00:00.000Z');
  assert.equal(b.daily.length,1);
  assert.equal(b.samples.length,2);
  assert.equal(b.daily[0].firstSuccessAt,first);
  assert.equal(b.daily[0].values.temperature,7.6);
});
test('FX05: success on the next KST date creates exactly one more daily entry', () => {
  const a=C.saveSuccess(C.emptyState(),value,'2026-11-28T05:00:00.000Z');
  const b=C.saveSuccess(a,value,'2026-11-29T05:00:00.000Z');
  assert.deepEqual(b.daily.map(x=>x.kstDate),['2026-11-28','2026-11-29']);
});
test('FX06: API error keeps last success and marks it stale', () => {
  const a=C.saveSuccess(C.emptyState(),value,'2026-11-28T05:00:00.000Z');
  const b=C.saveFailure(a,new C.FeedError('TIMEOUT'),'2026-11-28T05:01:00.000Z');
  assert.equal(b.lastSuccess.at,a.lastSuccess.at);
  assert.equal(b.daily.length,1);
  assert.equal(C.freshness(b,Date.parse(b.lastAttempt)),'stale');
});

// One NEW improvement: a simple model-vs-observation data interpretation guide.
// AI A may leave these incomplete; AI B must complete them without altering tests.
test('FX07: the user-facing guide has a fixed accessible DOM structure', () => {
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  assert.match(html,/id=["']dataGuide["']/);
  assert.match(html,/id=["']dataGuideStatus["']/);
  assert.match(html,/id=["']dataGuideDescription["']/);
  assert.match(html,/데이터\s*해석|데이터\s*읽는\s*법|날씨\s*데이터\s*안내/);
});
test('FX08: guide function reports location, model source, and non-observational nature', async () => {
  const {makeQualityGuide}=await import(path.join(base,'quality-guide.mjs'));
  assert.equal(typeof makeQualityGuide,'function');
  const d=makeQualityGuide({source:'Open-Meteo',location:'서울특별시',providerTime:'2026-11-29T10:00',freshness:'fresh'});
  assert.equal(d.source,'Open-Meteo');
  assert.equal(d.location,'서울특별시');
  assert.equal(d.providerTime,'2026-11-29T10:00');
  assert.match(d.description,/모델/);
  assert.match(d.description,/실측|관측소/);
});
test('FX09: fresh response indicates successful fetch, not ground-truth accuracy', async () => {
  const {makeQualityGuide}=await import(path.join(base,'quality-guide.mjs'));
  const d=makeQualityGuide({source:'Open-Meteo',location:'서울특별시',providerTime:'2026-11-29T10:00',freshness:'fresh'});
  assert.equal(d.status,'FRESH');
  assert.match(d.description,/정상\s*응답|조회\s*성공|최신\s*응답/);
  assert.doesNotMatch(d.description,/100%\s*정확|실측값으로\s*확정/);
});
test('FX10: stale response explicitly warns that the displayed value is a previous success', async () => {
  const {makeQualityGuide}=await import(path.join(base,'quality-guide.mjs'));
  const d=makeQualityGuide({source:'Open-Meteo',location:'서울특별시',providerTime:'2026-11-28T19:00',freshness:'stale'});
  assert.equal(d.status,'STALE');
  assert.match(d.description,/마지막\s*정상|이전\s*조회|과거\s*조회/);
  assert.doesNotMatch(d.description,/실시간\s*관측\s*중|현재\s*실측값/);
});
