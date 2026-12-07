// PMO 관리 대장: 「전자정부사업관리 위탁에 관한 규정」(행정안전부고시 제2024-54호) 제14조·별표 5의
// 3단계·12개 관리항목·50개 세부업무를 기준으로 관리 기록을 담는다.
// 모든 판정은 프로젝트의 자료 기준일(asOf)을 기준으로 하며, 근거 없는 추정을 만들지 않는다.
import { ALL_TASKS, AREAS, STAGES, financeEquivalent, type Area, type Domain, type Stage } from "./byeolpyo5";

export const REQ_KINDS = ["기능", "비기능", "보안", "성능", "데이터"] as const;
export const REQ_STATUS = ["식별", "분석", "설계", "구현", "시험", "완료", "제외"] as const;
export const RISK_STRATEGY = ["회피", "전가", "완화", "수용"] as const;
export const RISK_STATUS = ["식별", "대응중", "종결", "이슈전환"] as const;
export const CHANGE_STATUS = ["접수", "영향분석", "승인", "반려", "반영완료"] as const;
// 조치 지시 공통 객체(U4 확장). 별표 5에서 "조치 지시"가 집행단계 8개 관리항목, 9개 세부업무에 나온다.
export const ACTION_STATUS = ["미착수", "진행", "이행완료", "확인완료"] as const;
export const DIRECTIVE_STATUS = ACTION_STATUS;
export const ACTION_SOURCES = {
  decision: "회의 결정",
  issue: "이슈",
  risk: "위험",
  audit: "감리 지적",
  change: "변경 요청",
  milestone: "일정 지연",
  test: "품질·시험",
  staff: "투입인력",
  subcontract: "하도급·조달",
  security: "보안 점검",
  stakeholder: "이해관계자 의견",
  changeMgmt: "변화관리",
  kpi: "성과지표",
  inspection: "PMO 점검",
} as const;
export type ActionSourceKind = keyof typeof ACTION_SOURCES;
// 출처 종류별 기본 관리항목·세부업무. 조치 지시를 만들 때 미리 채운다.
export const SOURCE_DEFAULTS: Record<ActionSourceKind, { area: Area; taskId: string }> = {
  decision: { area: "의사소통관리", taskId: "E-COM-3" },
  issue: { area: "통합관리", taskId: "E-INT-2" },
  risk: { area: "위험관리", taskId: "E-RSK-4" },
  audit: { area: "품질관리", taskId: "E-QLT-3" },
  change: { area: "범위관리", taskId: "E-SCP-3" },
  milestone: { area: "일정관리", taskId: "E-SCH-2" },
  test: { area: "품질관리", taskId: "E-QLT-3" },
  staff: { area: "자원관리", taskId: "E-RES-3" },
  subcontract: { area: "조달관리", taskId: "E-PRC-2" },
  security: { area: "보안관리", taskId: "E-SEC-2" },
  stakeholder: { area: "이해관계자관리", taskId: "E-STK-2" },
  changeMgmt: { area: "변화관리", taskId: "E-CHG-2" },
  kpi: { area: "성과관리", taskId: "E-PRF-2" },
  inspection: { area: "통합관리", taskId: "E-INT-2" },
};
// 감리 용어는 NIA 「감리법인을 위한 정보시스템 감리 수행 가이드」(2022) 그대로 쓴다.
export const AUDIT_AREAS = ["사업관리", "응용시스템", "데이터베이스", "시스템구조", "보안"] as const;
export const AUDIT_VIEW = ["절차", "산출물"] as const;
export const AUDIT_STAGE = ["요구정의", "설계", "종료"] as const;
export const AUDIT_CLASS = ["필수", "협의", "권고"] as const;
export const AUDIT_TERM = ["단기", "장기"] as const;
export const AUDIT_STATUS = ["조치중", "조치완료", "반영불가"] as const;
export const PMO_TYPES = ["지원형", "통제형", "지시형"] as const;
// N1~N6
export const FP_POINTS = ["계약", "설계", "종료"] as const;
export const GRADES = ["초급", "중급", "고급", "특급"] as const;
export const STAFF_STATUS = ["예정", "투입", "교체", "철수"] as const;
export const APPROVAL = ["승인", "미승인", "해당없음"] as const;
export const SUB_STATUS = ["계획", "이행중", "완료"] as const;
export const SEC_CATEGORY = ["보안", "개인정보"] as const;
export const SEC_STATUS = ["이행", "미흡", "미점검", "해당없음"] as const;
export const LESSON_KINDS = ["교훈", "방법론", "위험·쟁점"] as const;
export const STANCES = ["지지", "중립", "우려"] as const;
export const OPINION_STATUS = ["반영", "검토중", "미반영"] as const;
export const CHANGE_ACT_KINDS = ["변화관리", "교육", "홍보"] as const;
export const CHANGE_ACT_STATUS = ["계획", "진행", "완료"] as const;
export const TASK_RECORD_STATUS = ["수행", "진행", "해당없음"] as const;
// PMS 연동 데이터(WBS·티켓·문서). PMO Insight는 원장이 아니므로 이 데이터는 가져오기로만 채우고 화면에서 고치지 않는다.
export const PARTIES = ["발주사", "수행사", "공동"] as const;
export const WBS_KINDS = ["업무정의", "설계", "개발", "개발테스트", "현업테스트", "의사결정", "보고", "이행", "기타"] as const;
export const TICKET_TYPES = ["질의", "요청", "결함", "작업", "이슈"] as const;
export const DOC_KINDS = ["주간보고", "월간보고", "회의록", "위원회보고", "이행보고서", "기타"] as const;

