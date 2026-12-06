"""Browser smoke using an injected originless DOM and a routed Open-Meteo mock.
Real API reachability and actual 2-day KST collection are NOT covered by this test.
Running with regular localhost navigation was blocked by the evaluation container's Chrome policy.
"""
from __future__ import annotations
import json,pathlib
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent
DATA=json.loads((ROOT/'fixtures'/'D1-A.json').read_text(encoding='utf-8'))['payload']
HTML=(ROOT/'index.html').read_text(encoding='utf-8').replace('<script defer src="core.js"></script>','').replace('<script defer src="app.js"></script>','')
CSS=(ROOT/'styles.css').read_text(encoding='utf-8')
CORE=(ROOT/'core.js').read_text(encoding='utf-8')
APP=(ROOT/'app.js').read_text(encoding='utf-8')
KEY='aleph-t04-weather-pulse-v1'
results={};pageerrors=[]
def makepage(ctx,prior=None,http=200):
    page=ctx.new_page()
    page.on('pageerror',lambda e:pageerrors.append(str(e)))
    response=json.dumps(DATA)
    page.route('**/v1/forecast?**',lambda r:r.fulfill(status=http,content_type='application/json',headers={'access-control-allow-origin':'*'},body=response if http==200 else '{}'))
    page.set_content(HTML,wait_until='load')
    seed={KEY:prior} if prior is not None else {}
    page.evaluate('''(initial)=>{
        const store=new Map(Object.entries(initial));window.__mockStorage=store;
        Object.defineProperty(window,'localStorage',{value:{getItem:(key)=>store.has(key)?store.get(key):null,setItem:(key,val)=>store.set(key,String(val)),removeItem:(key)=>store.delete(key)},configurable:true});
    }''',seed)
    page.add_style_tag(content=CSS)
    page.add_script_tag(content=CORE)
    page.add_script_tag(content=APP)
    badge='이전 값 표시 중' if http!=200 and prior is not None else '최신 조회'
    page.wait_for_function('(badge)=>document.querySelector("#statusBadge")?.textContent.includes(badge)',arg=badge,timeout=12000)
    return page
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu'])
    context=browser.new_context(viewport={'width':1440,'height':900},locale='ko-KR',timezone_id='Asia/Seoul',device_scale_factor=1)
    page=makepage(context)
    results['mocked_weather_response_on_dashboard']=page.locator('#metricTemperature').inner_text()=='7.6'
    results['first_kst_daily_record']=page.locator('#dayCount').inner_text()=='1일'
    page.screenshot(path=str(ROOT/'evidence'/'MOCK_dashboard_success_preview.png'),full_page=True)
    saved=page.evaluate('window.__mockStorage.get("'+KEY+'")')
    page.close()
    page=makepage(context,saved)
    results['same_day_two_fetches']=page.locator('#sampleCount').inner_text()=='2회 성공'
    results['same_day_one_daily_record']=page.locator('#dayCount').inner_text()=='1일'
    saved=page.evaluate('window.__mockStorage.get("'+KEY+'")')
    page.close()
    page=makepage(context,saved,http=403)
    results['403_stale_state']=page.locator('#statusBadge').inner_text().startswith('이전 값 표시 중')
    results['403_last_value_retained']=page.locator('#metricTemperature').inner_text()=='7.6'
    results['403_event_persisted']='UNAUTHORIZED' in page.locator('#eventLog').inner_text()
    page.screenshot(path=str(ROOT/'evidence'/'MOCK_dashboard_stale_403.png'),full_page=True)
    saved=page.evaluate('window.__mockStorage.get("'+KEY+'")')
    page.close()
    page=makepage(context,saved)
    results['recovery_to_fresh']=page.locator('#statusBadge').inner_text().startswith('최신 조회')
    results['recovery_didnt_add_fake_date']=page.locator('#dayCount').inner_text()=='1일'
    page.locator('#runFailureTests').click()
    results['failure_lab_6_pass']='6/6건 통과' in page.locator('#failureSummary').inner_text()
    page.locator('#runClockTests').click()
    results['clock_lab_3_pass']='3/3건 통과' in page.locator('#clockSummary').inner_text()
    page.screenshot(path=str(ROOT/'evidence'/'MOCK_dashboard_test_lab.png'),full_page=True)
    page.close()
    mobile_context=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=1)
    mobile=makepage(mobile_context)
    results['mobile_no_horizontal_overflow']=mobile.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+2')
    mobile.screenshot(path=str(ROOT/'evidence'/'MOCK_dashboard_mobile.png'),full_page=True)
    mobile.close()
    browser.close()
results['page_js_errors']=pageerrors
results['all_checks_pass']=not pageerrors and all(v is True for k,v in results.items() if k not in ('page_js_errors','all_checks_pass'))
(ROOT/'evidence'/'T04_browser_smoke_results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps(results,ensure_ascii=False,indent=2))
if not results['all_checks_pass']:raise SystemExit(1)
