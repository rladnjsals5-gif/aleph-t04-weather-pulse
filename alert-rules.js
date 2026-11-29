/* WEATHER PULSE — optional client-side weather alert rules.
 * No remote requests, no notification permission requests, no changes to T04 history.
 */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.WeatherAlertRules=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const DEFAULTS=Object.freeze({
    cold:Object.freeze({enabled:true,threshold:0}),
    wind:Object.freeze({enabled:true,threshold:10}),
    rain:Object.freeze({enabled:true,threshold:1})
  });
  const BOUNDS=Object.freeze({
    cold:Object.freeze({min:-50,max:45}),
    wind:Object.freeze({min:0,max:100}),
    rain:Object.freeze({min:0,max:200})
  });
  function normalizeSettings(raw){
    const input=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
    const result={};
    for(const id of Object.keys(DEFAULTS)){
      const item=input[id]&&typeof input[id]==='object'?input[id]:{};
      const n=Number(item.threshold);
      const {min,max}=BOUNDS[id];
      result[id]={
        enabled:typeof item.enabled==='boolean'?item.enabled:DEFAULTS[id].enabled,
        threshold:item.threshold!==''&&item.threshold!==null&&item.threshold!==undefined&&Number.isFinite(n)&&n>=min&&n<=max?n:DEFAULTS[id].threshold
      };
    }
    return result;
  }
  function evaluate(values,settings){
    if(!values||typeof values!=='object')return [];
    const s=normalizeSettings(settings),result=[];
    if(s.cold.enabled&&typeof values.temperature==='number'&&Number.isFinite(values.temperature)&&values.temperature<=s.cold.threshold){
      result.push({id:'cold',title:'추위 주의',description:`현재 기온 ${values.temperature.toFixed(1)}°C · 설정한 ${s.cold.threshold}°C 이하입니다. 따뜻하게 입고 외출하세요.`,threshold:s.cold.threshold});
    }
    if(s.wind.enabled&&typeof values.wind==='number'&&Number.isFinite(values.wind)&&values.wind>=s.wind.threshold){
      result.push({id:'wind',title:'강풍 주의',description:`현재 풍속 ${values.wind.toFixed(1)}m/s · 설정한 ${s.wind.threshold}m/s 이상입니다. 외출 시 바람에 주의하세요.`,threshold:s.wind.threshold});
    }
    if(s.rain.enabled&&typeof values.precipitation==='number'&&Number.isFinite(values.precipitation)&&values.precipitation>=s.rain.threshold){
      result.push({id:'rain',title:'비 주의',description:`강수량 ${values.precipitation.toFixed(1)}mm · 설정한 ${s.rain.threshold}mm 이상입니다. 우산을 챙기세요.`,threshold:s.rain.threshold});
    }
    return result;
  }
  function noticeKey(alert){return `${alert.id}:${alert.threshold}`;}
  function pendingNotifications(alerts,day,record){
    const seen=record&&record.day===day&&Array.isArray(record.keys)?new Set(record.keys):new Set();
    return alerts.filter(a=>!seen.has(noticeKey(a)));
  }
  return {DEFAULTS,BOUNDS,normalizeSettings,evaluate,noticeKey,pendingNotifications};
});