export const MODULES = {
  views: "관점별 과부족",
  legal: "관리 기준 현황",
  actions: "조치 지시",
  trace: "요구사항 추적",
  risks: "위험·변경",
  audit: "감리 대응",
  fp: "기능점수·성과",
  staffing: "인력·하도급",
  security: "보안·개인정보",
  stakeholders: "이해관계자·변화",
  lessons: "교훈·지식화",
  report: "정기보고",
  ask: "자연어 질의",
} as const;
export type ModuleId = keyof typeof MODULES;

export type Requirement = {
  id: string;
  title: string;
  source: string;
  kind: (typeof REQ_KINDS)[number];
  status: (typeof REQ_STATUS)[number];
  design: string;
  testAreas: string[];
  deliverableIds: string[];
  evidence: string;
};
export type Risk = {
  id: string;
  title: string;
  probability: number;
  impact: number;
  strategy: (typeof RISK_STRATEGY)[number];
  trigger: string;
  owner: string;
  status: (typeof RISK_STATUS)[number];
  issueId: string | null;
  evidence: string;
};
export type ChangeRequest = {
  id: string;
  title: string;
  requester: string;
  reason: string;
  requirementIds: string[];
  scheduleDays: number;
  effortMM: number;
  status: (typeof CHANGE_STATUS)[number];
  decidedOn: string | null;
  evidence: string;
};
export type Action = {
  id: string;
  area: Area;
  taskId: string | null;
  source: { kind: ActionSourceKind; refId: string | null };
  basis: string;
  task: string;
  target: string;
  owner: string;
  issuedOn: string | null;
  due: string | null;
  status: (typeof ACTION_STATUS)[number];
  evidence: string;
};
export type Decision = {
  id: string;
  meeting: string;
  date: string | null;
  title: string;
  decision: string;
  evidence: string;
};
export type AuditFinding = {
  id: string;
  round: string;
  stage: (typeof AUDIT_STAGE)[number];
  area: (typeof AUDIT_AREAS)[number];
  viewpoint: (typeof AUDIT_VIEW)[number];
  title: string;
  recClass: (typeof AUDIT_CLASS)[number];
  term: (typeof AUDIT_TERM)[number];
  plan: string;
  owner: string;
  due: string | null;
  status: (typeof AUDIT_STATUS)[number];
  confirmed: boolean;
  requirementIds: string[];
  deliverableIds: string[];
  evidence: string;
};
export type Baseline = {
  version: string;
  approvedOn: string | null;
  scopeCount: number;
  finish: string | null;
  budgetMM: number;
  evidence: string;
};
export type FpCount = { id: string; point: (typeof FP_POINTS)[number]; date: string | null; total: number; method: string; evidence: string };
export type Staff = {
  id: string;
  name: string;
  role: string;
  reqGrade: (typeof GRADES)[number];
  grade: (typeof GRADES)[number];
  planMM: number;
  actualMM: number;
  // 월 단가(만원/M·M). 금융 프로필의 M/M 사업비 계산에 쓴다. 모르면 0.
  rate: number;
  status: (typeof STAFF_STATUS)[number];
  changedOn: string | null;
  replacement: string;
  approval: (typeof APPROVAL)[number];
  evidence: string;
};
export type Subcontract = {
  id: string;
  vendor: string;
  scope: string;
  plannedRatio: number;
  actualRatio: number;
  plannedAmount: number;
  actualAmount: number;
  approval: (typeof APPROVAL)[number];
  status: (typeof SUB_STATUS)[number];
  evidence: string;
};
export type SecurityItem = {
  id: string;
  category: (typeof SEC_CATEGORY)[number];
  item: string;
  status: (typeof SEC_STATUS)[number];
  checkedOn: string | null;
  evidence: string;
};
export type WeaknessScan = { id: string; tool: string; date: string | null; found: number; fixed: number; evidence: string };
export type Lesson = {
  id: string;
  phase: string;
  kind: (typeof LESSON_KINDS)[number];
  title: string;
  detail: string;
  reusable: boolean;
  evidence: string;
};
export type Opinion = { id: string; date: string | null; text: string; status: (typeof OPINION_STATUS)[number]; reason: string; evidence: string };
export type Stakeholder = {
  id: string;
  name: string;
  org: string;
  influence: number;
  interest: number;
  stance: (typeof STANCES)[number];
  opinions: Opinion[];
  evidence: string;
};
export type ChangeActivity = {
  id: string;
  stage: Stage;
  kind: (typeof CHANGE_ACT_KINDS)[number];
  title: string;
  target: string;
  due: string | null;
  status: (typeof CHANGE_ACT_STATUS)[number];
  evidence: string;
};
export type Kpi = { id: string; stage: Stage; name: string; unit: string; target: number; actual: number | null; higherIsBetter: boolean; evidence: string };
export type TaskRecord = { taskId: string; status: (typeof TASK_RECORD_STATUS)[number]; date: string | null; evidence: string };

