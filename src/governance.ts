// PMO 관리 대장: 공공 PMO 규정(전자정부사업관리 위탁에 관한 규정 제14조)과
// PMO 자격 방법론에서 요구하는 관리 영역 중 기존 화면에 없던 부분을 담는다.
// 모든 판정은 프로젝트의 자료 기준일(asOf)을 기준으로 하며, 근거 없는 추정을 만들지 않는다.

export const REQ_KINDS = ["기능", "비기능", "보안", "성능", "데이터"] as const;
export const REQ_STATUS = ["식별", "분석", "설계", "구현", "시험", "완료", "제외"] as const;
export const RISK_STRATEGY = ["회피", "전가", "완화", "수용"] as const;
export const RISK_STATUS = ["식별", "대응중", "종결", "이슈전환"] as const;
export const CHANGE_STATUS = ["접수", "영향분석", "승인", "반려", "반영완료"] as const;
export const DIRECTIVE_STATUS = ["미착수", "진행", "이행완료", "확인완료"] as const;
export const AUDIT_AREAS = ["사업관리", "응용시스템", "데이터베이스", "시스템구조", "보안"] as const;
export const AUDIT_VIEW = ["절차", "산출물"] as const;
export const AUDIT_SEVERITY = ["중대", "보통", "경미"] as const;
export const AUDIT_STATUS = ["지적", "조치계획", "조치완료", "확인완료"] as const;
export const PMO_TYPES = ["지원형", "통제형", "지시형"] as const;
export const MODULES = {
  trace: "요구사항 추적",
  directives: "결정·지시 이행",
  risks: "위험·변경",
  audit: "감리 대응",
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
export type Directive = {
  id: string;
  task: string;
  owner: string;
  due: string | null;
  status: (typeof DIRECTIVE_STATUS)[number];
  evidence: string;
};
export type Decision = {
  id: string;
  meeting: string;
  date: string | null;
  title: string;
  decision: string;
  directives: Directive[];
  evidence: string;
};
export type AuditFinding = {
  id: string;
  round: string;
  area: (typeof AUDIT_AREAS)[number];
  viewpoint: (typeof AUDIT_VIEW)[number];
  title: string;
  severity: (typeof AUDIT_SEVERITY)[number];
  plan: string;
  owner: string;
  due: string | null;
  status: (typeof AUDIT_STATUS)[number];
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
export type Governance = {
  requirements: Requirement[];
  risks: Risk[];
  changes: ChangeRequest[];
  decisions: Decision[];
  audits: AuditFinding[];
  baselines: Baseline[];
};
export type MethodTemplate = {
  brand: string;
  owner: string;
  pmoType: (typeof PMO_TYPES)[number];
  reportCadence: "주간" | "격주" | "월간";
  phases: { name: string; requiredDeliverables: string[] }[];
  checklist: { area: string; item: string }[];
  modules: Record<ModuleId, boolean>;
};

// 최소한의 PMO 관리 대상만 갖는 대상 프로젝트 형태. clientPMO.ts와 순환 참조를 피한다.
export type GovProject = {
  name: string;
  client: string;
  asOf: string | null;
  classification: "client" | "sample" | "reference";
  milestones: { name: string; finish: string | null; status: string; owner: string }[];
  issues: { id: string; title: string; priority: string; status: string; owner: string; due: string | null; evidence: string }[];
  tests: { area: string; total: number; passed: number; failed: number; evidence: string }[];
  deliverables: { id: string; name: string; status: string; evidence: string }[];
  governance?: Governance;
};

export const emptyGovernance = (): Governance => ({
  requirements: [],
  risks: [],
  changes: [],
  decisions: [],
  audits: [],
  baselines: [],
});

export function defaultTemplate(): MethodTemplate {
  return {
    brand: "PMO Insight",
    owner: "기본 공공 PMO 템플릿",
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
      { area: "범위", item: "RFP 요구사항이 모두 요구사항 정의서에 반영되었는가" },
      { area: "범위", item: "변경 요청은 영향 분석 후 승인 절차를 거쳤는가" },
      { area: "일정", item: "주요 마일스톤의 계획 대비 실적 차이와 원인이 기록되었는가" },
      { area: "품질", item: "요구사항마다 시험 항목이 연결되어 있는가" },
      { area: "위험", item: "위험별 대응 전략과 트리거 지표가 정의되었는가" },
      { area: "의사결정", item: "결정사항의 지시 이행 여부를 점검했는가" },
      { area: "감리", item: "감리 지적사항의 시정조치가 기한 내 확인되었는가" },
    ],
    modules: { trace: true, directives: true, risks: true, audit: true, report: true, ask: true },
  };
}

const text = (x: unknown, max = 15000): x is string => typeof x === "string" && x.length <= max;
const date = (x: unknown) =>
  x === null || (typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)));
