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


## 실제 프로젝트 포트폴리오

상단 **실제 자료 연결**에서 `project-portfolio-v1` JSON을 검토하고 로그인한 계정에 저장합니다. 운영 현황에는 프로젝트·지원 자산·출처 문서·우선 대응 안건·HTTP 점검 결과가 표시됩니다.

- 조사 데이터는 공개 저장소나 번들에 넣지 않습니다. Firestore `analysis_results`에 로그인 사용자의 `uid`와 함께 저장하며 기존 소유자 접근 규칙을 사용합니다.
- 기존 이미지 AI 분석과 포트폴리오 스냅샷은 종류를 구분해 읽습니다. 실제 자료와 샘플 데모도 분리합니다.
- 스냅샷은 조사 시점의 기록입니다. GitHub 또는 Mac과 자동으로 실시간 동기화하지 않습니다. 재조사한 JSON을 다시 연결하면 최신 기록이 표시됩니다.
- 진행률·마감·담당·기능 정상 여부는 근거 없이 추정하지 않습니다. HTTP 성공 응답은 전체 업무 기능 검증을 뜻하지 않습니다.
- 가져오기 파일은 800KB 이하이며 중복 ID·잘못된 출처·실행 가능한 링크를 저장 전에 거부합니다.

검증: `npm run lint`, `node --import tsx --test src/pmoOverview.test.ts src/portfolio.test.ts`, `npm run build`.


## 통합 운영실과 고객 금융사 PMO

통합 운영실에서 **고객 금융사 프로젝트**와 **내 제품·사업**을 전환합니다. 기존 제품 포트폴리오는 그대로 유지하며 고객 수행 기록은 `client-pmo-v1`으로 별도 저장합니다.

고객 영역은 실제 고객·시연 샘플·현장 참고자료를 구분합니다. 프로젝트 생성, 기본 정보, 일정·담당·기한·이슈 상태, 산출물 검수 상태를 수정한 뒤 **현황 저장**으로 계정 전용 기록을 남깁니다. 시연 수치는 고객 실적으로 합산하지 않으며 과거 일정의 날짜 경과를 오늘의 지연으로 판정하지 않습니다.

고객별 현장 사진 분석의 업로드 및 결과에는 영역·프로젝트 ID를 붙입니다. 사진 원본과 문서 내용은 공개 저장소에 넣지 않으며, 승인된 대표 미리보기만 계정 전용 조사 기록으로 연결합니다. 로컬 원본 경로는 원문 업로드와 구분합니다.