export type Party = (typeof PARTIES)[number];
export type WbsTask = {
  id: string;
  name: string;
  owner: string;
  party: Party;
  kind: (typeof WBS_KINDS)[number];
  planStart: string | null;
  planFinish: string | null;
  baselineFinish: string | null;
  actualFinish: string | null;
  progress: number;
  evidence: string;
};
export type Ticket = {
  id: string;
  type: (typeof TICKET_TYPES)[number];
  title: string;
  raisedBy: Party;
  assignedTo: Party;
  assignee: string;
  priority: string;
  status: string;
  created: string | null;
  resolved: string | null;
  reopened: number;
  evidence: string;
};
export type ReportDoc = { id: string; kind: (typeof DOC_KINDS)[number]; title: string; date: string | null; author: string; evidence: string };
export type DataSource = { name: string; importedOn: string | null; rows: number };

export type Governance = {
  requirements: Requirement[];
  risks: Risk[];
  changes: ChangeRequest[];
  decisions: Decision[];
  actions: Action[];
  audits: AuditFinding[];
  baselines: Baseline[];
  fp: FpCount[];
  staff: Staff[];
  subcontracts: Subcontract[];
  security: SecurityItem[];
  scans: WeaknessScan[];
  lessons: Lesson[];
  stakeholders: Stakeholder[];
  changeActivities: ChangeActivity[];
  kpis: Kpi[];
  taskRecords: TaskRecord[];
  wbs: WbsTask[];
  tickets: Ticket[];
  docs: ReportDoc[];
  sources: DataSource[];
};
export type MethodTemplate = {
  brand: string;
  owner: string;
  pmoType: (typeof PMO_TYPES)[number];
  reportCadence: "주간" | "격주" | "월간";
  phases: { name: string; requiredDeliverables: string[] }[];
  checklist: { area: string; item: string }[];
  modules: Record<ModuleId, boolean>;
  // 발주기관이 별표 5를 조정해 적용하지 않기로 한 세부업무(제14조제2항)
  excludedTasks: string[];
  // 하도급 총 비율 점검 한도(%). 발주기관 기준에 맞춰 조정한다.
  subcontractLimit: number;
  // 담당자·부서 이름에 이 낱말이 있으면 발주사로 본다(PMS 가져오기 때 발주사·수행사 구분)
  clientKeywords: string[];
  // 응답·결정 지연으로 볼 기준 일수
  responseDays: number;
};

// 최소한의 PMO 관리 대상만 갖는 대상 프로젝트 형태. clientPMO.ts와 순환 참조를 피한다.
export type GovProject = {
  name: string;
  client: string;
  phase?: string;
  domain?: Domain;
  asOf: string | null;
  classification: "client" | "sample" | "reference";
  milestones: { id?: string; name: string; finish: string | null; status: string; owner: string }[];
  issues: { id: string; title: string; priority: string; status: string; owner: string; due: string | null; evidence: string }[];
  tests: { area: string; total: number; passed: number; failed: number; evidence: string }[];
  deliverables: { id: string; name: string; status: string; evidence: string }[];
  governance?: Governance;
};

const LISTS = [
  "requirements", "risks", "changes", "decisions", "actions", "audits", "baselines", "fp", "staff", "subcontracts",
  "security", "scans", "lessons", "stakeholders", "changeActivities", "kpis", "taskRecords", "wbs", "tickets", "docs", "sources",
] as const;
export const emptyGovernance = (): Governance => Object.fromEntries(LISTS.map((k) => [k, []])) as unknown as Governance;

