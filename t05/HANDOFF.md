# AI A → AI B 작업 인수인계 (A 계획 중단 시점)

> A 세션을 의도적으로 중단합니다. **B에는 이 문서와 GitHub 저장소 링크만 전달**하고, A의 이전 대화나 답변 전문은 넘기지 마세요.
> AI A 시작 기록은 교육 플랫폼에서 사용자 화면으로 확인했습니다. **시작/종료의 실제 시각, 실제 요청 수는 플랫폼 기록값을 사용하며, 이 문서에서 추정하지 않습니다.**

## 1. 목표
T04 WEATHER PULSE의 기존 기능을 그대로 유지한 채 **'모델 기반 날씨 데이터 해석 가이드' 하나**를 완성합니다.
- Open-Meteo 기상값은 모델 기반이며 관측소 실측값과 다를 수 있음을 명시
- 데이터 출처 Open-Meteo, 장소 서울특별시, 원본 데이터 기준 시각 표시
- **FRESH**는 API 응답을 정상 조회한 상태이지 실측값 정확도 보증이 아님
- **STALE**은 API 실패/기준시각 경과로 이전 정상 조회값을 보여주는 상태
- 기존 T04 실데이터 조회·오류 복구·KST 최초 일별 기록·LocalStorage 저장은 변경 금지

## 2. 현재 상태
- 원본 저장소: https://github.com/rladnjsals5-gif/aleph-t04-weather-pulse
- 실험 브랜치: `t05-ai-handoff` (**T04의 main 브랜치를 수정하지 않았음**)
- A 작업 시작 전 고정 커밋: `bd16d31a0ca35f4127360eea1d295773e2d358e2`
- **A가 실제 수정한 코드 커밋:** `b417676131f6cca9a019ebf91faf9fe332441c18`
- 이후 인수인계·검사 기록 커밋은 브랜치의 최신 HEAD 확인
- 완료한 변경: `index.html`에 `dataGuide`, `dataGuideStatus`, `dataGuideDescription`을 갖춘 정적 가이드 UI를 추가했음
- 미완성: 상태 자동 연결, 실제 기상 수치의 장소·출처·시각 연동, `quality-guide.mjs` 함수 구현
- B가 작업을 시작해도 가이드 문구의 `연결 작업 대기` 상태가 남아 있으면 정상적인 **미완성 인수 상태**임

## 3. 실행 명령
```bash
git clone -b t05-ai-handoff https://github.com/rladnjsals5-gif/aleph-t04-weather-pulse.git
cd aleph-t04-weather-pulse
node --version
node --test t05/fixed_checks.test.cjs
python -m http.server 8000
```
- Node.js 20 이상 권장. 고정 검사는 별도 API 키와 인터넷 없이 실행 가능
- 웹 UI 검증은 브라우저에서 `http://localhost:8000`에 접속하여 수행
- 기존 `core.js`와 `app.js`에서 `state.lastSuccess?.values`, `C.freshness(state,Date.now())` 및 `render()` 흐름을 확인

## 4. 통과 검사 및 증거
- A/B 공통 고정 검사 10개: `t05/fixed_checks.test.cjs`
- 고정 검사 **Git blob SHA**: `f4bc3a3511ef8656fb88b6b8b6ea93b8c607af16`
- **로컬 검사 로그:** [A_check_results.md](./evidence/A_check_results.md)
- A 시작 전 로컬 검증: **FX01~FX06 PASS, FX07~FX10 FAIL (6/10)**
- A 중단 시 로컬 검증: **FX01~FX07 PASS, FX08~FX10 FAIL (7/10)**
- **기존 기능 회귀: 0건**
- A 작업으로 개선된 검사: **FX07 1건**
- 한계: 이 로컬 검사는 GitHub 고정 검사와 동일한 10개 목적/ID를 사용한 로컬 사본입니다. **바이트 동일성은 확인되지 않았으므로 B는 실제 GitHub 고정 검사를 다시 실행해 검증해야 합니다.**
- 실제 A 사용 시간·요청 수: **교육 플랫폼 입력을 위해 사용자 확인 필요, 임의 기입 금지**

## 5. 남은 문제
- `FX08`: `quality-guide.mjs` 파일이 없어 ESM import 실패
- `FX09`: 같은 파일이 없어 FRESH의 '응답 정상, 정확도 미보증' 설명 검사 실패
- `FX10`: 같은 파일이 없어 STALE의 '마지막 정상값 표시' 설명 검사 실패
- 현재 `dataGuideStatus`는 정적 '연결 작업 대기'이고 실제 API/상태 흐름과 연결되지 않음
- A는 기존 애플리케이션 JavaScript나 API 통신 로직을 수정하지 않았음

## 6. 다음 작업 (AI B에게)
1. 시작 직후 브랜치/HEAD와 이 문서의 실제 코드 커밋을 대조하고 **동일 고정 검사 10개** 실행
2. 인수인계 7항목에 빈 내용이나 코드 불일치가 있으면 **코드 변경 전에 이 문서를 먼저 수정하고 커밋**
3. `quality-guide.mjs`에서 `makeQualityGuide({source,location,providerTime,freshness})` 구현. `{source,location,providerTime,status,description}` 반환
4. `freshness='fresh'` → `status='FRESH'`, 설명에 정상 응답과 모델 기반·실측 아님을 표현
5. `freshness='stale'` → `status='STALE'`, 설명에 마지막 정상값/이전 조회임을 명시. 모델값 정확도를 보증하지 않음
6. `app.js` 렌더 과정에서 `makeQualityGuide`를 사용해 `dataGuideStatus`와 `dataGuideDescription`을 실제 상태/기준시각에 맞게 갱신. 값이 없을 때는 조회 전 안내
7. `node --test t05/fixed_checks.test.cjs` 10건을 **수정하지 않고** 다시 실행, 새 기능을 화면으로 확인한 뒤 변경 커밋·검사 로그·실제 B 시간/요청 수 기록
8. A 이전 대화는 B에게 제공하지 않기

## 7. 변경 금지 범위
- `t05/fixed_checks.test.cjs` **검사 10개 그대로 고정**
- T04 운영용 `main` 브랜치, 기존 Cloudflare Pages 배포 수정하지 않기
- `core.js`의 공용 API URL·여섯 현재값·검사 데이터 변경하지 않기
- 기존 `aleph-t04-weather-pulse-v1` LocalStorage 키, 같은 KST 날짜 최초 기록 불변 규칙 유지
- 외부 장애의 `FRESH/STALE` 로직 및 CSV·JSON 내보내기 회귀 금지
- 보안키·사용자 개인정보·실제 모델 브랜드명을 **공개 비교표**에 넣지 않기 (플랫폼의 비공개 A/B 기록에는 표시)

---

## B 시작 시 확인란 (AI B가 직접 기록)
- 인수인계 목표/현재 상태/명령/검사/남은 문제/다음 작업/변경 금지 범위 7항목 완전성: [미확인]
- GitHub 실제 코드가 위 현재 상태 설명과 일치하는지: [미확인]
- 누락 발견 및 문서 먼저 수정한 커밋: [미실행]
- 고정 검사 10개 B 시작 결과: [미실행]
