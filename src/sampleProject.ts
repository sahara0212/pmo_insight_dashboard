import type { ClientProject } from "./clientPMO";
import { financeEquivalent } from "./byeolpyo5";
import { defaultTemplate } from "./governance";
import { trendPoint, weekOf, type TrendPoint } from "./trend";

// 시연용 과거 7주 추이: 양호한 출발값에서 현재 값으로 서서히 나빠지게 만든다(조기경보 시연용, synthetic 표시).
function withTrend(p: ClientProject): ClientProject {
  const now = trendPoint(p, defaultTemplate());
  if (!now) return p;
  const start = { spi: 0.97, clientSpi: 0.95, vendorSpi: 0.99 };
  const lerp = (a: number, b: number, f: number) => Math.round((a + (b - a) * f) * 100) / 100;
  const weeks: TrendPoint[] = Array.from({ length: 7 }, (_, k) => {
    const f = (k + 1) / 8;
    const day = new Date(Date.parse(now.week) - (7 - k) * 7 * 86400000).toISOString().slice(0, 10);
    const n = (x: number) => Math.round(x * f);
    return {
      week: weekOf(day),
      asOf: day,
      spi: now.spi === null ? null : lerp(start.spi, now.spi, f),
      clientSpi: now.clientSpi === null ? null : lerp(start.clientSpi, now.clientSpi, f),
      vendorSpi: now.vendorSpi === null ? null : lerp(start.vendorSpi, now.vendorSpi, f),
      clientWaiting: n(now.clientWaiting),
      vendorWaiting: n(now.vendorWaiting),
      openActions: n(now.openActions),
      overdueActions: n(now.overdueActions),
      client: n(now.client),
      vendor: n(now.vendor),
      steerco: n(now.steerco),
      high: n(now.high),
      synthetic: true,
    };
  });
  return {
    ...p,
    trend: weeks,
    members: p.members ?? [
      { email: "client.pm@example.com", name: "발주사 사업담당(가상)", role: "client" },
      { email: "vendor.pm@example.com", name: "수행사 PM(가상)", role: "vendor" },
      { email: "steerco@example.com", name: "운영위원(가상)", role: "steerco" },
    ],
  };
}