const ids = (x: unknown) => Array.isArray(x) && x.length <= 500 && x.every((v) => text(v, 200));
const oneOf = <T extends readonly string[]>(list: T, x: unknown) => typeof x === "string" && (list as readonly string[]).includes(x);
const score = (x: unknown) => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= 5;
const num = (x: unknown) => typeof x === "number" && Number.isFinite(x) && Math.abs(x) <= 100000;
const arr = (x: unknown, max = 2000) => Array.isArray(x) && x.length <= max;
function fail(message: string): never {
  throw new Error(message);
}
function unique(list: { id: string }[], label: string) {
  const seen = new Set<string>();
  for (const x of list) {
    if (!text(x?.id, 200) || !x.id || seen.has(x.id)) fail(`${label} ID가 비었거나 중복되었습니다.`);
    seen.add(x.id);
  }
}

export function parseGovernance(input: unknown): Governance {
  const g = input as Governance;
  if (!g || !["requirements", "risks", "changes", "decisions", "audits", "baselines"].every((k) => arr((g as any)[k])))
    fail("PMO 관리 대장 형식을 확인하세요.");
  unique(g.requirements, "요구사항");
  for (const r of g.requirements)
    if (!text(r.title) || !text(r.source) || !text(r.design) || !text(r.evidence) || !oneOf(REQ_KINDS, r.kind) || !oneOf(REQ_STATUS, r.status) || !ids(r.testAreas) || !ids(r.deliverableIds))
      fail("요구사항 정보를 확인하세요.");
  unique(g.risks, "위험");
  for (const r of g.risks)
    if (!text(r.title) || !score(r.probability) || !score(r.impact) || !oneOf(RISK_STRATEGY, r.strategy) || !text(r.trigger) || !text(r.owner) || !oneOf(RISK_STATUS, r.status) || !(r.issueId === null || text(r.issueId, 200)) || !text(r.evidence))
      fail("위험 정보를 확인하세요. 발생가능성과 영향은 1~5입니다.");
  unique(g.changes, "변경 요청");
  for (const c of g.changes)
    if (!text(c.title) || !text(c.requester) || !text(c.reason) || !ids(c.requirementIds) || !num(c.scheduleDays) || !num(c.effortMM) || !oneOf(CHANGE_STATUS, c.status) || !date(c.decidedOn) || !text(c.evidence))
      fail("변경 요청 정보를 확인하세요.");
  unique(g.decisions, "의사결정");
  const directiveIds: { id: string }[] = [];
  for (const d of g.decisions) {
    if (!text(d.meeting) || !date(d.date) || !text(d.title) || !text(d.decision) || !text(d.evidence) || !arr(d.directives, 200))
      fail("의사결정 정보를 확인하세요.");
    for (const x of d.directives) {
      if (!x || !text(x.task) || !text(x.owner) || !date(x.due) || !oneOf(DIRECTIVE_STATUS, x.status) || !text(x.evidence)) fail("지시사항 정보를 확인하세요.");
      directiveIds.push(x);
    }
  }
  unique(directiveIds, "지시사항");
  unique(g.audits, "감리 지적");
  for (const a of g.audits)
    if (!text(a.round) || !oneOf(AUDIT_AREAS, a.area) || !oneOf(AUDIT_VIEW, a.viewpoint) || !text(a.title) || !oneOf(AUDIT_SEVERITY, a.severity) || !text(a.plan) || !text(a.owner) || !date(a.due) || !oneOf(AUDIT_STATUS, a.status) || !ids(a.requirementIds) || !ids(a.deliverableIds) || !text(a.evidence))
      fail("감리 지적사항 정보를 확인하세요.");
  for (const b of g.baselines)
    if (!b || !text(b.version, 50) || !date(b.approvedOn) || !Number.isInteger(b.scopeCount) || b.scopeCount < 0 || !date(b.finish) || !num(b.budgetMM) || !text(b.evidence))
      fail("기준선 정보를 확인하세요.");
  return g;
}

