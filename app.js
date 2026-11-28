/* WEATHER PULSE — browser controller. Real readings and test fixtures are kept separate. */
(function () {
'use strict';
const C=window.T04Core;
if(!C){document.body.textContent='필수 스크립트 core.js를 찾지 못했습니다.';return;}
const E=id=>document.getElementById(id);
const REFRESH=15*60*1000,TIMEOUT=9000,MIN_MANUAL_GAP=10000;
const empty='—';
let state=C.emptyState(),busy=false,nextAt=0,lastManualAt=0,realFailureReport=null,clockReport=null;
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
const fmt=(n,d=1)=>typeof n==='number'&&Number.isFinite(n)?n.toFixed(d):'--';
const dateLabel=iso=>iso?C.kstTime(iso):empty;
const displayVal=(id,v,d=1)=>E(id).textContent=v===null||v===undefined?'--':fmt(v,d);
const safeText=(parent,tag,text,cls)=>{const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;parent.append(node);return node;};
function setDescription(text,kind='good'){const p=E('statusDescription');p.textContent=text;p.dataset.kind=kind;}
function load(){
 try{const raw=localStorage.getItem(C.STORAGE_KEY);if(!raw)return;state=C.sanitizeState(JSON.parse(raw));}
 catch(e){
  try{const raw=localStorage.getItem(C.STORAGE_KEY);if(raw)localStorage.setItem(C.STORAGE_KEY+'-corrupt-backup-'+Date.now(),raw);}catch(_e){}
  state=C.emptyState();setDescription('기존 기록 형식 오류가 감지되었습니다. 원본 저장값을 별도 백업했으며 화면을 중단하지 않았습니다.','warn');
 }
}
function persist(){try{localStorage.setItem(C.STORAGE_KEY,JSON.stringify(state));return true;}catch(e){setDescription(C.friendly.STORAGE,'warn');return false;}}
function currentState(){
 if(busy)return {title:'실제 데이터를 조회하는 중',status:'조회 중',symbol:'↻',kind:'waiting',desc:'Open-Meteo의 공개 날씨 데이터를 불러오고 있습니다.'};
 if(!state.lastSuccess&&state.lastError)return {title:'외부 데이터 요청 실패',status:'오류',symbol:'!',kind:'error',desc:state.lastError.message};
 if(!state.lastSuccess)return {title:'연결을 준비하고 있습니다',status:'대기',symbol:'◷',kind:'waiting',desc:'첫 실제 API 요청을 기다리는 중입니다.'};
 const freshness=C.freshness(state,Date.now());
 if(freshness==='stale')return {title:'마지막 정상 데이터 유지 중',status:'STALE · 오래된 값',symbol:'!',kind:'stale',desc:state.lastError?state.lastError.message:'새로운 조회가 아직 완료되지 않았습니다. 화면에는 마지막 성공값이 표시됩니다.'};
 return {title:'외부 데이터 정상 연결',status:'FRESH · 최신 조회',symbol:'✓',kind:'fresh',desc:'최근 외부 API 조회가 성공했습니다. 마지막 정상 데이터 기준으로 표시합니다.'};
}
function renderStatus(){
 const o=currentState();E('statusTitle').textContent=o.title;E('statusBadge').textContent=o.status;E('statusBadge').className='state-badge '+o.kind;E('statusIcon').textContent=o.symbol;E('statusIcon').className='state-icon '+o.kind;
 setDescription(o.desc,o.kind);
 E('providerTime').textContent=state.lastSuccess?.values?.providerTime?state.lastSuccess.values.providerTime+' KST':empty;
 E('attemptTime').textContent=dateLabel(state.lastAttempt);
 E('successTime').textContent=dateLabel(state.lastSuccess?.at);
 E('currentKstDate').textContent=C.kstDate(Date.now());
 E('refreshButton').disabled=busy;
 const sec=Math.max(0,Math.ceil((nextAt-Date.now())/1000));
 E('refreshCountdown').textContent=busy?'진행 중 · 응답 대기':sec?'다음 자동 조회: '+Math.floor(sec/60)+'분 '+String(sec%60).padStart(2,'0')+'초 후':'자동 조회 대기 중';
}
function renderMetrics(){const data=state.lastSuccess?.values;
 displayVal('metricTemperature',data?.temperature);displayVal('metricFeels',data?.feelsLike);displayVal('metricHumidity',data?.humidity,0);displayVal('metricWind',data?.wind);displayVal('metricRain',data?.precipitation);
 E('metricTemperatureNote').textContent=!data?'첫 조회 전':C.freshness(state,Date.now())==='stale'?'마지막 성공값 · STALE':'최근 조회 정상 · '+data.providerTime.slice(11);
}
function clear(parent){parent.replaceChildren();}
function makeSvg(tag,attrs){const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,value] of Object.entries(attrs||{}))node.setAttribute(key,String(value));return node;}
function renderChart(){
 const parent=E('lineChart');clear(parent);
 const readings=state.samples.slice(-16);
 if(!readings.length){safeText(parent,'div','실제 데이터가 아직 없습니다. ↻ 지금 조회를 눌러주세요.','placeholder');return;}
 const vals=readings.map(x=>x.values.temperature),min=Math.min(...vals)-1,max=Math.max(...vals)+1;
 const width=720,height=194,left=53,right=24,top=18,bottom=31;
 const x=i=>readings.length===1?width/2:left+i*(width-left-right)/(readings.length-1),y=n=>top+(max-n)*(height-top-bottom)/(max-min||1);
 const svg=makeSvg('svg',{viewBox:`0 0 ${width} ${height}`,role:'img','aria-label':'실제 조회 기온 차트'});
 for(let i=0;i<4;i++){const yy=top+i*(height-top-bottom)/3;svg.append(makeSvg('line',{x1:left,x2:width-right,y1:yy,y2:yy,stroke:'#41566a','stroke-width':'.8','stroke-dasharray':'3 6'}));const label=makeSvg('text',{x:9,y:yy+4,fill:'#8ba5ba','font-size':12});label.textContent=(max-i*(max-min)/3).toFixed(1)+'°';svg.append(label);}
 let d=readings.map((v,i)=>(i===0?'M':'L')+x(i)+' '+y(vals[i])).join(' ');
 const gradient=makeSvg('defs');gradient.innerHTML='<linearGradient id="tempGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5de4c9" stop-opacity=".30"/><stop offset="100%" stop-color="#5de4c9" stop-opacity="0"/></linearGradient>';svg.append(gradient);
 svg.append(makeSvg('path',{d:d+` L ${x(readings.length-1)} ${height-bottom} L ${x(0)} ${height-bottom} Z`,fill:'url(#tempGradient)'}));
 svg.append(makeSvg('path',{d,fill:'none',stroke:'#71ead0','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'}));
 readings.forEach((v,i)=>{svg.append(makeSvg('circle',{cx:x(i),cy:y(vals[i]),r:readings.length===1?6:4,fill:'#9af9de',stroke:'#113c35','stroke-width':2}));});
 const note=makeSvg('text',{x:left,y:height-10,fill:'#8ca4b9','font-size':12});note.textContent='첫 '+C.kstTime(readings[0].at).slice(0,-4);svg.append(note);
 const note2=makeSvg('text',{x:width-right,y:height-10,fill:'#8ca4b9','font-size':12,'text-anchor':'end'});note2.textContent='최근 '+C.kstTime(readings[readings.length-1].at).slice(0,-4);svg.append(note2);
 parent.append(svg);
}
function renderSamples(){
 E('sampleCount').textContent=state.samples.length+'회 성공';const body=E('recentSamples');clear(body);
 if(!state.samples.length){const tr=document.createElement('tr');const td=safeText(tr,'td','아직 실제 성공 기록이 없습니다.','empty-table');td.colSpan=5;body.append(tr);}else state.samples.slice(-6).reverse().forEach(s=>{const tr=document.createElement('tr');[C.kstTime(s.at),fmt(s.values.temperature)+' °C',fmt(s.values.humidity,0)+' %',fmt(s.values.wind)+' m/s','성공'].forEach(v=>safeText(tr,'td',v));body.append(tr);});
 const samples=state.samples;let pair=null;
 for(let i=samples.length-1;i>0;i--){if(samples[i].kstDate===samples[i-1].kstDate){pair=[samples[i-1],samples[i]];break;}}
 const notice=E('sameDayNotice');
 if(pair){const diff=C.metricsDelta(pair[0],pair[1]);notice.textContent=`같은 KST 날짜 ${pair[1].kstDate} 실제 조회 2회 확인 · 기온 ${diff.temperature>0?'+':''}${diff.temperature.toFixed(1)} °C / 습도 ${diff.humidity>0?'+':''}${diff.humidity}% / 풍속 ${diff.wind>0?'+':''}${diff.wind.toFixed(1)} m/s`;notice.classList.add('success');}
 else{notice.textContent='같은 KST 날짜에 실제 API를 두 번 성공 조회하면 이곳에 두 기록의 변화가 표시됩니다. 모의 데이터는 계산하지 않습니다.';notice.classList.remove('success');}
 renderChart();
}
function renderDays(){E('dayCount').textContent=state.daily.length+'일';const body=E('dailyRecords');clear(body);
 if(!state.daily.length){const tr=document.createElement('tr');const td=safeText(tr,'td','첫 정상 데이터 조회 후 KST 일별 기록이 생성됩니다.','empty-table');td.colSpan=4;body.append(tr);}else state.daily.slice(-6).reverse().forEach(d=>{const tr=document.createElement('tr');[d.kstDate,C.kstTime(d.firstSuccessAt).slice(0,-4),fmt(d.values.temperature)+' °C','Open-Meteo'].forEach(v=>safeText(tr,'td',v));body.append(tr);});
 const cmp=C.compareDays(state),parent=E('dayCompare');clear(parent);
 if(!cmp){safeText(parent,'div',`실제 KST 날짜 ${state.daily.length}/2일 확보 · 다음 날짜에 다시 방문하여 실제 API를 조회하면 두 날짜를 비교합니다. 가상시계 테스트는 아래에서 별도로 진행합니다.`,'placeholder');return;}
 const wrap=document.createElement('div');wrap.className='day-comparison';
 const a=document.createElement('div');safeText(a,'span',cmp.earlier.kstDate);safeText(a,'strong',fmt(cmp.earlier.values.temperature)+'°C');safeText(a,'span','첫 정상 조회');
 const b=document.createElement('div');safeText(b,'span',cmp.later.kstDate);safeText(b,'strong',fmt(cmp.later.values.temperature)+'°C');safeText(b,'span','첫 정상 조회');
 const arrow=safeText(wrap,'div','→','arrow');wrap.prepend(a);wrap.append(b);
 const detail=document.createElement('div');detail.className='day-change';detail.textContent=`전일 대비 기온 ${cmp.delta.temperature>0?'+':''}${fmt(cmp.delta.temperature)} °C · 습도 ${cmp.delta.humidity>0?'+':''}${cmp.delta.humidity}%p · 풍속 ${cmp.delta.wind>0?'+':''}${fmt(cmp.delta.wind)} m/s`;wrap.append(detail);parent.append(wrap);
}
function renderEvents(){E('errorCount').textContent='오류 '+state.events.filter(x=>x.event==='ERROR').length+'회';const box=E('eventLog');clear(box);if(!state.events.length){safeText(box,'div','기록된 성공 또는 실패 이벤트가 없습니다.','placeholder');return;}
 state.events.slice(-10).reverse().forEach(event=>{const r=document.createElement('div');r.className='event '+(event.event==='ERROR'?'error':'success');safeText(r,'span',C.kstTime(event.at),'event-time');safeText(r,'strong',event.event==='ERROR'?'오류 · '+event.code:'조회 성공','event-type');safeText(r,'span',event.note,'event-desc');box.append(r);});}