// 시연용 가상 사업. 실제 기관·사업과 무관하며 classification을 sample로 고정해 실적과 합산하지 않는다.
export function sampleGovernanceProject(): ClientProject {
  return withTrend({
    id: `sample-${crypto.randomUUID()}`,
    name: "가나다공단 차세대 통합정보시스템 (시연)",
    client: "가상 공공기관 · PMO 위탁 사업",
    classification: "sample",
    phase: "통합시험",
    asOf: "2026-11-30",
    summary: "시연용 가상 사업입니다. 별표 5 세부업무 수행 현황, 조치 지시, 요구사항 추적, 위험·변경, 감리 대응, 기능점수, 인력·하도급, 보안, 이해관계자, 교훈, 정기보고, 자연어 질의를 보여주기 위한 예시 데이터입니다.",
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
        { id: "D-11", meeting: "주간 사업관리 회의", date: "2026-11-20", title: "외부 연계 성능 개선", decision: "연계 캐시 적용과 연계기관 협의를 병행", evidence: "회의록 11/20" },
        { id: "D-12", meeting: "운영위원회(SteerCo)", date: "2026-11-24", title: "현업 시험 인력 보강", decision: "부서별 시험 인원 1명 추가 지정", evidence: "운영위원회 결과 공문" },
      ],
      actions: [
        { id: "X-11-1", area: "의사소통관리", taskId: "E-COM-3", source: { kind: "decision", refId: "D-11" }, basis: "주간 사업관리 회의 결정: 외부 연계 성능 개선", task: "연계 캐시 설계안 제출", target: "수행사", owner: "연계팀장", issuedOn: "2026-11-20", due: "2026-11-27", status: "진행", evidence: "회의록 11/20" },
        { id: "X-11-2", area: "의사소통관리", taskId: "E-COM-3", source: { kind: "decision", refId: "D-11" }, basis: "주간 사업관리 회의 결정: 외부 연계 성능 개선", task: "연계기관 담당자 협의 일정 확정", target: "발주기관", owner: "발주기관 사업담당", issuedOn: "2026-11-20", due: "2026-11-25", status: "미착수", evidence: "회의록 11/20" },
        { id: "X-12-1", area: "의사소통관리", taskId: "E-COM-3", source: { kind: "decision", refId: "D-12" }, basis: "운영위원회 결정: 현업 시험 인력 보강", task: "부서별 시험 담당자 명단 제출", target: "발주기관", owner: "발주기관 사업담당", issuedOn: "2026-11-24", due: "2026-12-02", status: "진행", evidence: "운영위원회 결과 공문" },
        { id: "X-12-2", area: "의사소통관리", taskId: "E-COM-3", source: { kind: "decision", refId: "D-12" }, basis: "운영위원회 결정: 현업 시험 인력 보강", task: "추가 인원 시험 교육 실시", target: "수행사", owner: "품질팀", issuedOn: "2026-11-24", due: "2026-12-04", status: "이행완료", evidence: "교육 참석부" },
        { id: "ACT-R01", area: "위험관리", taskId: "E-RSK-4", source: { kind: "risk", refId: "R-01" }, basis: "위험 R-01 점수 20(높음), 트리거 근접", task: "연계 성능 개선 일정표와 주간 응답시간 측정 결과 제출", target: "수행사", owner: "연계팀장", issuedOn: "2026-11-21", due: "2026-11-28", status: "진행", evidence: "위험관리 회의 11/20" },
        { id: "ACT-ST1", area: "자원관리", taskId: "E-RES-3", source: { kind: "staff", refId: "S-04" }, basis: "DB 설계자 교체, 발주기관 승인 전", task: "교체 인력 경력증명서와 인력변경 승인요청서 제출", target: "수행사", owner: "수행사 PM", issuedOn: "2026-11-18", due: "2026-11-25", status: "미착수", evidence: "인력 투입 현황 11월" },
        { id: "ACT-SC1", area: "보안관리", taskId: "E-SEC-2", source: { kind: "security", refId: "SEC-03" }, basis: "개인정보 파기 절차 점검 미흡", task: "시험 데이터 내 실명 개인정보 마스킹 후 결과 보고", target: "수행사", owner: "보안팀", issuedOn: "2026-11-26", due: "2026-12-03", status: "진행", evidence: "보안 점검표 11월" },
        { id: "ACT-ML1", area: "일정관리", taskId: "E-SCH-2", source: { kind: "milestone", refId: "m3" }, basis: "통합시험 2차 결함 조치 지연(급여 지급 실패 32건)", task: "급여 지급 결함 조치 계획과 재시험 일정 제출", target: "수행사", owner: "업무2팀", issuedOn: "2026-11-27", due: "2026-12-04", status: "미착수", evidence: "통합시험 결과서 시트3" },
        { id: "ACT-SH1", area: "이해관계자관리", taskId: "E-STK-2", source: { kind: "stakeholder", refId: "SH-02" }, basis: "급여팀 의견 검토 지연", task: "급여 명세서 양식 변경 의견의 반영 여부 회신", target: "수행사", owner: "수행사 PM", issuedOn: "2026-11-25", due: "2026-12-05", status: "미착수", evidence: "현업 간담회 11/24" },
      ],
      audits: [
        { id: "A-2-03", round: "설계단계 감리", stage: "설계", area: "사업관리", viewpoint: "산출물", title: "요구사항 추적표에 시험 항목 연결 누락", recClass: "필수", term: "단기", plan: "추적표 보완 후 PMO 검토", owner: "수행사 PM", due: "2026-11-15", status: "조치중", confirmed: false, requirementIds: ["PER-002", "DAR-001"], deliverableIds: ["d3"], evidence: "설계감리 보고서 p.22" },
        { id: "A-2-07", round: "설계단계 감리", stage: "설계", area: "데이터베이스", viewpoint: "절차", title: "데이터 전환 검증 기준 미정의", recClass: "필수", term: "단기", plan: "전환 검증 기준서 작성", owner: "전환팀장", due: "2026-12-10", status: "조치중", confirmed: false, requirementIds: ["DAR-001"], deliverableIds: ["d8"], evidence: "설계감리 보고서 p.35" },
        { id: "A-2-09", round: "설계단계 감리", stage: "설계", area: "보안", viewpoint: "산출물", title: "개인정보 조회 이력 보관 기간 명시 필요", recClass: "권고", term: "장기", plan: "보안 설계서 개정", owner: "보안팀", due: "2026-10-30", status: "조치완료", confirmed: false, requirementIds: ["SER-005"], deliverableIds: ["d4"], evidence: "설계감리 보고서 p.41" },
      ],
      baselines: [
        { version: "v1.0", approvedOn: "2026-03-20", scopeCount: 6, finish: "2027-01-25", budgetMM: 420, evidence: "사업수행계획서 승인" },
      ],
      fp: [
        { id: "FP-C", point: "계약", date: "2026-02-20", total: 3120, method: "간이법", evidence: "사업 대가 산정서" },
        { id: "FP-D", point: "설계", date: "2026-07-10", total: 3480, method: "정통법", evidence: "설계단계 FP 산정 보고서" },
      ],
      staff: [
        { id: "S-01", name: "김PM", role: "사업관리(PM)", reqGrade: "특급", grade: "특급", planMM: 10, actualMM: 10, rate: 1450, status: "투입", changedOn: null, replacement: "", approval: "해당없음", evidence: "인력 투입 현황 11월" },
        { id: "S-02", name: "이아키", role: "아키텍처", reqGrade: "고급", grade: "고급", planMM: 8, actualMM: 7.5, rate: 1200, status: "투입", changedOn: null, replacement: "", approval: "해당없음", evidence: "인력 투입 현황 11월" },
        { id: "S-03", name: "박연계", role: "연계 개발", reqGrade: "고급", grade: "중급", planMM: 9, actualMM: 9, rate: 900, status: "투입", changedOn: null, replacement: "", approval: "해당없음", evidence: "인력 투입 현황 11월" },
        { id: "S-04", name: "최DB", role: "DB 설계", reqGrade: "고급", grade: "고급", planMM: 7, actualMM: 4, rate: 1200, status: "교체", changedOn: "2026-11-15", replacement: "정DB(고급)", approval: "미승인", evidence: "인력 투입 현황 11월" },
        { id: "S-05", name: "한품질", role: "품질 관리", reqGrade: "중급", grade: "중급", planMM: 6, actualMM: 4.8, rate: 850, status: "투입", changedOn: null, replacement: "", approval: "해당없음", evidence: "인력 투입 현황 11월" },
      ],
      subcontracts: [
        { id: "SUB-1", vendor: "가상연계솔루션(주)", scope: "외부기관 연계 모듈 개발", plannedRatio: 18, actualRatio: 22, plannedAmount: 540, actualAmount: 660, approval: "승인", status: "이행중", evidence: "하도급 계획서·대금지급 내역" },
        { id: "SUB-2", vendor: "가상데이터(주)", scope: "데이터 전환 도구", plannedRatio: 9, actualRatio: 9, plannedAmount: 270, actualAmount: 180, approval: "미승인", status: "이행중", evidence: "하도급 계획서" },
      ],
      security: [
        { id: "SEC-01", category: "보안", item: "개발 서버 외부 반출 통제(USB·메일)", status: "이행", checkedOn: "2026-11-26", evidence: "보안 점검표 11월" },
        { id: "SEC-02", category: "보안", item: "소스코드 보안약점 진단 및 조치", status: "미흡", checkedOn: "2026-11-26", evidence: "보안약점 진단 결과서" },
        { id: "SEC-03", category: "개인정보", item: "시험 데이터 개인정보 비식별 처리", status: "미흡", checkedOn: "2026-11-26", evidence: "보안 점검표 11월" },
        { id: "SEC-04", category: "개인정보", item: "개인정보 영향평가 개선사항 반영", status: "미점검", checkedOn: null, evidence: "영향평가 보고서" },
        { id: "SEC-05", category: "보안", item: "참여 인력 보안서약서 징구", status: "이행", checkedOn: "2026-11-26", evidence: "보안서약서 철" },
      ],
      scans: [
        { id: "SCAN-1", tool: "소스코드 정적분석 도구", date: "2026-11-20", found: 64, fixed: 41, evidence: "보안약점 진단 결과서 1차" },
      ],
      lessons: [
        { id: "L-01", phase: "분석", kind: "교훈", title: "현업 인터뷰는 업무 담당자와 결재권자를 분리", detail: "결재권자 동석 시 실제 업무 예외 사항이 누락되어 설계 단계에서 요구사항 12건이 추가됨", reusable: true, evidence: "분석단계 종료 회고" },
        { id: "L-02", phase: "설계", kind: "위험·쟁점", title: "연계기관 성능 기준은 착수 시 합의", detail: "연계 응답 기준이 없어 통합시험에서 책임 소재 논쟁 발생", reusable: true, evidence: "위험관리 회의 11/20" },
        { id: "L-03", phase: "설계", kind: "방법론", title: "추적표에 시험 영역 열을 필수로", detail: "설계감리 지적 A-2-03 재발 방지", reusable: false, evidence: "설계감리 보고서 p.22" },
      ],
      stakeholders: [
        { id: "SH-01", name: "사업담당 과장", org: "발주기관 정보화팀", influence: 5, interest: 5, stance: "지지", opinions: [{ id: "OP-1", date: "2026-11-10", text: "개통 전 리허설 3회 요청", status: "반영", reason: "", evidence: "주간회의 11/10" }], evidence: "이해관계자 등록부" },
        { id: "SH-02", name: "급여팀장", org: "발주기관 급여팀", influence: 4, interest: 5, stance: "우려", opinions: [{ id: "OP-2", date: "2026-11-24", text: "급여 명세서 양식을 기존과 동일하게 유지", status: "검토중", reason: "", evidence: "현업 간담회 11/24" }, { id: "OP-3", date: "2026-10-12", text: "소급 계산 화면 추가", status: "미반영", reason: "", evidence: "현업 간담회 10/12" }], evidence: "이해관계자 등록부" },
        { id: "SH-03", name: "민원팀 주무관", org: "발주기관 민원팀", influence: 2, interest: 4, stance: "중립", opinions: [], evidence: "이해관계자 등록부" },
      ],
      changeActivities: [
        { id: "CA-1", stage: "집행", kind: "교육", title: "현업 시험 담당자 교육", target: "부서별 시험 담당자", due: "2026-11-28", status: "완료", evidence: "교육 참석부" },
        { id: "CA-2", stage: "집행", kind: "변화관리", title: "급여 업무 변경 사항 설명회", target: "급여팀", due: "2026-11-27", status: "계획", evidence: "변화관리 계획서" },
        { id: "CA-3", stage: "사후관리", kind: "홍보", title: "개통 안내 및 사용자 매뉴얼 배포", target: "전 직원", due: "2027-01-20", status: "계획", evidence: "변화관리 계획서" },
      ],
      kpis: [
        { id: "K-1", stage: "기획", name: "민원 처리 기간 단축", unit: "일", target: 3, actual: null, higherIsBetter: false, evidence: "사업계획서 성과지표" },
        { id: "K-2", stage: "집행", name: "통합시험 통과율", unit: "%", target: 95, actual: 89.6, higherIsBetter: true, evidence: "통합시험 결과서" },
        { id: "K-3", stage: "사후관리", name: "개통 후 1개월 장애 건수", unit: "건", target: 5, actual: null, higherIsBetter: false, evidence: "성과관리 계획서" },
      ],
      // PMS 연동 데이터(시연): MS Project WBS, Jira 티켓, Confluence 문서 목록을 가져온 결과
      wbs: [
        { id: "W-01", name: "급여 소급 산정 규칙 업무정의", owner: "발주기관 급여팀", party: "발주사", kind: "업무정의", planStart: "2026-10-20", planFinish: "2026-11-13", baselineFinish: "2026-11-13", actualFinish: null, progress: 60, evidence: "WBS:W-01" },
        { id: "W-02", name: "연계기관 인터페이스 사양 확정", owner: "발주기관 정보화팀", party: "발주사", kind: "업무정의", planStart: "2026-11-01", planFinish: "2026-11-20", baselineFinish: "2026-11-20", actualFinish: null, progress: 80, evidence: "WBS:W-02" },
        { id: "W-03", name: "현업 통합테스트 2차", owner: "발주기관 현업", party: "발주사", kind: "현업테스트", planStart: "2026-11-16", planFinish: "2026-12-11", baselineFinish: "2026-12-11", actualFinish: null, progress: 30, evidence: "WBS:W-03" },
        { id: "W-04", name: "데이터 전환 범위 결정", owner: "발주기관 사업담당", party: "발주사", kind: "의사결정", planStart: "2026-11-10", planFinish: "2026-11-24", baselineFinish: "2026-11-24", actualFinish: null, progress: 0, evidence: "WBS:W-04" },
        { id: "W-05", name: "급여 모듈 개발", owner: "업무2팀", party: "수행사", kind: "개발", planStart: "2026-09-01", planFinish: "2026-11-20", baselineFinish: "2026-11-13", actualFinish: null, progress: 85, evidence: "WBS:W-05" },
        { id: "W-06", name: "외부 연계 모듈 개발", owner: "연계팀", party: "수행사", kind: "개발", planStart: "2026-09-15", planFinish: "2026-11-27", baselineFinish: "2026-11-20", actualFinish: null, progress: 70, evidence: "WBS:W-06" },
        { id: "W-07", name: "민원 모듈 개발", owner: "업무1팀", party: "수행사", kind: "개발", planStart: "2026-09-01", planFinish: "2026-10-31", baselineFinish: "2026-10-31", actualFinish: "2026-10-30", progress: 100, evidence: "WBS:W-07" },
        { id: "W-08", name: "개발테스트(단위·통합 1차)", owner: "품질팀", party: "수행사", kind: "개발테스트", planStart: "2026-10-15", planFinish: "2026-11-25", baselineFinish: "2026-11-25", actualFinish: null, progress: 90, evidence: "WBS:W-08" },
        { id: "W-09", name: "데이터 전환 프로그램 개발", owner: "전환팀", party: "수행사", kind: "개발", planStart: "2026-11-01", planFinish: "2026-12-18", baselineFinish: "2026-12-18", actualFinish: null, progress: 40, evidence: "WBS:W-09" },
        { id: "W-10", name: "이행 리허설 2회차", owner: "전환팀", party: "공동", kind: "이행", planStart: "2026-12-14", planFinish: "2026-12-18", baselineFinish: "2026-12-18", actualFinish: null, progress: 0, evidence: "WBS:W-10" },
      ],
      tickets: [
        { id: "PRJ-101", type: "질의", title: "급여 소급 기준일 확인 요청", raisedBy: "수행사", assignedTo: "발주사", assignee: "발주기관 급여팀", priority: "High", status: "답변대기", created: "2026-11-12", resolved: null, reopened: 0, evidence: "Jira:PRJ-101" },
        { id: "PRJ-102", type: "질의", title: "연계기관 인증서 발급 주체 확인", raisedBy: "수행사", assignedTo: "발주사", assignee: "발주기관 정보화팀", priority: "Medium", status: "답변대기", created: "2026-11-20", resolved: null, reopened: 0, evidence: "Jira:PRJ-102" },
        { id: "PRJ-103", type: "질의", title: "민원 처리기한 계산 기준", raisedBy: "수행사", assignedTo: "발주사", assignee: "발주기관 민원팀", priority: "Medium", status: "완료", created: "2026-11-03", resolved: "2026-11-10", reopened: 0, evidence: "Jira:PRJ-103" },
        { id: "PRJ-104", type: "요청", title: "통계 화면 항목 추가", raisedBy: "발주사", assignedTo: "수행사", assignee: "업무3팀", priority: "Low", status: "검토중", created: "2026-11-25", resolved: null, reopened: 0, evidence: "Jira:PRJ-104" },
        { id: "PRJ-105", type: "요청", title: "민원 알림 카카오 알림톡 추가", raisedBy: "발주사", assignedTo: "수행사", assignee: "업무1팀", priority: "Medium", status: "영향분석", created: "2026-11-18", resolved: null, reopened: 0, evidence: "Jira:PRJ-105" },
        { id: "PRJ-106", type: "결함", title: "급여 지급액 반올림 오류", raisedBy: "발주사", assignedTo: "수행사", assignee: "업무2팀", priority: "Highest", status: "재오픈", created: "2026-11-24", resolved: null, reopened: 1, evidence: "Jira:PRJ-106" },
        { id: "PRJ-107", type: "결함", title: "민원 첨부파일 미리보기 오류", raisedBy: "수행사", assignedTo: "수행사", assignee: "업무1팀", priority: "Medium", status: "완료", created: "2026-11-10", resolved: "2026-11-14", reopened: 0, evidence: "Jira:PRJ-107" },
        { id: "PRJ-108", type: "결함", title: "권한 화면 탭 순서 오류", raisedBy: "발주사", assignedTo: "수행사", assignee: "UI 파트", priority: "Low", status: "완료", created: "2026-11-05", resolved: "2026-11-12", reopened: 1, evidence: "Jira:PRJ-108" },
        { id: "PRJ-109", type: "이슈", title: "외부 연계 응답 지연", raisedBy: "수행사", assignedTo: "수행사", assignee: "연계팀", priority: "High", status: "진행", created: "2026-11-15", resolved: null, reopened: 0, evidence: "Jira:PRJ-109" },
      ],
      docs: [
        { id: "CF-1", kind: "주간보고", title: "10월 2주 주간보고", date: "2026-10-09", author: "수행사 PMO", evidence: "Confluence:주간보고/2026-10-09" },
        { id: "CF-2", kind: "주간보고", title: "10월 3주 주간보고", date: "2026-10-16", author: "수행사 PMO", evidence: "Confluence:주간보고/2026-10-16" },
        { id: "CF-3", kind: "주간보고", title: "10월 4주 주간보고", date: "2026-10-23", author: "수행사 PMO", evidence: "Confluence:주간보고/2026-10-23" },
        { id: "CF-4", kind: "주간보고", title: "10월 5주 주간보고", date: "2026-10-30", author: "수행사 PMO", evidence: "Confluence:주간보고/2026-10-30" },
        { id: "CF-5", kind: "주간보고", title: "11월 1주 주간보고", date: "2026-11-06", author: "수행사 PMO", evidence: "Confluence:주간보고/2026-11-06" },
        { id: "CF-6", kind: "주간보고", title: "11월 3주 주간보고", date: "2026-11-20", author: "수행사 PMO", evidence: "Confluence:주간보고/2026-11-20" },
        { id: "CF-7", kind: "주간보고", title: "11월 4주 주간보고", date: "2026-11-27", author: "수행사 PMO", evidence: "Confluence:주간보고/2026-11-27" },
        { id: "CF-8", kind: "회의록", title: "주간 사업관리 회의록", date: "2026-11-20", author: "PMO", evidence: "Confluence:회의록/2026-11-20" },
        { id: "CF-9", kind: "위원회보고", title: "운영위원회 보고 자료", date: "2026-11-24", author: "PMO", evidence: "Confluence:위원회/2026-11-24" },
      ],
      sources: [
        { name: "Jira", importedOn: "2026-11-30", rows: 9 },
        { name: "WBS(MS Project)", importedOn: "2026-11-28", rows: 10 },
        { name: "Confluence", importedOn: "2026-11-20", rows: 9 },
      ],
      taskRecords: [
        { taskId: "P-INT-1", status: "수행", date: "2025-11-14", evidence: "사업계획서 검토 의견서" },
        { taskId: "P-INT-3", status: "수행", date: "2025-12-19", evidence: "제안요청서 검토 의견서" },
        { taskId: "P-INT-4", status: "수행", date: "2026-02-13", evidence: "기술협상 결과서" },
      ],
    },
  });
}