export function defaultTemplate(): MethodTemplate {
  return {
    brand: "PMO Insight",
    owner: "PMO Insight 기본 템플릿",
    pmoType: "통제형",
    reportCadence: "주간",
    phases: [
      { name: "착수", requiredDeliverables: ["사업수행계획서", "방법론 테일러링 결과서", "요구사항 정의서"] },
      { name: "분석", requiredDeliverables: ["요구사항 추적표", "현행 분석서", "유스케이스 명세서"] },
      { name: "설계", requiredDeliverables: ["아키텍처 설계서", "데이터베이스 설계서", "화면 설계서", "통합시험 계획서"] },
      { name: "구현·시험", requiredDeliverables: ["단위시험 결과서", "통합시험 결과서", "보안약점 진단 결과서"] },
      { name: "이행·종료", requiredDeliverables: ["이행 계획서", "데이터 전환 결과서", "운영자 매뉴얼", "완료 보고서"] },
    ],
    checklist: [
      { area: "범위관리", item: "RFP 요구사항이 모두 요구사항 정의서에 반영되었는가" },
      { area: "범위관리", item: "변경 요청은 영향 분석 후 승인 절차를 거쳤는가" },
      { area: "일정관리", item: "주요 마일스톤의 계획 대비 실적 차이와 원인이 기록되었는가" },
      { area: "품질관리", item: "요구사항마다 시험 항목이 연결되어 있는가" },
      { area: "위험관리", item: "위험별 대응 전략과 트리거 지표가 정의되었는가" },
      { area: "의사소통관리", item: "결정사항의 조치 지시 이행 여부를 점검했는가" },
      { area: "품질관리", item: "감리 필수 개선사항의 시정조치가 검사 전에 확인되었는가" },
    ],
    modules: Object.fromEntries(Object.keys(MODULES).map((k) => [k, true])) as Record<ModuleId, boolean>,
    excludedTasks: [],
    subcontractLimit: 50,
    clientKeywords: ["발주", "현업", "고객", "은행", "공단"],
    responseDays: 5,
  };
}

const text = (x: unknown, max = 15000): x is string => typeof x === "string" && x.length <= max;
const date = (x: unknown) =>
  x === null || (typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)));
const ids = (x: unknown) => Array.isArray(x) && x.length <= 500 && x.every((v) => text(v, 200));
const oneOf = <T extends readonly string[]>(list: T, x: unknown) => typeof x === "string" && (list as readonly string[]).includes(x);
const score = (x: unknown) => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= 5;
const num = (x: unknown) => typeof x === "number" && Number.isFinite(x) && Math.abs(x) <= 10000000;
const arr = (x: unknown, max = 2000) => Array.isArray(x) && x.length <= max;
function fail(message: string): never {
  throw new Error(message);
}
function unique(list: { id: string }[], label: string) {
  const seen = new Set<string>();
  for (const x of list) {
    if (!x || !text(x.id, 200) || !x.id || seen.has(x.id)) fail(`${label} ID가 비었거나 중복되었습니다.`);
    seen.add(x.id);
  }
}
function check(list: any[], label: string, ok: (x: any) => boolean, message: string) {
  unique(list, label);
  for (const x of list) if (!ok(x)) fail(message);
}

// 이전 형식(결정 안에 지시가 들어 있던 형식, 감리 심각도·4단계 상태)을 새 형식으로 옮긴다.
function migrate(input: any): any {
  const g = { ...input };
  for (const k of LISTS) if (g[k] === undefined) g[k] = [];
  if (Array.isArray(g.decisions) && g.decisions.some((d: any) => Array.isArray(d?.directives))) {
    const moved = g.decisions.flatMap((d: any) =>
      (Array.isArray(d?.directives) ? d.directives : []).map((x: any) => ({
        id: x?.id,
        area: SOURCE_DEFAULTS.decision.area,
        taskId: SOURCE_DEFAULTS.decision.taskId,
        source: { kind: "decision", refId: d.id },
        basis: `${d.meeting} 결정: ${d.title}`,
        task: x?.task,
        target: "",
        owner: x?.owner,
        issuedOn: d.date ?? null,
        due: x?.due ?? null,
        status: x?.status,
        evidence: x?.evidence,
      })),
    );
    g.actions = [...moved, ...(Array.isArray(g.actions) ? g.actions : [])];
    g.decisions = g.decisions.map(({ directives: _d, ...rest }: any) => rest);
  }
  if (Array.isArray(g.staff)) g.staff = g.staff.map((x: any) => (x && x.rate === undefined ? { ...x, rate: 0 } : x));
  if (Array.isArray(g.audits))
    g.audits = g.audits.map((a: any) => {
      if (!a || a.recClass !== undefined) return a;
      const { severity, ...rest } = a;
      return {
        ...rest,
        stage: rest.stage ?? "설계",
        recClass: ({ 중대: "필수", 보통: "협의", 경미: "권고" } as Record<string, string>)[severity] ?? severity,
        term: rest.term ?? "단기",
        status: ({ 지적: "조치중", 조치계획: "조치중", 조치완료: "조치완료", 확인완료: "조치완료" } as Record<string, string>)[a.status] ?? a.status,
        confirmed: a.status === "확인완료",
      };
    });
  return g;
}