function render(){renderStatus();renderMetrics();renderSamples();renderDays();renderEvents();}
function weatherError(err,aborted){if(err instanceof C.FeedError)return err;if(aborted||err?.name==='AbortError')return new C.FeedError('TIMEOUT');if(navigator.onLine===false)return new C.FeedError('OFFLINE');return new C.FeedError('NETWORK');}
async function requestLive({manual=false}={}){
 const now=Date.now();if(busy)return;
 if(manual&&now-lastManualAt<MIN_MANUAL_GAP){setDescription('빠른 반복 요청 방지: 마지막 수동 조회 후 10초 동안은 다시 요청할 수 없습니다.');return;}
 if(manual)lastManualAt=now;
 busy=true;renderStatus();const controller=new AbortController();let didTimeout=false;
 const timer=setTimeout(()=>{didTimeout=true;controller.abort();},TIMEOUT);
 try{
  if(navigator.onLine===false)throw new C.FeedError('OFFLINE');
  const result=await fetch(C.buildUrl(),{cache:'no-store',credentials:'omit',mode:'cors',signal:controller.signal,referrerPolicy:'no-referrer'});
  if(result.status===401||result.status===403)throw new C.FeedError('UNAUTHORIZED',null,result.status);
  if(result.status===429)throw new C.FeedError('RATE_LIMIT',null,result.status);
  if(!result.ok)throw new C.FeedError('HTTP',null,result.status);
  const body=await result.json();const values=C.validateWeather(body);
  state=C.saveSuccess(state,values,new Date().toISOString());persist();nextAt=Date.now()+REFRESH;
 }catch(error){const e=weatherError(error,didTimeout);state=C.saveFailure(state,e,new Date().toISOString());persist();nextAt=Date.now()+C.nextRetryMs(state.consecutiveErrors);}
 finally{clearTimeout(timer);busy=false;render();}
}
function download(blob,name){const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1200);}
function exportCsv(name,header,rows){const csv='\ufeff'+[header,...rows].map(row=>row.map(value=>'"'+String(value??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');download(new Blob([csv],{type:'text/csv;charset=utf-8'}),name);}
function exportHistory(){const rows=state.samples.map(x=>['실제 성공 조회',x.at,x.kstDate,fmt(x.values.temperature),fmt(x.values.humidity,0),fmt(x.values.wind),x.values.source]).concat(state.daily.map(x=>['KST 일별 최초 기록',x.firstSuccessAt,x.kstDate,fmt(x.values.temperature),fmt(x.values.humidity,0),fmt(x.values.wind),x.source]));exportCsv('T04_real_weather_KST_history.csv',['종류','실제 조회 시각 ISO','KST 날짜','기온 °C','습도 %','풍속 m/s','출처'],rows);}
function exportJson(){const safe={exportedAt:new Date().toISOString(),timezone:C.ZONE,source:C.SOURCE,location:C.GEO.name,sourceUrl:'https://open-meteo.com/en/docs',isRealData:true,state};download(new Blob([JSON.stringify(safe,null,2)],{type:'application/json'}),'T04_real_weather_log.json');}
function renderTestRows(box,rows){box.replaceChildren();for(const row of rows){const n=document.createElement('div');n.className='test-row '+(row.pass?'':'fail');safeText(n,'strong',(row.pass?'✓ ':'✕ ')+row.case+' · '+(row.pass?'PASS':'FAIL'));safeText(n,'span',row.details);box.append(n);}}
function failureTest(){realFailureReport=C.simulateFailures();renderTestRows(E('failureResults'),realFailureReport.report);const pass=realFailureReport.report.filter(x=>x.pass).length;E('failureSummary').textContent=`모의 장애 시나리오: ${pass}/${realFailureReport.report.length} PASS · 실제 API 호출 및 실사용 로그 변경 없음`;E('downloadFailureCsv').disabled=false;}
function saveFailureReport(){if(!realFailureReport)return;exportCsv('T04_failure_fixtures_5types_recovery.csv',['시나리오','결과','검사 설명'],realFailureReport.report.map(x=>[x.case,x.pass?'PASS':'FAIL',x.details]));}
function clockTest(){clockReport=C.mockClockDemo();const rows=[{case:'같은 KST 날짜 2회',pass:clockReport.afterTwo.daily===1&&clockReport.afterTwo.samples===2,details:`실제 기록과 분리된 모의 시각: 조회 2회 / 일별 ${clockReport.afterTwo.daily}건`},{case:'다음 KST 날짜 1회',pass:clockReport.final.daily===2&&clockReport.final.samples===3,details:`모의 시각: 총 조회 3회 / 서로 다른 일별 ${clockReport.final.daily}건`},{case:'원본 데이터 보호',pass:clockReport.pass,details:'실제 사용자의 LocalStorage는 테스트에서 변경하지 않음'}];clockReport.rows=rows;renderTestRows(E('clockResults'),rows);E('clockSummary').textContent=`가상시계: ${rows.filter(x=>x.pass).length}/${rows.length} PASS · 실제 2일 기록을 대신하지 않음`;E('downloadClockCsv').disabled=false;}
function saveClockReport(){if(!clockReport)return;exportCsv('T04_mock_clock_KST_day_boundary.csv',['검사 항목','결과','검사 설명'],clockReport.rows.map(x=>[x.case,x.pass?'PASS':'FAIL',x.details]));}
function init(){E('apiPreview').textContent=C.buildUrl();load();render();
 E('refreshButton').addEventListener('click',()=>requestLive({manual:true}));
 E('downloadHistory').addEventListener('click',exportHistory);E('downloadJson').addEventListener('click',exportJson);
 E('runFailureTests').addEventListener('click',failureTest);E('downloadFailureCsv').addEventListener('click',saveFailureReport);
 E('runClockTests').addEventListener('click',clockTest);E('downloadClockCsv').addEventListener('click',saveClockReport);
 window.addEventListener('storage',evt=>{if(evt.key===C.STORAGE_KEY){load();render();}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()>=nextAt&&!busy)requestLive();});
 window.addEventListener('online',()=>{if(!busy&&Date.now()>=nextAt)requestLive();});
 setInterval(()=>{renderStatus();renderMetrics();if(!busy&&document.visibilityState==='visible'&&Date.now()>=nextAt)requestLive();},1000);
 nextAt=Date.now()+REFRESH;requestLive();
}
init();
})();
