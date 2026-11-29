'use strict';
/* WEATHER PULSE optional alerts — offline regression tests, no live API, no notifications. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const A=require('../alert-rules.js');
const C=require('../core.js');
const root=path.resolve(__dirname,'..');
const values={temperature:-3.2,wind:12.4,precipitation:2.1};

test('01 default rule settings are clear and enabled',()=>{
 assert.deepEqual(A.normalizeSettings(null),{cold:{enabled:true,threshold:0},wind:{enabled:true,threshold:10},rain:{enabled:true,threshold:1}});
});
test('02 custom settings normalize and persist arbitrary valid thresholds',()=>{
 const s=A.normalizeSettings({cold:{enabled:false,threshold:-5},wind:{enabled:true,threshold:14},rain:{enabled:true,threshold:3}});
 assert.equal(s.cold.enabled,false);assert.equal(s.wind.threshold,14);assert.equal(s.rain.threshold,3);
});
test('03 invalid and out-of-range thresholds revert to safe defaults',()=>{
 const s=A.normalizeSettings({cold:{threshold:'nonsense'},wind:{threshold:-3},rain:{threshold:400}});
 assert.equal(s.cold.threshold,0);assert.equal(s.wind.threshold,10);assert.equal(s.rain.threshold,1);
});
test('04 exactly zero degrees is valid',()=>assert.equal(A.normalizeSettings({cold:{threshold:0}}).cold.threshold,0));
test('05 all three conditions match the expected actual numeric values',()=>{
 const alerts=A.evaluate(values,null);
 assert.deepEqual(alerts.map(a=>a.id),['cold','wind','rain']);
 assert.match(alerts[0].description,/°C/);
});
test('06 a temperature exactly equal to the threshold triggers alert',()=>{
 assert.deepEqual(A.evaluate({temperature:0},null).map(x=>x.id),['cold']);
});
test('07 setting a lower cutoff changes cold result',()=>{
 const s=A.normalizeSettings({cold:{enabled:true,threshold:-5},wind:{enabled:false},rain:{enabled:false}});
 assert.deepEqual(A.evaluate(values,s),[]);
});
test('08 disabled rules never trigger',()=>{
 const s=A.normalizeSettings({cold:{enabled:false},wind:{enabled:false},rain:{enabled:false}});
 assert.deepEqual(A.evaluate(values,s),[]);
});
test('09 missing or non-finite values do not create fake alerts',()=>{
 assert.deepEqual(A.evaluate(null,null),[]);
 assert.deepEqual(A.evaluate({temperature:NaN,wind:Infinity,precipitation:null},null),[]);
});
test('10 desktop alert dedup excludes same-day and same-threshold notifications',()=>{
 const alerts=A.evaluate(values,null);
 const record={day:'2026-11-29',keys:['cold:0','wind:10']};
 assert.deepEqual(A.pendingNotifications(alerts,'2026-11-29',record).map(a=>a.id),['rain']);
});
test('11 desktop alert dedup resets on next day',()=>{
 const alerts=A.evaluate(values,null);
 assert.equal(A.pendingNotifications(alerts,'2026-11-30',{day:'2026-11-29',keys:['cold:0','wind:10','rain:1']}).length,3);
});
test('12 changed threshold can alert again after a fresh successful fetch',()=>{
 const alerts=A.evaluate(values,{cold:{enabled:true,threshold:-1},wind:{enabled:false},rain:{enabled:false}});
 assert.equal(A.pendingNotifications(alerts,'2026-11-29',{day:'2026-11-29',keys:['cold:0']}).length,1);
});
test('13 original T04 daily KST and stale-on-failure logic remains valid',()=>{
 const v=C.validateWeather(C.fixtureScenario('normal').data);
 let st=C.saveSuccess(C.emptyState(),v,'2026-11-28T05:00:00Z');
 st=C.saveSuccess(st,{...v,temperature:10},'2026-11-28T09:00:00Z');
 assert.equal(st.daily.length,1);assert.equal(st.samples.length,2);
 st=C.saveFailure(st,new C.FeedError('TIMEOUT'),'2026-11-28T09:10:00Z');
 assert.equal(C.freshness(st,Date.parse(st.lastAttempt)),'stale');
 assert.equal(st.lastSuccess.values.temperature,10);
});
test('14 alert UI is present and scripts load in dependency order',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 for(const id of ['weatherAlerts','weatherAlertStatus','weatherAlertMessages','weatherAlertForm','enableBrowserAlerts'])assert.match(html,new RegExp('id="'+id+'"'));
 const a=html.indexOf('src="core.js"'),b=html.indexOf('src="alert-rules.js"'),c=html.indexOf('src="app.js"');
 assert.ok(a>0&&a<b&&b<c);
});
test('15 browser permissions are opt-in and real-fetch-only',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.match(app,/addEventListener\('click',enableDesktopNotifications\)/);
 assert.match(app,/state=C\.saveSuccess\(state,values,new Date\(\)\.toISOString\(\)\);persist\(\);sendDesktopAlertsAfterSuccess\(\)/);
 assert.match(app,/C\.freshness\(state,Date\.now\(\)\)!=='fresh'/);
 assert.match(app,/ALERT_SETTINGS_KEY/);
});