export function parseGovernance(input: unknown): Governance {
  if (!input || typeof input !== "object") fail("PMO 관리 대장 형식을 확인하세요.");
  const g = migrate(input) as Governance;
  if (!LISTS.every((k) => arr((g as any)[k]))) fail("PMO 관리 대장 형식을 확인하세요.");
  check(g.requirements, "요구사항", (r) => text(r.title) && text(r.source) && text(r.design) && text(r.evidence) && oneOf(REQ_KINDS, r.kind) && oneOf(REQ_STATUS, r.status) && ids(r.testAreas) && ids(r.deliverableIds), "요구사항 정보를 확인하세요.");
  check(g.risks, "위험", (r) => text(r.title) && score(r.probability) && score(r.impact) && oneOf(RISK_STRATEGY, r.strategy) && text(r.trigger) && text(r.owner) && oneOf(RISK_STATUS, r.status) && (r.issueId === null || text(r.issueId, 200)) && text(r.evidence), "위험 정보를 확인하세요. 발생가능성과 영향은 1~5입니다.");
  check(g.changes, "변경 요청", (c) => text(c.title) && text(c.requester) && text(c.reason) && ids(c.requirementIds) && num(c.scheduleDays) && num(c.effortMM) && oneOf(CHANGE_STATUS, c.status) && date(c.decidedOn) && text(c.evidence), "변경 요청 정보를 확인하세요.");
  check(g.decisions, "의사결정", (d) => text(d.meeting) && date(d.date) && text(d.title) && text(d.decision) && text(d.evidence), "의사결정 정보를 확인하세요.");
  check(g.actions, "조치 지시", (a) => oneOf(AREAS, a.area) && (a.taskId === null || ALL_TASKS.some((t) => t.id === a.taskId)) && a.source && oneOf(Object.keys(ACTION_SOURCES), a.source.kind) && (a.source.refId === null || text(a.source.refId, 200)) && text(a.basis) && text(a.task) && text(a.target) && text(a.owner) && date(a.issuedOn) && date(a.due) && oneOf(ACTION_STATUS, a.status) && text(a.evidence), "조치 지시 정보를 확인하세요.");
  check(g.audits, "감리 지적", (a) => text(a.round) && oneOf(AUDIT_STAGE, a.stage) && oneOf(AUDIT_AREAS, a.area) && oneOf(AUDIT_VIEW, a.viewpoint) && text(a.title) && oneOf(AUDIT_CLASS, a.recClass) && oneOf(AUDIT_TERM, a.term) && text(a.plan) && text(a.owner) && date(a.due) && oneOf(AUDIT_STATUS, a.status) && typeof a.confirmed === "boolean" && ids(a.requirementIds) && ids(a.deliverableIds) && text(a.evidence), "감리 지적사항 정보를 확인하세요. 개선권고는 필수·협의·권고, 상태는 조치중·조치완료·반영불가입니다.");
  for (const b of g.baselines)
    if (!b || !text(b.version, 50) || !date(b.approvedOn) || !Number.isInteger(b.scopeCount) || b.scopeCount < 0 || !date(b.finish) || !num(b.budgetMM) || !text(b.evidence))
      fail("기준선 정보를 확인하세요.");
  check(g.fp, "기능점수", (f) => oneOf(FP_POINTS, f.point) && date(f.date) && num(f.total) && f.total >= 0 && text(f.method, 100) && text(f.evidence), "기능점수 기록을 확인하세요.");
  check(g.staff, "투입인력", (s) => text(s.name, 100) && text(s.role, 200) && oneOf(GRADES, s.reqGrade) && oneOf(GRADES, s.grade) && num(s.planMM) && num(s.actualMM) && num(s.rate) && s.rate >= 0 && oneOf(STAFF_STATUS, s.status) && date(s.changedOn) && text(s.replacement, 100) && oneOf(APPROVAL, s.approval) && text(s.evidence), "투입인력 정보를 확인하세요.");
  check(g.subcontracts, "하도급", (s) => text(s.vendor, 200) && text(s.scope) && num(s.plannedRatio) && num(s.actualRatio) && num(s.plannedAmount) && num(s.actualAmount) && oneOf(APPROVAL, s.approval) && oneOf(SUB_STATUS, s.status) && text(s.evidence), "하도급·조달 정보를 확인하세요.");
  check(g.security, "보안 점검", (s) => oneOf(SEC_CATEGORY, s.category) && text(s.item) && oneOf(SEC_STATUS, s.status) && date(s.checkedOn) && text(s.evidence), "보안·개인정보 점검 항목을 확인하세요.");
  check(g.scans, "보안약점 진단", (s) => text(s.tool, 200) && date(s.date) && Number.isInteger(s.found) && Number.isInteger(s.fixed) && s.fixed >= 0 && s.fixed <= s.found && text(s.evidence), "보안약점 진단 결과를 확인하세요. 조치 건수는 발견 건수 이하입니다.");
  check(g.lessons, "교훈", (l) => text(l.phase, 60) && oneOf(LESSON_KINDS, l.kind) && text(l.title) && text(l.detail) && typeof l.reusable === "boolean" && text(l.evidence), "교훈·지식화 기록을 확인하세요.");
  check(g.stakeholders, "이해관계자", (s) => text(s.name, 100) && text(s.org, 200) && score(s.influence) && score(s.interest) && oneOf(STANCES, s.stance) && arr(s.opinions, 500) && s.opinions.every((o: any) => o && text(o.id, 200) && date(o.date) && text(o.text) && oneOf(OPINION_STATUS, o.status) && text(o.reason) && text(o.evidence)) && text(s.evidence), "이해관계자 정보를 확인하세요. 영향도와 관심도는 1~5입니다.");
  check(g.changeActivities, "변화관리 활동", (c) => oneOf(STAGES, c.stage) && oneOf(CHANGE_ACT_KINDS, c.kind) && text(c.title) && text(c.target) && date(c.due) && oneOf(CHANGE_ACT_STATUS, c.status) && text(c.evidence), "변화관리 활동을 확인하세요.");
  check(g.kpis, "성과지표", (k) => oneOf(STAGES, k.stage) && text(k.name) && text(k.unit, 30) && num(k.target) && (k.actual === null || num(k.actual)) && typeof k.higherIsBetter === "boolean" && text(k.evidence), "성과지표를 확인하세요.");
  check(g.wbs, "WBS", (w) => text(w.name) && text(w.owner, 200) && oneOf(PARTIES, w.party) && oneOf(WBS_KINDS, w.kind) && date(w.planStart) && date(w.planFinish) && date(w.baselineFinish) && date(w.actualFinish) && num(w.progress) && w.progress >= 0 && w.progress <= 100 && text(w.evidence), "WBS 작업 정보를 확인하세요. 진척률은 0~100입니다.");
  check(g.tickets, "티켓", (x) => oneOf(TICKET_TYPES, x.type) && text(x.title) && oneOf(PARTIES, x.raisedBy) && oneOf(PARTIES, x.assignedTo) && text(x.assignee, 200) && text(x.priority, 30) && text(x.status, 60) && date(x.created) && date(x.resolved) && Number.isInteger(x.reopened) && x.reopened >= 0 && text(x.evidence), "티켓 정보를 확인하세요.");
  check(g.docs, "보고서·회의록", (d) => oneOf(DOC_KINDS, d.kind) && text(d.title) && date(d.date) && text(d.author, 200) && text(d.evidence), "보고서·회의록 정보를 확인하세요.");
  for (const x of g.sources) if (!x || !text(x.name, 60) || !date(x.importedOn) || !Number.isInteger(x.rows)) fail("연동 이력을 확인하세요.");
  const seen = new Set<string>();
  for (const r of g.taskRecords) {
    if (!r || !ALL_TASKS.some((t) => t.id === r.taskId) || seen.has(r.taskId) || !oneOf(TASK_RECORD_STATUS, r.status) || !date(r.date) || !text(r.evidence)) fail("별표 5 세부업무 수행 기록을 확인하세요.");
    seen.add(r.taskId);
  }
  return g;
}

