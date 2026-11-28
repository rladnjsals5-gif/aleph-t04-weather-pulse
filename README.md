# WEATHER PULSE — T04 외부 데이터 모니터링 대시보드

![프로젝트](https://img.shields.io/badge/SKT_ALEPH-T04-3bd9bb) ![환경](https://img.shields.io/badge/정적_웹앱-HTML%2FCSS%2FJS-informational)

서울특별시(37.5665,126.978)의 **Open-Meteo 비상업 무료 날씨 API**를 HTTPS로 호출하여, 실제 응답 성공·지연·오류·재시도 상태 및 KST 날짜별 첫 정상값을 표시하는 프런트엔드 대시보드입니다.

> 출처: [Open-Meteo 공식 문서](https://open-meteo.com/en/docs) / [무료 API 비상업 라이선스와 호출 한도](https://open-meteo.com/en/terms). 이 데이터는 관측소 계측 실측이 아닌 **기상 모델의 현재 날씨 추정치**입니다. Open-Meteo.com, CC BY 4.0 표기를 제공합니다.

## 실행

- 정적 프로젝트입니다. `index.html`, `styles.css`, `core.js`, `app.js`를 같은 디렉터리에 놓습니다.
- Chrome에서 `index.html`을 직접 열 수 있지만, 브라우저 보안 정책상 외부 `fetch`가 제한되는 경우 `python -m http.server 8000` 실행 후 `http://localhost:8000`으로 접속하세요.
- Cloudflare Pages: GitHub 저장소를 연결하고 **Framework preset: None, Build command: 공백, Output directory: .** 로 설정합니다. GitHub Pages 등 다른 정적 호스팅도 가능합니다.
- API 키, 서버 구성, npm 설치, 빌드, OAuth, 인증 정보 모두 필요하지 않습니다.

## 과제 5개 카드별 검증

| 카드 | 구현 | 사용자 실제 확인 또는 증빙 |
|---|---|---|
| 1. 매일 추적할 값 선정 | 실시간 기온/체감온도/습도/풍속/강수, 출처/단위/기준시간/조회시간/날짜, 자동 15분 간격 | 실제 외부 응답 한 번 성공 후 FRESH 화면·수치 및 조회시간 캡처 |
| 2. 비밀키 노출 없는 API | 키 불필요한 무료 공개 API, credentials:omit, HTTPS, 출처 표기 | Chrome 개발자 도구 Network/코드/저장소에서 인증키가 없는지 확인 캡처 |
| 3. 실패 유형 5가지 | timeout, 401/403, 429, offline, schema drift 및 recovery; STALE 마지막 값 보호 | '장애 5종 + 복구 자동 검사'에서 PASS 6건과 CSV 저장. 모의 fixture라는 사실 명시 |
| 4. 하루 1건의 일별 기록 | 같은 KST 날짜 첫 성공만 daily 기록, 실제 조회는 samples에 모두 보존 | '가상시계 날짜 테스트' PASS 3건/CSV + *실제* 같은 날짜 수차례 조회 후 1일 기록 화면 |
| 5. 실제 날짜 2일 기록 | KST 서로 다른 두 날짜의 첫 성공 record를 보존하고 기온·습도·풍속 변화 표시 | **실제 서로 다른 날짜에 사이트 방문** 후 2일 기록 캡처 및 실제 기록 CSV. 가상시계 테스트로 대체 불가 |

## 초간단 사용자 테스트

1. 처음 접속 → 실제 기온 숫자, `FRESH` 상태, 출처, 마지막 성공 시각 확인.
2. 같은 날 10초 이상 간격을 두고 `지금 조회` 버튼으로 두 번째 조회 → `실제 조회값 변화`에서 2건 확인, `KST 날짜별 최초 기록`은 1건 유지.
3. `5가지 오류 유형 + 복구` 버튼 → 6 PASS, CSV 다운로드. 테스트값이 실제 수집 기록에 추가되지 않은 것을 확인.
4. `KST 일별 중복 방지` 버튼 → 3 PASS, CSV 다운로드. 테스트 결과는 실제 날짜 기록에 추가되지 않음.
5. **KST 날짜가 다음 날로 바뀐 이후** 같은 사이트·브라우저에 재접속 → 실제 API 성공 조회 후 일별 기록이 2일 이상, 날짜 비교 표시. `실제 수집 기록 CSV 저장`.
6. F12 → Network: `forecast` 요청에 키·토큰 없음 확인. 테스트 관련 PNG/CSV는 제출 직전 별도 증빙 PDF에 붙이세요.

## 보안·정확성

- 사용자 브라우저에서 외부 API로 직접 요청. API 키 또는 비밀정보 사용 안 함.
- 정상 응답은 **실제 API** 수치만 반영. 오류가 나면 마지막 성공값을 `STALE`로 명시하고 그대로 유지.
- 성공 로그는 `samples`에 순차 누적, 일별 기록 `daily`에는 **하루 최초 성공 1개**만 생성.
- KST 날짜는 UTC에 9시간을 수작업으로 더하지 않고 `Intl.DateTimeFormat(..., timeZone:'Asia/Seoul')`로 계산.
- 기상 데이터 외 사용자 개인정보를 입력·보관하지 않음. 저장은 사용자 브라우저의 LocalStorage, 동기화 불가.
- **이 앱을 닫았을 때 백그라운드에서 데이터를 가져오지는 않습니다.** 열려 있는 탭에서 15분 주기 갱신하고, 다시 방문하면 즉시 최신 데이터를 시도합니다. 실사용 날짜 2건을 얻으려면 각 날짜에 실제 사이트에서 1회 이상 조회해야 합니다.
- 실사용 기록은 최대 최근 조회 400건, 오류 이벤트 최근 200건, KST 일별 기록 최대 400일을 브라우저에 보관(일별 기록을 날짜마다 1건 저장). 장기 보존하려면 JSON 또는 CSV를 내려받아 백업하세요.
- Open-Meteo 모델 데이터에는 정확도 보증이 없으며 무료 공개 API에는 호출 한도와 비상업 이용 조건이 있습니다. `429` 상태일 때 과도한 요청을 피합니다.

## 오류 재현 고정 자산

`fixtures/`에 D1-A·D1-B·D2-A·오류 다섯 가지·RECOVER-D2, 총 9개 JSON을 포함합니다. 파일별 SHA-256은 `asset-manifest.json`에 저장됩니다. 이는 **과제 스크린샷을 참고해 독자적으로 만든 fixture**이며 학습 플랫폼이 별도로 배포하는 공식 ZIP과 동일하다고 주장하지 않습니다. 공식 자산이 제공되면 원본으로 다시 검증해야 합니다.

## 개발자 검사

```sh
node tests/run-tests.mjs
python tests/browser_smoke.py
```

- Node 테스트: 도메인 로직/비밀키/모의 데이터/기간 구분 검사 30건.
- 브라우저 테스트: 실제 Open-Meteo가 아닌 **라우팅된 모의 HTTP 응답**을 사용해 정상→동일 날짜 재조회→403 STALE→정상 복구/테스트랩 UI를 검증. Chrome 접근 제한이 있는 샌드박스에서 `set_content`를 사용하는 이유가 코드에 기록돼 있습니다.
- **위 자동 검사를 실제 API의 가용성, 실제 서로 다른 날짜 기록 증빙과 혼동하지 마세요.**

## 소스 구성

```
index.html / styles.css / core.js / app.js
fixtures/ (9 fixed scenario JSON)
tests/ (Node, Playwright)
public-contract.json / asset-manifest.json / criterion-registry.json
SUBMISSION_EVIDENCE_PLAN.md
```
