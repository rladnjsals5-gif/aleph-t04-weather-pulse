# T05 — AI A 중단 시점 검사 증빙

**성격:** 실행한 Node.js 고정 검사 10건의 결과 기록. 추정이나 모의 성능 비교가 아님.

- 검사 명령: `node --test t05/fixed_checks.test.cjs`
- Node 버전: `v22.16.0`
- 검사 대상: 현재 코드와 동일한 기존 로직의 로컬 소스 스냅샷
- 고정 검사: 10건 (FX01~FX10), 검사 ID/검사 의도 A/B 변경 금지
- 공개 GitHub 고정 검사의 blob SHA: `f4bc3a3511ef8656fb88b6b8b6ea93b8c607af16`
- **한계:** 로컬 실행에 사용된 검사는 같은 FX01~FX10 항목의 이전 로컬 사본이며, GitHub 고정 파일과 바이트가 동일한지 확인되지 않았습니다. B는 GitHub 브랜치에 있는 고정 파일로 다시 검증해야 합니다.
- Node 검사 내부 소요 시간은 실제 AI 작업 시간/요청 수와 다릅니다.

| 검사 | A 시작 전 | A 일부 작업 후 | 메모 |
|---|---|---|---|
| FX01 공개 API 비밀키 없음 | PASS | PASS | 기존 기능 보존 |
| FX02 출처·원본 시각 확인 | PASS | PASS | 기존 기능 보존 |
| FX03 누락 필드 거부 | PASS | PASS | 기존 기능 보존 |
| FX04 동일 날짜 최초기록 유지 | PASS | PASS | 기존 기능 보존 |
| FX05 KST 다음날 기록 생성 | PASS | PASS | 기존 기능 보존 |
| FX06 오류 시 STALE 보존 | PASS | PASS | 기존 기능 보존 |
| FX07 가이드 UI 영역 3개 ID | FAIL | **PASS** | A가 `index.html`에 새 UI 틀 추가 |
| FX08 모델·출처·기준시각 함수 | FAIL | FAIL | `quality-guide.mjs` 미구현 |
| FX09 FRESH 의미 | FAIL | FAIL | `quality-guide.mjs` 미구현 |
| FX10 STALE 마지막값 의미 | FAIL | FAIL | `quality-guide.mjs` 미구현 |

- A 시작 전: **6/10 PASS, 4 FAIL**, 테스트 런타임 약 143ms
- A 일부 작업 후: **7/10 PASS, 3 FAIL**, 테스트 런타임 약 87ms
- 기존 FX01~FX06 회귀: **0개**
- A 단계 검사 개선: **1개**
- 실제 AI A 사용 시간·요청 수: **플랫폼에서 측정해 입력할 것. 아직 미기입.**
- A가 구현한 코드 커밋: `b417676131f6cca9a019ebf91faf9fe332441c18`
- 새 가이드 상태: 시각적 HTML 틀만 구현됨. FRESH/STALE 데이터 연동은 **아직 하지 않음**.

> 검사 파일은 A/B 진행 중 수정하지 않습니다. B에서는 사용자가 동일 고정 GitHub 파일을 확인하고 `node --test t05/fixed_checks.test.cjs`를 다시 실행해야 합니다.