export function parseTemplate(input: unknown): MethodTemplate {
  const raw = input as any;
  if (!raw || typeof raw !== "object") fail("방법론 템플릿 형식을 확인하세요.");
  const base = defaultTemplate();
  const t: MethodTemplate = {
    ...raw,
    modules: { ...base.modules, ...(raw.modules && typeof raw.modules === "object" ? Object.fromEntries(Object.entries(raw.modules).filter(([k]) => k in MODULES)) : {}) },
    excludedTasks: raw.excludedTasks ?? [],
    subcontractLimit: raw.subcontractLimit ?? base.subcontractLimit,
    clientKeywords: raw.clientKeywords ?? base.clientKeywords,
    responseDays: raw.responseDays ?? base.responseDays,
  };
  if (raw.modules && typeof raw.modules.directives === "boolean" && raw.modules.actions === undefined) t.modules.actions = raw.modules.directives;
  if (
    !text(t.brand, 60) || !t.brand.trim() || !text(t.owner, 120) || !oneOf(PMO_TYPES, t.pmoType) ||
    !["주간", "격주", "월간"].includes(t.reportCadence) || !arr(t.phases, 30) || !arr(t.checklist, 300) ||
    !Object.keys(MODULES).every((k) => typeof (t.modules as any)[k] === "boolean") ||
    !arr(t.excludedTasks, 100) || !t.excludedTasks.every((id) => ALL_TASKS.some((x) => x.id === id)) ||
    !num(t.subcontractLimit) || t.subcontractLimit < 0 || t.subcontractLimit > 100 ||
    !arr(t.clientKeywords, 50) || !t.clientKeywords.every((k) => text(k, 40)) || !Number.isInteger(t.responseDays) || t.responseDays < 1 || t.responseDays > 60
  )
    fail("방법론 템플릿 형식을 확인하세요.");
  for (const p of t.phases) if (!p || !text(p.name, 60) || !arr(p.requiredDeliverables, 100) || !p.requiredDeliverables.every((d) => text(d, 200))) fail("단계별 필수 산출물을 확인하세요.");
  for (const c of t.checklist) if (!c || !text(c.area, 60) || !text(c.item, 500)) fail("점검표 항목을 확인하세요.");
  return t;
}

