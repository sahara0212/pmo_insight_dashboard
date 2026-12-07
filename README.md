<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/6bac4edf-bcee-42fb-a74a-a577f86aa310

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`


## 고객 PMO 사업 관리

고객 PMO 사업 기록은 `client-pmo-v1`으로 저장합니다. (이전의 「내 제품·사업」 포트폴리오 관리 기능은 제거했습니다.)

고객 영역은 실제 고객·시연 샘플·현장 참고자료를 구분합니다. 프로젝트 생성, 기본 정보, 일정·담당·기한·이슈 상태, 산출물 검수 상태를 수정한 뒤 **현황 저장**으로 계정 전용 기록을 남깁니다. 시연 수치는 고객 실적으로 합산하지 않으며 과거 일정의 날짜 경과를 오늘의 지연으로 판정하지 않습니다.

고객별 현장 사진 분석의 업로드 및 결과에는 영역·프로젝트 ID를 붙입니다. 사진 원본과 문서 내용은 공개 저장소에 넣지 않으며, 승인된 대표 미리보기만 계정 전용 조사 기록으로 연결합니다. 로컬 원본 경로는 원문 업로드와 구분합니다.


## PMO 관리 대장 (공공 PMO 규정·자격 방법론 대응)

공공 PMO 규정(「전자정부사업관리 위탁에 관한 규정」 제14조)의 집행단계 업무와 PMO 자격 방법론의 관리 영역 중 비어 있던 부분을 추가했습니다. 모든 기록은 `client-pmo-v1`의 프로젝트별 `governance` 필드와 스냅샷의 `template` 필드에 저장됩니다(선택 필드라 기존 자료와 호환).

| 탭 | 내용 |
| --- | --- |
| 요구사항 추적 | 요구사항 → 시험 영역 → 산출물 연결, 시험 미연결·실패 연결 판정, 템플릿 기준 필수 산출물 점검 |
| 결정·지시 이행 | 회의별 결정사항과 지시사항, 자료 기준일 대비 기한 경과, PMO 확인 대기 |
| 위험·변경 | 발생가능성×영향 위험 대장과 히트맵, 트리거 지표, 변경 요청 대장과 영향 범위, 기준선 대비 범위 변화 |
| 감리 대응 | 감리 영역·관점별 지적사항, 지적→조치계획→조치완료→확인완료 |
| 정기보고 | 대장 기록으로 주간·격주·월간 보고 초안 자동 생성(근거 포함, .md 내려받기) |
| 질의 | 「기한이 지난 지시사항은?」 같은 질문에 대장 기록으로 표 응답(규칙 기반, 미소 NL2SQL 연결 예정) |
| 방법론 템플릿 | 제품 표시 이름(화이트라벨), PMO 유형, 보고 주기, 사용 모듈, 단계별 필수 산출물, 점검표 |

- 「시연 샘플 추가」로 가상 공공 차세대 사업 데이터를 불러와 모든 탭을 둘러볼 수 있습니다. 시연 샘플은 실제 실적과 합산하지 않습니다.
- 기한 경과는 오늘이 아니라 프로젝트의 자료 기준일과 비교합니다.

검증: `npm run lint`, `node --import tsx --test src/governance.test.ts src/clientPMO.test.ts src/pmoOverview.test.ts`, `npm run build`.
