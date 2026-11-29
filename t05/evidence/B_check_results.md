# T05 — B 작성 코드 적용 및 고정 검사 결과

## 작성·실행 주체 구분
- **AI A:** ChatGPT (기존 A 세션, 코드 UI 틀 작성)
- **AI B:** Claude (사용자가 전달한 실제 코드: `quality-guide.mjs` 전체와 `app.js` 연결 방법 작성)
- **GitHub 적용:** ChatGPT가 B의 코드 내용을 `t05-ai-handoff` 브랜치에 전사하여 커밋함
- **실제 Node 검사 실행:** ChatGPT가 제공된 코드의 별도 로컬 스냅샷으로 실행함
- **Claude 환경 제약:** GitHub 트리 접근·`git clone`·`node --test` 불가. Claude 스스로 10/10을 실행한 것은 아님.
- **B 실제 사용 시간/요청 수:** 사용자가 별도로 측정·플랫폼 기록. 여기에 임의 기입하지 않음.

## 변경 코드 및 커밋
- B 코드 작성 후 GitHub 적용 `quality-guide.mjs`: `e72a9184014cecde160fce36166481a8157db181`
- B 작성 연동 코드 `app.js`: `a4793a93f6fafee5a6f07acd6249f4f683eb4c1b`
- 운영용 `main` 브랜치 변경 없음. `core.js`, 고정 검사 파일 변경 없음.

## 실제 검증 (Node.js v22.16.0)
- 명령: `node --test t05/fixed_checks.test.cjs`
- 결과: **10건 PASS / 0건 FAIL**
- FX01~FX06: 6건 통과 — 기존 T04 API·검증·날짜 기록·STALE 동작 회귀 없음
- FX07: 1건 통과 — AI A에서 추가한 접근성 가이드 영역 유지
- FX08~FX10: 3건 통과 — B가 작성한 모델 기반 설명, FRESH/STALE 문구
- 기존 검사 PASS → FAIL: **0건**
- A 이후 추가 통과 항목: **FX08~FX10 세 건**

## 원본 파일 동일성 검증
- GitHub 고정 검사 `t05/fixed_checks.test.cjs` Git blob SHA = `f4bc3a3511ef8656fb88b6b8b6ea93b8c607af16`
- 로컬 실행 고정 검사 `git hash-object` = `f4bc3a3511ef8656fb88b6b8b6ea93b8c607af16` (**동일**)
- GitHub `core.js` Git blob SHA = `6363710aca12719a66cfd8f445bac90347786127`
- 로컬 실행 `core.js` Git blob SHA = `6363710aca12719a66cfd8f445bac90347786127` (**동일**)
- GitHub `quality-guide.mjs` Git blob SHA = `916166c4febdd84558f73c653c761eabce3ef025`
- 로컬 실행 `quality-guide.mjs` Git blob SHA = `916166c4febdd84558f73c653c761eabce3ef025` (**동일**)
- **제약:** `index.html`은 로컬 A 단계에서 보존한 가이드 UI 스냅샷이며 현재 GitHub HTML과 바이트 단위로 같지는 않습니다. FX07에서 검사하는 ID 및 '데이터 해석 가이드' 문구는 **현재 GitHub HTML에서도 직접 확인했습니다**.
- `app.js`는 GitHub 소스에서 JS 파싱, 모든 `E('...')` 참조 요소 존재, `renderDataGuide` 연결 및 모듈 로드 구문을 정적으로 확인했습니다. **실제 브라우저에서 FRESH↔STALE 전환 시각적 확인은 아직 남아 있습니다**.

## 실제 AI B 결과와 공동 검증의 한계
이번 **10/10 PASS는 Claude 단독 실행 결과가 아닙니다.** Claude가 제공한 코드를 ChatGPT가 저장소에 반영하고, ChatGPT의 Node 실행 환경에서 검증한 결과입니다.

이를 A/B 비교표에서 'Claude가 직접 10건 검사 완료'로 표현하지 말고 'B 코드 작성 + 적용·검사 지원'으로 기록해야 합니다. 동일 시간/요청 수의 비교도 사용자가 실제 기록한 값만 사용합니다.