// 금융 프로필 시연 사업: M/M 기준. 같은 관리 대장 구조에 금융 관리 기준(FINANCE_TASKS)을 적용한다.
export function sampleFinanceProject(): ClientProject {
  const p = sampleGovernanceProject();
  const g = p.governance!;
  return withTrend({
    ...p,
    id: `sample-fin-${crypto.randomUUID()}`,
    name: "가나다은행 차세대 여신시스템 (시연)",
    client: "가상 금융회사 · IT PMO",
    domain: "finance",
    summary: "시연용 가상 금융권 사업입니다. 사업 규모와 대가를 M/M으로 관리하고, 금융 관리 기준(전자금융감독규정·신용정보법 점검 포함)으로 PMO 업무를 판정합니다.",
    governance: {
      ...g,
      fp: [],
      // 연계 개발은 계획 9M/M 대비 10.5M/M 투입(116.7%), 금융 프로필의 계획 초과 점검 시연용
      staff: g.staff.map((x) => (x.id === "S-03" ? { ...x, actualMM: 10.5 } : x)),
      actions: g.actions.map((a) => ({ ...a, taskId: a.taskId ? financeEquivalent(a.taskId) : null })),
      subcontracts: g.subcontracts.map((x) => ({ ...x, scope: `${x.scope}(외부주문)` })),
      security: [
        ...g.security,
        { id: "SEC-06", category: "보안", item: "정보보호 부서 보안성 검토 의견 반영(신규 대출 비대면 채널)", status: "미점검", checkedOn: null, evidence: "보안성 검토 의뢰서" },
        { id: "SEC-07", category: "개인정보", item: "개인신용정보 접근권한 최소화 및 접속기록 점검", status: "이행", checkedOn: "2026-11-26", evidence: "접속기록 점검 결과" },
      ],
      taskRecords: [
        { taskId: "FP-INT-1", status: "수행", date: "2025-10-30", evidence: "IT위원회 사업 승인" },
        { taskId: "FP-INT-2", status: "수행", date: "2025-11-20", evidence: "M/M 사업비 산정서" },
        { taskId: "FE-QLT-2", status: "진행", date: "2026-11-25", evidence: "프로그램 이관 체크리스트 11월" },
      ],
    },
  });
}
