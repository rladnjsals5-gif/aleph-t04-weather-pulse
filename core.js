/* WEATHER PULSE T04 — domain logic, no networking, no secrets. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.T04Core = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const ZONE = 'Asia/Seoul';
  const STORAGE_KEY = 'aleph-t04-weather-pulse-v1';
  const SOURCE = 'Open-Meteo Weather Forecast API';
  const GEO = Object.freeze({name: '서울특별시', latitude: 37.5665, longitude: 126.9780});
  const VARIABLES = Object.freeze(['temperature_2m', 'relative_humidity_2m', 'apparent_temperature', 'wind_speed_10m', 'precipitation', 'weather_code']);
  const REQUIRED_NUM = Object.freeze(['temperature_2m', 'relative_humidity_2m', 'apparent_temperature', 'wind_speed_10m', 'precipitation', 'wind_speed_10m']);
  const friendly = {
    UNAUTHORIZED: '인증·접근 거부(401/403)로 데이터 조회가 실패했습니다. 공개 API 설정과 출처를 확인하세요.',
    RATE_LIMIT: '호출 제한(429)에 도달했습니다. 요청 간격을 늘리고 다음 자동 갱신을 기다리세요.',
    TIMEOUT: '응답이 지연되어 요청을 종료했습니다. 마지막 정상값을 보존하고 다시 시도합니다.',
    OFFLINE: '인터넷 연결을 확인할 수 없습니다. 마지막 정상 데이터를 표시합니다.',
    SCHEMA: '외부 데이터 형식이 예상과 달라 새 값을 반영하지 않았습니다.',
    HTTP: '외부 서비스 오류로 새 데이터를 불러오지 못했습니다.',
    NETWORK: '네트워크 요청이 실패했습니다. 연결 상태를 확인하세요.',
    STORAGE: '브라우저 저장소에 기록하지 못했습니다. 저장 용량 또는 브라우저 설정을 확인하세요.'
  };
  class FeedError extends Error {constructor(code, message, status) {super(message || friendly[code] || '외부 데이터 오류'); this.name = 'FeedError'; this.code=code; this.httpStatus=status ?? null;}}
  function kstDate(input) { const d = new Date(input); if (!Number.isFinite(+d)) throw new Error('날짜가 올바르지 않습니다.'); return new Intl.DateTimeFormat('en-CA',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).format(d); }
  function kstTime(input){const d=new Date(input);return new Intl.DateTimeFormat('ko-KR',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(d)+' KST';}
  function buildUrl(){const p = new URLSearchParams({latitude:String(GEO.latitude),longitude:String(GEO.longitude),current:VARIABLES.join(','),timezone:ZONE,wind_speed_unit:'ms',hourly:'temperature_2m,weather_code,is_day',forecast_hours:'8',forecast_days:'2'});return 'https://api.open-meteo.com/v1/forecast?'+p;}
  function number(n,min,max,name){if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)throw new FeedError('SCHEMA',`유효하지 않은 ${name} 데이터입니다.`);return n;}
  function validateWeather(data){
    if(!data||typeof data!=='object'||Array.isArray(data)||data.timezone!==ZONE||!data.current||typeof data.current!=='object') throw new FeedError('SCHEMA');
    const c=data.current;
    if(typeof c.time!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(c.time)||!Number.isFinite(Date.parse(c.time+'+09:00')))throw new FeedError('SCHEMA','현재 관측 기준 시간이 누락되었습니다.');
    const values={temperature:number(c.temperature_2m,-100,65,'기온'),feelsLike:number(c.apparent_temperature,-120,75,'체감온도'),humidity:number(c.relative_humidity_2m,0,100,'습도'),wind:number(c.wind_speed_10m,0,200,'풍속'),precipitation:number(c.precipitation,0,2000,'강수량'),weatherCode:number(c.weather_code,0,99,'날씨코드')};
    return {...values,providerTime:c.time,providerZone:ZONE,source:SOURCE,location:GEO.name};
  }
  function emptyState(){return {version:1,samples:[],daily:[],events:[],lastSuccess:null,lastAttempt:null,lastError:null,consecutiveErrors:0};}
  function clone(v){return JSON.parse(JSON.stringify(v));}
  function sanitizeState(st){if(!st||st.version!==1||!Array.isArray(st.daily)||!Array.isArray(st.samples)||!Array.isArray(st.events))throw new Error('저장 구조가 올바르지 않습니다.');return {...emptyState(),...st,daily:st.daily.slice(-400),samples:st.samples.slice(-400),events:st.events.slice(-200)};}
  function saveSuccess(state,values,nowIso){
    const s=sanitizeState(state),date=kstDate(nowIso);
    const sample={id:`${nowIso}-${s.samples.length}`,at:nowIso,kstDate:date,values:clone(values)};
    s.lastAttempt=nowIso;s.lastSuccess=clone(sample);s.lastError=null;s.consecutiveErrors=0;
    s.samples.push(sample);s.samples=s.samples.slice(-400);
    // First successful sample per KST calendar day is immutable. Repeat fetches only add samples.
    if(!s.daily.some(x=>x.kstDate===date))s.daily.push({kstDate:date,firstSuccessAt:nowIso,values:clone(values),source:SOURCE});
    s.daily.sort((a,b)=>a.kstDate.localeCompare(b.kstDate));
    s.events.push({at:nowIso,event:'SUCCESS',code:'OK',note:'실제 데이터 조회 성공'});s.events=s.events.slice(-200);
    return s;
  }
  function saveFailure(state,error,nowIso){
    const s=sanitizeState(state),code=error?.code||'NETWORK';
    s.lastAttempt=nowIso;s.lastError={at:nowIso,code,message:friendly[code]||friendly.NETWORK,status:error?.httpStatus??null};
    s.consecutiveErrors+=1;s.events.push({at:nowIso,event:'ERROR',code,note:s.lastError.message});s.events=s.events.slice(-200);return s;
  }
  function nextRetryMs(n){return Math.min(15*60000,Math.pow(2,Math.max(0,Math.min(n-1,4)))*60000);}
  function freshness(state,nowMs){if(!state?.lastSuccess)return 'empty';if(state.lastError||nowMs-Date.parse(state.lastSuccess.at)>15*60000)return 'stale';return 'fresh';}
  function metricsDelta(left,right){if(!left||!right)return null;return {temperature:+(right.values.temperature-left.values.temperature).toFixed(1),humidity:Math.round(right.values.humidity-left.values.humidity),wind:+(right.values.wind-left.values.wind).toFixed(1)};}
  function compareDays(state){const a=(state?.daily||[]).slice().sort((x,y)=>x.kstDate.localeCompare(y.kstDate));if(a.length<2)return null;const earlier=a[a.length-2],later=a[a.length-1];return {earlier,later,delta:metricsDelta(earlier,later)};}
  function fixtureScenario(name){
    const base={timezone:ZONE,current:{time:'2026-11-28T14:15',temperature_2m:7.6,apparent_temperature:5.5,relative_humidity_2m:68,wind_speed_10m:2.7,precipitation:0,weather_code:3}};
    if(name==='normal')return {type:'success',data:base};
    if(name==='timeout')return {type:'failure',code:'TIMEOUT'};
    if(name==='unauthorized')return {type:'failure',code:'UNAUTHORIZED',status:403};
    if(name==='rate')return {type:'failure',code:'RATE_LIMIT',status:429};
    if(name==='offline')return {type:'failure',code:'OFFLINE'};
    if(name==='schema')return {type:'success',data:{timezone:ZONE,current:{temperature_2m:7.6,unexpected:'changed'}}};
    if(name==='recover')return {type:'success',data:{...base,current:{...base.current,temperature_2m:8.2,time:'2026-11-29T14:15'}}};
    throw new Error('알 수 없는 테스트 시나리오');
  }
  function simulateFailures(){
    let s=saveSuccess(emptyState(),validateWeather(fixtureScenario('normal').data),'2026-11-28T04:15:00.000Z');
    const first=clone(s.lastSuccess);
    const report=[];
    for(const [i,label] of ['timeout','unauthorized','rate','offline','schema'].entries()){
      const x=fixtureScenario(label);let err;
      try {if(x.type==='failure')throw new FeedError(x.code,null,x.status);validateWeather(x.data);}catch(e){err=e;}
      s=saveFailure(s,err,`2026-11-28T04:${16+i}:00.000Z`);
      const ok=Boolean(err&&s.lastSuccess.at===first.at&&freshness(s,Date.parse(s.lastAttempt))==='stale'&&s.daily.length===1);
      report.push({case:label,pass:ok,details:`오류 ${err?.code||'NONE'} / 마지막 성공 데이터 유지 / STALE 표시 / 일일 기록 증가 없음`});
    }
    const recovered=validateWeather(fixtureScenario('recover').data);
    s=saveSuccess(s,recovered,'2026-11-29T04:15:00.000Z');
    report.push({case:'recover',pass:s.lastError===null&&s.consecutiveErrors===0&&s.daily.length===2&&freshness(s,Date.parse(s.lastSuccess.at))==='fresh',details:'정상 데이터로 복구, 오류 초기화, 다음 KST 날짜 로그 1건 추가'});
    return {report,state:s};
  }
  function mockClockDemo(){const base=validateWeather(fixtureScenario('normal').data);let s=emptyState();const i1='2026-11-28T05:00:00.000Z',i2='2026-11-28T09:00:00.000Z',i3='2026-11-29T05:00:00.000Z';s=saveSuccess(s,base,i1);s=saveSuccess(s,{...base,temperature:8.5},i2);const afterTwo={daily:s.daily.length,samples:s.samples.length};s=saveSuccess(s,{...base,temperature:6.5},i3);return {afterTwo,final:{daily:s.daily.length,samples:s.samples.length},dates:s.daily.map(x=>x.kstDate),pass:afterTwo.daily===1&&afterTwo.samples===2&&s.daily.length===2&&s.samples.length===3,model:s};}
  return {ZONE,STORAGE_KEY,GEO,SOURCE,friendly,FeedError,kstDate,kstTime,buildUrl,validateWeather,emptyState,clone,sanitizeState,saveSuccess,saveFailure,freshness,nextRetryMs,metricsDelta,compareDays,fixtureScenario,simulateFailures,mockClockDemo};
});