export function parseTemplate(input: unknown): MethodTemplate {
  const t = input as MethodTemplate;
  if (
    !t || !text(t.brand, 60) || !t.brand.trim() || !text(t.owner, 120) || !oneOf(PMO_TYPES, t.pmoType) ||
    !["주간", "격주", "월간"].includes(t.reportCadence) || !arr(t.phases, 30) || !arr(t.checklist, 300) || !t.modules ||
    !Object.keys(MODULES).every((k) => typeof (t.modules as any)[k] === "boolean")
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

// U4. 지시사항 이행: 자료 기준일보다 기한이 앞서고 이행되지 않은 지시를 기한 경과로 본다.
export function directiveStatus(p: GovProject) {
  const g = p.governance ?? emptyGovernance();
  const all = g.decisions.flatMap((d) => d.directives.map((x) => ({ ...x, decision: d })));
  const open = all.filter((x) => x.status === "미착수" || x.status === "진행");
  const overdue = p.asOf ? open.filter((x) => x.due !== null && x.due < (p.asOf as string)) : [];
  const unconfirmed = all.filter((x) => x.status === "이행완료");
  return { all, open, overdue, unconfirmed, basis: p.asOf };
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

// U5. 감리 대응
export function auditSummary(p: GovProject) {
  const g = p.governance ?? emptyGovernance();
  const open = g.audits.filter((a) => a.status !== "확인완료");
  return {
    open,
    overdue: p.asOf ? open.filter((a) => a.status !== "조치완료" && a.due !== null && a.due < (p.asOf as string)) : [],
    byArea: AUDIT_AREAS.map((area) => ({ area, total: g.audits.filter((a) => a.area === area).length, open: open.filter((a) => a.area === area).length })),
    critical: open.filter((a) => a.severity === "중대"),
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

// U6. 정기보고 자동 생성. 모든 수치에는 원천을 붙이고, 원천이 없으면 "미확인"으로 둔다.
export function periodicReport(p: GovProject, t: MethodTemplate) {
  const tr = traceability(p);
  const dv = directiveStatus(p);
  const rk = riskSummary(p);
  const au = auditSummary(p);
  const sc = scopeDrift(p);
  const total = p.tests.reduce((n, x) => n + x.total, 0);
  const passed = p.tests.reduce((n, x) => n + x.passed, 0);
  const openIssues = p.issues.filter((i) => i.status !== "완료");
  const gaps = requiredDeliverableGaps(p, t).filter((x) => x.missing.length);
  const label = { client: "실제 고객 프로젝트", sample: "시연 샘플", reference: "현장 참고자료" }[p.classification];
  const lines = [
    `# ${t.brand} ${t.reportCadence} PMO 보고 · ${p.name}`,
    `발주·관리 범위: ${p.client} · 구분: ${label} · 자료 기준일: ${p.asOf ?? "미확인"} · 방법론: ${t.owner}(${t.pmoType})`,
    "",
    "## 1. 요약",
    `- 요구사항 ${tr.total}건 중 시험 연결 ${tr.total - tr.noTest.length}건(${tr.coverage ?? "미확인"}%), 완료 ${tr.done}건`,
    `- 통합시험 ${total ? `${passed}/${total}건 통과` : "기록 없음"} · 미완료 이슈 ${openIssues.length}건(P1 ${openIssues.filter((i) => i.priority === "P1").length}건)`,
    `- 진행 중 위험 ${rk.open.length}건(높음 ${rk.high.length}건) · 미이행 지시 ${dv.open.length}건(기한 경과 ${dv.overdue.length}건)`,
    `- 감리 미종결 지적 ${au.open.length}건(중대 ${au.critical.length}건) · 결정 대기 변경 ${sc.pending.length}건`,
    "",
    "## 2. 의사결정이 필요한 사항",
    ...(sc.pending.length || rk.high.length || au.critical.length
      ? [
          ...sc.pending.map((c) => `- [변경] ${c.title}: 일정 ${c.scheduleDays}일, ${c.effortMM}M/M 영향 · 근거 ${c.evidence}`),
          ...rk.high.map((r) => `- [위험 ${riskScore(r)}점] ${r.title}: 대응 ${r.strategy} · 담당 ${r.owner || "미지정"} · 근거 ${r.evidence}`),
          ...au.critical.map((a) => `- [감리 중대] ${a.title}: ${a.status} · 기한 ${a.due ?? "미정"} · 근거 ${a.evidence}`),
        ]
      : ["- 없음"]),
    "",
    "## 3. 지시사항 이행",
    ...(dv.open.length
      ? dv.open.map((x) => `- ${dv.overdue.includes(x) ? "[기한 경과] " : ""}${x.task} · ${x.owner || "담당 미지정"} · 기한 ${x.due ?? "미정"} · ${x.status} (${x.decision.meeting} 결정: ${x.decision.title})`)
      : ["- 미이행 지시 없음"]),
    ...(dv.unconfirmed.length ? [`- PMO 확인 대기: ${dv.unconfirmed.map((x) => x.task).join(", ")}`] : []),
    "",
    "## 4. 요구사항·품질",
    ...(tr.noTest.length ? [`- 시험 미연결 요구사항: ${tr.noTest.map((x) => `${x.requirement.id} ${x.requirement.title}`).join(", ")}`] : ["- 시험 미연결 요구사항 없음"]),
    ...tr.withFailures.map((x) => `- 시험 실패 연결: ${x.requirement.id} ${x.requirement.title} (실패 ${x.failedTests}건)`),
    ...gaps.map((g) => `- ${g.phase} 단계 필수 산출물 미등록: ${g.missing.join(", ")}`),
    "",
    "## 5. 주요 이슈",
    ...(openIssues.length ? openIssues.slice(0, 10).map((i) => `- [${i.priority}/${i.status}] ${i.title} · ${i.owner || "담당 미지정"} · 근거 ${i.evidence}`) : ["- 미완료 이슈 없음"]),
    "",
    "## 6. 다음 일정",
    ...(p.milestones.filter((m) => m.status !== "완료").slice(0, 5).map((m) => `- ${m.name}: ${m.finish ?? "종료일 미정"} · ${m.status} · ${m.owner || "담당 미지정"}`) || []),
    "",
    `자료 기준일(${p.asOf ?? "미확인"})의 기록으로 작성한 초안입니다. 기한 경과는 자료 기준일과 비교한 결과이며, PMO 검토 후 확정하세요.`,
  ];
  return lines.join("\n");
}

// U7. 자연어 질의: 질문의 의도를 찾고 관리 대장에서 표로 답한다.
// 온프레미스 LLM·NL2SQL 연결 전 단계의 규칙 기반 응답기이며, 모든 답에 근거 열을 붙인다.
export type Answer = { intent: string; title: string; headers: string[]; rows: string[][]; note: string };
const INTENTS: { id: string; words: string[] }[] = [
  { id: "directive", words: ["지시", "이행", "후속", "조치사항", "결정사항"] },
  { id: "audit", words: ["감리", "지적", "시정"] },
  { id: "change", words: ["변경", "범위", "기준선", "추가 요구"] },
  { id: "trace", words: ["요구사항", "추적", "미연결", "커버"] },
  { id: "risk", words: ["위험", "리스크"] },
  { id: "test", words: ["결함", "시험", "테스트", "실패"] },
  { id: "deliverable", words: ["산출물", "문서", "검수"] },
  { id: "schedule", words: ["일정", "마일스톤", "오픈", "이행 일정"] },
  { id: "issue", words: ["이슈", "문제", "쟁점"] },
];
export const SAMPLE_QUESTIONS = [
  "기한이 지난 지시사항은?",
  "시험이 연결되지 않은 요구사항은?",
  "실패가 많은 시험 영역 상위 5개는?",
  "점수가 높은 위험은?",
  "아직 조치하지 않은 감리 지적은?",
  "결정 대기 중인 변경 요청은?",
];
export function answer(p: GovProject, question: string): Answer {
  const q = question.replace(/\s+/g, " ").trim();
  const hit = INTENTS.map((x) => ({ id: x.id, n: x.words.filter((w) => q.includes(w)).length })).sort((a, b) => b.n - a.n)[0];
  const intent = hit && hit.n > 0 ? hit.id : "summary";
  const topN = Number(q.match(/(\d+)\s*(개|건)/)?.[1]) || 10;
  const g = p.governance ?? emptyGovernance();
  const basis = `자료 기준일 ${p.asOf ?? "미확인"}`;
  switch (intent) {
    case "directive": {
      const d = directiveStatus(p);
      const list = /지난|경과|지연|늦/.test(q) ? d.overdue : d.open;
      return { intent, title: /지난|경과|지연|늦/.test(q) ? "기한이 지난 지시사항" : "미이행 지시사항", headers: ["지시", "담당", "기한", "상태", "결정 회의", "근거"], rows: list.slice(0, topN).map((x) => [x.task, x.owner || "미지정", x.due ?? "미정", x.status, x.decision.meeting, x.evidence]), note: `${basis} 기준 · 전체 미이행 ${d.open.length}건` };
    }
    case "audit": {
      const a = auditSummary(p);
      const list = /조치하지|미조치|안 한/.test(q) ? a.open.filter((x) => x.status === "지적" || x.status === "조치계획") : a.open;
      return { intent, title: "미종결 감리 지적사항", headers: ["회차", "영역", "관점", "지적", "심각도", "상태", "기한", "근거"], rows: list.slice(0, topN).map((x) => [x.round, x.area, x.viewpoint, x.title, x.severity, x.status, x.due ?? "미정", x.evidence]), note: `${basis} · 중대 ${a.critical.length}건` };
    }
    case "change": {
      const s = scopeDrift(p);
      const list = /대기|미결|승인 전/.test(q) ? s.pending : g.changes;
      return { intent, title: /대기|미결|승인 전/.test(q) ? "결정 대기 변경 요청" : "변경 요청 대장", headers: ["변경", "요청자", "상태", "일정 영향(일)", "공수(M/M)", "연결 요구사항", "근거"], rows: list.slice(0, topN).map((c) => [c.title, c.requester, c.status, String(c.scheduleDays), String(c.effortMM), c.requirementIds.join(", ") || "없음", c.evidence]), note: `승인된 변경 누적: 일정 ${s.approvedDays}일, ${s.approvedMM}M/M${s.scopeDelta === null ? "" : ` · 기준선 대비 범위 ${s.scopeDelta >= 0 ? "+" : ""}${s.scopeDelta}건`}` };
    }
    case "trace": {
      const t = traceability(p);
      const list = /미연결|연결되지|빠진|없는/.test(q) ? t.noTest : t.rows;
      return { intent, title: /미연결|연결되지|빠진|없는/.test(q) ? "시험이 연결되지 않은 요구사항" : "요구사항 추적 현황", headers: ["ID", "요구사항", "유형", "상태", "시험 영역", "산출물", "근거"], rows: list.slice(0, topN).map((x) => [x.requirement.id, x.requirement.title, x.requirement.kind, x.requirement.status, x.requirement.testAreas.join(", ") || "없음", x.docs.map((d) => `${d.name}(${d.status})`).join(", ") || "없음", x.requirement.evidence]), note: `시험 연결률 ${t.coverage ?? "미확인"}% · 요구사항 ${t.total}건` };
    }
    case "risk": {
      const r = riskSummary(p);
      return { intent, title: "진행 중 위험(점수순)", headers: ["위험", "점수", "등급", "대응", "트리거", "담당", "근거"], rows: r.open.slice(0, topN).map((x) => [x.title, String(riskScore(x)), riskLevel(x), x.strategy, x.trigger || "미정의", x.owner || "미지정", x.evidence]), note: `점수 = 발생가능성 × 영향(각 1~5) · 높음 ${r.high.length}건` };
    }
    case "test": {
      const rows = [...p.tests].sort((a, b) => b.failed - a.failed).slice(0, topN);
      return { intent, title: `실패가 많은 시험 영역 상위 ${rows.length}개`, headers: ["영역", "실패", "통과", "전체", "근거"], rows: rows.map((t) => [t.area, String(t.failed), String(t.passed), String(t.total), t.evidence]), note: `${basis} 시험 기록` };
    }
    case "deliverable": {
      const list = p.deliverables.filter((d) => d.status !== "승인");
      return { intent, title: "승인되지 않은 산출물", headers: ["산출물", "상태", "근거"], rows: list.slice(0, topN).map((d) => [d.name, d.status, d.evidence]), note: `전체 ${p.deliverables.length}건 중 승인 ${p.deliverables.length - list.length}건` };
    }
    case "schedule": {
      const list = p.milestones.filter((m) => m.status !== "완료");
      return { intent, title: "남은 마일스톤", headers: ["마일스톤", "종료일", "상태", "담당"], rows: list.slice(0, topN).map((m) => [m.name, m.finish ?? "미정", m.status, m.owner || "미지정"]), note: basis };
    }
    case "issue": {
      const list = p.issues.filter((i) => i.status !== "완료").sort((a, b) => a.priority.localeCompare(b.priority));
      return { intent, title: "미완료 이슈", headers: ["우선순위", "이슈", "담당", "기한", "상태", "근거"], rows: list.slice(0, topN).map((i) => [i.priority, i.title, i.owner || "미지정", i.due ?? "미정", i.status, i.evidence]), note: basis };
    }
    default: {
      const tr = traceability(p), dv = directiveStatus(p), rk = riskSummary(p), au = auditSummary(p);
      return { intent: "summary", title: "프로젝트 관리 요약", headers: ["항목", "값"], rows: [["요구사항 시험 연결률", `${tr.coverage ?? "미확인"}%`], ["미이행 지시", `${dv.open.length}건(기한 경과 ${dv.overdue.length})`], ["진행 중 위험", `${rk.open.length}건(높음 ${rk.high.length})`], ["미종결 감리 지적", `${au.open.length}건`], ["미완료 이슈", `${p.issues.filter((i) => i.status !== "완료").length}건`]], note: "질문에서 관리 항목을 찾지 못해 요약을 보여드립니다. 예: 지시, 감리, 변경, 요구사항, 위험, 결함, 산출물, 일정, 이슈" };
    }
  }
}