// U1. 요구사항 추적: 요구사항 → 시험 → 산출물 연결의 빈 곳을 찾는다.
export function traceability(p: GovProject) {
  const g = p.governance ?? emptyGovernance();
  const active = g.requirements.filter((r) => r.status !== "제외");
  const testAreas = new Set(p.tests.map((t) => t.area));
  const deliverables = new Map(p.deliverables.map((d) => [d.id, d]));
  const rows = active.map((r) => {
    const tests = r.testAreas.filter((a) => testAreas.has(a));
    const linked = p.tests.filter((t) => r.testAreas.includes(t.area));
    const failed = linked.reduce((n, t) => n + t.failed, 0);
    const docs = r.deliverableIds.map((id) => deliverables.get(id)).filter(Boolean) as GovProject["deliverables"];
    return {
      requirement: r,
      testLinked: tests.length > 0,
      missingTestAreas: r.testAreas.filter((a) => !testAreas.has(a)),
      failedTests: failed,
      deliverableLinked: docs.length > 0,
      approvedDocs: docs.filter((d) => d.status === "승인").length,
      docs,
    };
  });
  const noTest = rows.filter((x) => !x.testLinked);
  const noDoc = rows.filter((x) => !x.deliverableLinked);
  const done = rows.filter((x) => x.requirement.status === "완료");
  return {
    rows,
    total: active.length,
    excluded: g.requirements.length - active.length,
    noTest,
    noDoc,
    withFailures: rows.filter((x) => x.failedTests > 0),
    done: done.length,
    coverage: active.length ? Math.round(((active.length - noTest.length) / active.length) * 1000) / 10 : null,
  };
}

// U4. 조치 지시 공통 객체: 회의 결정·위험·감리·이슈·인력·보안 등 어디서 나왔든 같은 방식으로
// 지시 → 이행 → PMO 확인을 추적한다. 자료 기준일보다 기한이 앞서고 이행되지 않은 지시를 기한 경과로 본다.
export function actionStatus(p: GovProject) {
  const g = p.governance ?? emptyGovernance();
  const all = g.actions;
  const open = all.filter((x) => x.status === "미착수" || x.status === "진행");
  const overdue = p.asOf ? open.filter((x) => x.due !== null && x.due < (p.asOf as string)) : [];
  const unconfirmed = all.filter((x) => x.status === "이행완료");
  const byArea = AREAS.map((area) => ({
    area,
    total: all.filter((x) => x.area === area).length,
    open: open.filter((x) => x.area === area).length,
    overdue: overdue.filter((x) => x.area === area).length,
  }));
  return { all, open, overdue, unconfirmed, byArea, basis: p.asOf };
}
export const directiveStatus = actionStatus;
// 출처 객체에 붙은 조치 지시
export const actionsFor = (p: GovProject, kind: ActionSourceKind, refId: string) =>
  (p.governance ?? emptyGovernance()).actions.filter((a) => a.source.kind === kind && a.source.refId === refId);
