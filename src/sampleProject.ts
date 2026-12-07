import type { ClientProject } from "./clientPMO";

// 시연용 가상 사업. 실제 기관·사업과 무관하며 classification을 sample로 고정해 실적과 합산하지 않는다.
export function sampleGovernanceProject(): ClientProject {
  return {
    id: `sample-${crypto.randomUUID()}`,
    name: "가나다공단 차세대 통합정보시스템 (시연)",
    client: "가상 공공기관 · PMO 위탁 사업",
    classification: "sample",
    phase: "통합시험",
    asOf: "2026-11-30",
    summary: "시연용 가상 사업입니다. 요구사항 추적, 지시 이행, 위험·변경, 감리 대응, 정기보고, 자연어 질의 기능을 보여주기 위한 예시 데이터입니다.",
    materials: [],
    milestones: [
      { id: "m1", name: "분석 단계 종료", start: "2026-03-02", finish: "2026-05-29", owner: "수행사 PM", status: "완료", evidence: "주간보고 2026-05-29" },
      { id: "m2", name: "설계 단계 감리", start: "2026-06-15", finish: "2026-06-26", owner: "감리단", status: "완료", evidence: "설계감리 보고서" },
      { id: "m3", name: "통합시험 2차", start: "2026-11-02", finish: "2026-12-11", owner: "품질팀", status: "진행", evidence: "통합시험 계획서 v1.2" },
      { id: "m4", name: "데이터 전환 리허설 2회차", start: "2026-12-14", finish: "2026-12-18", owner: "전환팀", status: "예정", evidence: "이행 계획서 v0.9" },
      { id: "m5", name: "시스템 개통", start: "2027-01-25", finish: "2027-01-25", owner: "발주기관 사업담당", status: "예정", evidence: "사업수행계획서" },
    ],
    issues: [
      { id: "i1", title: "외부기관 연계 인터페이스 응답 지연(평균 4.2초)", priority: "P1", owner: "연계팀장", due: "2026-12-05", status: "진행", evidence: "통합시험 결함 #231" },
      { id: "i2", title: "현업 시험 참여 인원 부족(계획 12명, 실제 7명)", priority: "P2", owner: "발주기관 사업담당", due: "2026-12-03", status: "대기", evidence: "11월 4주 주간보고" },
      { id: "i3", title: "권한 관리 화면 접근성 지적", priority: "P3", owner: "UI 파트", due: "2026-12-10", status: "진행", evidence: "웹 접근성 점검 결과" },
    ],
    tests: [
      { area: "민원 접수", total: 180, passed: 171, failed: 9, owner: "업무1팀", evidence: "통합시험 결과서 시트2" },
      { area: "급여 지급", total: 220, passed: 188, failed: 32, owner: "업무2팀", evidence: "통합시험 결과서 시트3" },
      { area: "외부 연계", total: 95, passed: 70, failed: 25, owner: "연계팀", evidence: "통합시험 결과서 시트4" },
      { area: "권한·보안", total: 60, passed: 57, failed: 3, owner: "보안팀", evidence: "통합시험 결과서 시트5" },
      { area: "통계·보고", total: 80, passed: 80, failed: 0, owner: "업무3팀", evidence: "통합시험 결과서 시트6" },
    ],
    goLiveCriteria: [
      { name: "기능 완성도", status: "확인필요", evidence: "통합시험 2차 진행 중" },
      { name: "품질 정합성", status: "확인필요", evidence: "급여 지급 실패 32건" },
      { name: "이행 준비도", status: "미평가", evidence: "리허설 2회차 전" },
      { name: "성능 달성도", status: "확인필요", evidence: "연계 응답 4.2초(목표 2초)" },
      { name: "운영 안정성", status: "미평가", evidence: "운영 이관 계획 검토 전" },
    ],
    deliverables: [
      { id: "d1", name: "사업수행계획서", status: "승인", evidence: "착수보고 승인" },
      { id: "d2", name: "요구사항 정의서", status: "승인", evidence: "분석 단계 검수" },
      { id: "d3", name: "요구사항 추적표", status: "검토중", evidence: "PMO 검토 의견 3건" },
      { id: "d4", name: "아키텍처 설계서", status: "승인", evidence: "설계감리 반영" },
      { id: "d5", name: "데이터베이스 설계서", status: "승인", evidence: "설계감리 반영" },
      { id: "d6", name: "통합시험 계획서", status: "승인", evidence: "v1.2" },
      { id: "d7", name: "통합시험 결과서", status: "작성중", evidence: "2차 진행 중" },
      { id: "d8", name: "이행 계획서", status: "검토중", evidence: "v0.9" },
    ],
    governance: {
      requirements: [
        { id: "SFR-001", title: "온라인 민원 접수 및 처리 상태 조회", source: "RFP 3.2.1", kind: "기능", status: "시험", design: "민원 처리 화면 설계 v2", testAreas: ["민원 접수"], deliverableIds: ["d2", "d7"], evidence: "요구사항 정의서 p.12" },
        { id: "SFR-014", title: "급여 지급액 자동 산정 및 지급 이력 관리", source: "RFP 3.4.2", kind: "기능", status: "시험", design: "급여 모듈 설계 v3", testAreas: ["급여 지급"], deliverableIds: ["d2", "d7"], evidence: "요구사항 정의서 p.31" },
        { id: "SIR-003", title: "행정정보 공동이용 연계(실시간)", source: "RFP 3.6.1", kind: "기능", status: "시험", design: "연계 설계서 v2", testAreas: ["외부 연계"], deliverableIds: ["d4"], evidence: "요구사항 정의서 p.44" },
        { id: "PER-002", title: "주요 화면 응답 2초 이내", source: "RFP 4.1", kind: "성능", status: "구현", design: "성능 설계 기준", testAreas: ["성능 시험"], deliverableIds: [], evidence: "요구사항 정의서 p.58" },
        { id: "SER-005", title: "개인정보 조회 이력 저장 및 접근 통제", source: "RFP 4.3.2", kind: "보안", status: "시험", design: "보안 설계서 v1", testAreas: ["권한·보안"], deliverableIds: ["d4"], evidence: "요구사항 정의서 p.63" },
        { id: "DAR-001", title: "기존 시스템 15년치 이력 데이터 전환", source: "RFP 5.1", kind: "데이터", status: "설계", design: "전환 설계서 v0.8", testAreas: [], deliverableIds: ["d8"], evidence: "요구사항 정의서 p.70" },
        { id: "SFR-022", title: "기관 통계 보고서 자동 생성", source: "RFP 3.8.1", kind: "기능", status: "완료", design: "통계 설계 v2", testAreas: ["통계·보고"], deliverableIds: ["d2"], evidence: "요구사항 정의서 p.39" },
      ],
      risks: [
        { id: "R-01", title: "외부 연계 성능 미달로 개통 지연", probability: 4, impact: 5, strategy: "완화", trigger: "연계 응답 평균 3초 초과 2주 지속", owner: "연계팀장", status: "대응중", issueId: "i1", evidence: "위험관리 회의 11/20" },
        { id: "R-02", title: "데이터 전환 정합성 오류", probability: 3, impact: 5, strategy: "완화", trigger: "리허설 정합성 99.9% 미달", owner: "전환팀장", status: "식별", issueId: null, evidence: "이행 계획서 v0.9" },
        { id: "R-03", title: "현업 시험 인력 부족으로 인수시험 품질 저하", probability: 4, impact: 3, strategy: "전가", trigger: "현업 참여율 70% 미만", owner: "발주기관 사업담당", status: "대응중", issueId: "i2", evidence: "11월 4주 주간보고" },
        { id: "R-04", title: "핵심 개발자 이탈", probability: 2, impact: 4, strategy: "수용", trigger: "", owner: "수행사 PM", status: "식별", issueId: null, evidence: "인력 투입 현황" },
      ],
      changes: [
        { id: "CR-07", title: "민원 알림 카카오 알림톡 추가", requester: "민원팀", reason: "대국민 서비스 개선 요구", requirementIds: ["SFR-001"], scheduleDays: 10, effortMM: 2.5, status: "영향분석", decidedOn: null, evidence: "변경요청서 CR-07" },
        { id: "CR-05", title: "급여 산정 기준 개정 반영", requester: "급여팀", reason: "2026년 지침 개정", requirementIds: ["SFR-014"], scheduleDays: 5, effortMM: 1.5, status: "승인", decidedOn: "2026-10-15", evidence: "변경관리위원회 10/15" },
      ],
      decisions: [
        {
          id: "D-11", meeting: "주간 사업관리 회의", date: "2026-11-20", title: "외부 연계 성능 개선", decision: "연계 캐시 적용과 연계기관 협의를 병행",
          directives: [
            { id: "X-11-1", task: "연계 캐시 설계안 제출", owner: "연계팀장", due: "2026-11-27", status: "진행", evidence: "회의록 11/20" },
            { id: "X-11-2", task: "연계기관 담당자 협의 일정 확정", owner: "발주기관 사업담당", due: "2026-11-25", status: "미착수", evidence: "회의록 11/20" },
          ], evidence: "회의록 11/20",
        },
        {
          id: "D-12", meeting: "운영위원회(SteerCo)", date: "2026-11-24", title: "현업 시험 인력 보강", decision: "부서별 시험 인원 1명 추가 지정",
          directives: [
            { id: "X-12-1", task: "부서별 시험 담당자 명단 제출", owner: "발주기관 사업담당", due: "2026-12-02", status: "진행", evidence: "운영위원회 결과 공문" },
            { id: "X-12-2", task: "추가 인원 시험 교육 실시", owner: "품질팀", due: "2026-12-04", status: "이행완료", evidence: "교육 참석부" },
          ], evidence: "운영위원회 결과 공문",
        },
      ],
      audits: [
        { id: "A-2-03", round: "설계단계 감리", area: "사업관리", viewpoint: "산출물", title: "요구사항 추적표에 시험 항목 연결 누락", severity: "보통", plan: "추적표 보완 후 PMO 검토", owner: "수행사 PM", due: "2026-11-15", status: "조치계획", requirementIds: ["PER-002", "DAR-001"], deliverableIds: ["d3"], evidence: "설계감리 보고서 p.22" },
        { id: "A-2-07", round: "설계단계 감리", area: "데이터베이스", viewpoint: "절차", title: "데이터 전환 검증 기준 미정의", severity: "중대", plan: "전환 검증 기준서 작성", owner: "전환팀장", due: "2026-12-10", status: "지적", requirementIds: ["DAR-001"], deliverableIds: ["d8"], evidence: "설계감리 보고서 p.35" },
        { id: "A-2-09", round: "설계단계 감리", area: "보안", viewpoint: "산출물", title: "개인정보 조회 이력 보관 기간 명시 필요", severity: "경미", plan: "보안 설계서 개정", owner: "보안팀", due: "2026-10-30", status: "조치완료", requirementIds: ["SER-005"], deliverableIds: ["d4"], evidence: "설계감리 보고서 p.41" },
      ],
      baselines: [
        { version: "v1.0", approvedOn: "2026-03-20", scopeCount: 6, finish: "2027-01-25", budgetMM: 420, evidence: "사업수행계획서 승인" },
      ],
    },
  };
}