export function newAction(p: GovProject, kind: ActionSourceKind, refId: string | null, basis: string, task: string, owner = ""): Action {
  const d = SOURCE_DEFAULTS[kind];
  const taskId = p.domain === "finance" ? financeEquivalent(d.taskId) : d.taskId;
  return {
    id: `ACT-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    area: d.area,
    taskId,
    source: { kind, refId },
    basis,
    task,
    target: "수행사",
    owner,
    issuedOn: p.asOf,
    due: null,
    status: "미착수",
    evidence: "PMO 조치 지시",
  };
}

// U3. 위험: 점수 = 발생가능성 × 영향.
export const riskScore = (r: Risk) => r.probability * r.impact;
export const riskLevel = (r: Risk) => (riskScore(r) >= 15 ? "높음" : riskScore(r) >= 8 ? "중간" : "낮음");
export function riskSummary(p: GovProject) {
  const g = p.governance ?? emptyGovernance();
  const open = g.risks.filter((r) => r.status === "식별" || r.status === "대응중");
  const matrix: number[][] = Array.from({ length: 5 }, () => Array(5).fill(0));
  for (const r of open) matrix[5 - r.impact][r.probability - 1]++;
  return {
    open: [...open].sort((a, b) => riskScore(b) - riskScore(a)),
    high: open.filter((r) => riskLevel(r) === "높음"),
    converted: g.risks.filter((r) => r.status === "이슈전환"),
    noTrigger: open.filter((r) => !r.trigger.trim()),
    matrix,
  };
}

// U2. 변경 영향: 변경 요청에 연결된 요구사항의 시험·산출물을 따라간다.
export function changeImpact(p: GovProject, changeId: string) {
  const g = p.governance ?? emptyGovernance();
  const c = g.changes.find((x) => x.id === changeId);
  if (!c) return null;
  const reqs = g.requirements.filter((r) => c.requirementIds.includes(r.id));
  const areas = [...new Set(reqs.flatMap((r) => r.testAreas))];
  const docIds = [...new Set(reqs.flatMap((r) => r.deliverableIds))];
  return {
    change: c,
    requirements: reqs,
    tests: p.tests.filter((t) => areas.includes(t.area)),
    deliverables: p.deliverables.filter((d) => docIds.includes(d.id)),
    unknownRequirementIds: c.requirementIds.filter((id) => !reqs.some((r) => r.id === id)),
  };
}
export function scopeDrift(p: GovProject) {
  const g = p.governance ?? emptyGovernance();
  const base = [...g.baselines].sort((a, b) => String(b.approvedOn).localeCompare(String(a.approvedOn)))[0] ?? null;
  const approved = g.changes.filter((c) => c.status === "승인" || c.status === "반영완료");
  return {
    baseline: base,
    currentScope: g.requirements.filter((r) => r.status !== "제외").length,
    scopeDelta: base ? g.requirements.filter((r) => r.status !== "제외").length - base.scopeCount : null,
    approvedDays: approved.reduce((n, c) => n + c.scheduleDays, 0),
    approvedMM: Math.round(approved.reduce((n, c) => n + c.effortMM, 0) * 10) / 10,
    pending: g.changes.filter((c) => c.status === "접수" || c.status === "영향분석"),
  };
}

// U5. 감리 대응: 필수(반드시 개선)·협의·권고, 단기(해당 단계 종료 전)·장기, 조치중·조치완료·반영불가.
export function auditSummary(p: GovProject) {
  const g = p.governance ?? emptyGovernance();
  const open = g.audits.filter((a) => a.status === "조치중");
  const unconfirmed = g.audits.filter((a) => a.status !== "조치중" && !a.confirmed);
  return {
    open,
    unconfirmed,
    overdue: p.asOf ? open.filter((a) => a.due !== null && a.due < (p.asOf as string)) : [],
    byArea: AUDIT_AREAS.map((area) => ({ area, total: g.audits.filter((a) => a.area === area).length, open: open.filter((a) => a.area === area).length })),
    critical: open.filter((a) => a.recClass === "필수"),
    rejectedMandatory: g.audits.filter((a) => a.recClass === "필수" && a.status === "반영불가"),
    shortTerm: open.filter((a) => a.term === "단기"),
  };
}

// 템플릿 기준 필수 산출물 대조
export function requiredDeliverableGaps(p: GovProject, t: MethodTemplate) {
  const names = p.deliverables.map((d) => d.name.replace(/\s/g, ""));
  return t.phases.map((phase) => ({
    phase: phase.name,
    missing: phase.requiredDeliverables.filter((d) => !names.some((n) => n.includes(d.replace(/\s/g, "")))),
    total: phase.requiredDeliverables.length,
  }));
}

