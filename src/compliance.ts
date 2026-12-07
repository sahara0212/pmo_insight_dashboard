// 별표 5 세부업무 수행 현황, 신규 관리 항목(N1~N6), 12개 관리항목 순 정기보고(U6), 자연어 질의(U7).
// 판정은 모두 관리 대장의 기록에서 계산하며, 기록이 없으면 "기록 없음"으로 둔다.
import { VIEWS, perspectives } from "./perspectives";
import { AREAS, STAGES, standardFor, tasksFor, type Area, type FinanceTask, type LegalTask } from "./byeolpyo5";
import {
  ACTION_SOURCES, GRADES, actionStatus, auditSummary, emptyGovernance, requiredDeliverableGaps, riskLevel, riskScore,
  riskSummary, scopeDrift, traceability, type GovProject, type Governance, type Lesson, type MethodTemplate,
} from "./governance";

const gov = (p: GovProject): Governance => p.governance ?? emptyGovernance();
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);
const before = (p: GovProject, d: string | null) => !!(p.asOf && d && d < p.asOf);

// N1. 기능점수(FP) 적정성 검토: 계약·설계·종료 시점 비교와 변동률, 변동의 근거(승인된 변경).
export function fpReview(p: GovProject) {
  const g = gov(p);
  const latest = (point: string) => [...g.fp].filter((f) => f.point === point).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] ?? null;
  const contract = latest("계약"), design = latest("설계"), final = latest("종료");
  const rate = (a: typeof contract, b: typeof contract) => (a && b && a.total ? Math.round(((b.total - a.total) / a.total) * 1000) / 10 : null);
  const approvedChanges = g.changes.filter((c) => c.status === "승인" || c.status === "반영완료");
  const designRate = rate(contract, design);
  const finalRate = rate(design ?? contract, final);
  const needsBasis = [designRate, finalRate].some((r) => r !== null && Math.abs(r) > 10) && approvedChanges.length === 0;
  // 요구사항 대장의 기능 요구사항 수: FP 집계 전 후보 규모를 보는 참고치이며 FP 값이 아니다.
  const candidates = g.requirements.filter((r) => r.kind === "기능" && r.status !== "제외").length;
  return { contract, design, final, designRate, finalRate, approvedChanges, needsBasis, candidates };
}

// N2. 투입인력 계획 준수와 인력변경 적정성.
const rank = (x: string) => (GRADES as readonly string[]).indexOf(x);
export function staffingReview(p: GovProject) {
  const g = gov(p);
  const active = g.staff.filter((s) => s.status !== "예정");
  const plan = active.reduce((n, s) => n + s.planMM, 0);
  const actual = active.reduce((n, s) => n + s.actualMM, 0);
  return {
    total: g.staff.length,
    gradeShort: g.staff.filter((s) => s.status !== "철수" && rank(s.grade) < rank(s.reqGrade)),
    replaced: g.staff.filter((s) => s.status === "교체"),
    unapproved: g.staff.filter((s) => s.status === "교체" && s.approval !== "승인"),
    planMM: Math.round(plan * 10) / 10,
    actualMM: Math.round(actual * 10) / 10,
    rate: pct(actual, plan),
    underInput: active.filter((s) => s.planMM > 0 && s.actualMM < s.planMM * 0.9),
  };
}

// 금융 프로필: M/M 기준 사업 관리. 역할별 계획 대비 실적과 단가 기반 사업비.
export function mmReview(p: GovProject) {
  const g = gov(p);
  const roles = [...new Set(g.staff.map((s) => s.role))].map((role) => {
    const xs = g.staff.filter((s) => s.role === role);
    const plan = xs.reduce((n, s) => n + s.planMM, 0), actual = xs.reduce((n, s) => n + s.actualMM, 0);
    return { role, planMM: Math.round(plan * 10) / 10, actualMM: Math.round(actual * 10) / 10, rate: pct(actual, plan), cost: Math.round(xs.reduce((n, s) => n + s.actualMM * s.rate, 0)) };
  });
  const planMM = Math.round(g.staff.reduce((n, s) => n + s.planMM, 0) * 10) / 10;
  const actualMM = Math.round(g.staff.reduce((n, s) => n + s.actualMM, 0) * 10) / 10;
  const changeMM = Math.round(g.changes.filter((c) => c.status === "승인" || c.status === "반영완료").reduce((n, c) => n + c.effortMM, 0) * 10) / 10;
  return {
    roles,
    planMM,
    actualMM,
    changeMM,
    rate: pct(actualMM, planMM),
    planCost: Math.round(g.staff.reduce((n, s) => n + s.planMM * s.rate, 0)),
    actualCost: Math.round(g.staff.reduce((n, s) => n + s.actualMM * s.rate, 0)),
    noRate: g.staff.filter((s) => !s.rate).length,
    over: roles.filter((r) => r.rate !== null && r.rate > 110),
  };
}

// N3. 하도급·조달 계획 대비 이행.
export function subcontractReview(p: GovProject, t: MethodTemplate) {
  const g = gov(p);
  const planned = Math.round(g.subcontracts.reduce((n, s) => n + s.plannedRatio, 0) * 10) / 10;
  const actual = Math.round(g.subcontracts.reduce((n, s) => n + s.actualRatio, 0) * 10) / 10;
  return {
    total: g.subcontracts.length,
    plannedRatio: planned,
    actualRatio: actual,
    limit: t.subcontractLimit,
    overLimit: actual > t.subcontractLimit,
    unapproved: g.subcontracts.filter((s) => s.approval === "미승인"),
    overPlan: g.subcontracts.filter((s) => s.actualAmount > s.plannedAmount || s.actualRatio > s.plannedRatio),
  };
}

// N4. 보안·개인정보 관리계획 이행 점검과 보안약점 진단 추적.
export function securityReview(p: GovProject) {
  const g = gov(p);
  const applicable = g.security.filter((s) => s.status !== "해당없음");
  const found = g.scans.reduce((n, s) => n + s.found, 0);
  const fixed = g.scans.reduce((n, s) => n + s.fixed, 0);
  return {
    total: applicable.length,
    done: applicable.filter((s) => s.status === "이행").length,
    weak: applicable.filter((s) => s.status === "미흡"),
    unchecked: applicable.filter((s) => s.status === "미점검"),
    rate: pct(applicable.filter((s) => s.status === "이행").length, applicable.length),
    byCategory: (["보안", "개인정보"] as const).map((c) => ({ category: c, total: applicable.filter((s) => s.category === c).length, weak: applicable.filter((s) => s.category === c && s.status !== "이행").length })),
    found,
    fixed,
    openWeakness: found - fixed,
  };
}

// N5. 교훈·지식화: 다음 사업의 템플릿 점검표로 환류한다.
export function lessonsReview(p: GovProject) {
  const g = gov(p);
  return {
    total: g.lessons.length,
    byKind: (["교훈", "방법론", "위험·쟁점"] as const).map((k) => ({ kind: k, n: g.lessons.filter((l) => l.kind === k).length })),
    reusable: g.lessons.filter((l) => l.reusable),
  };
}
export function lessonsToTemplate(t: MethodTemplate, lessons: Lesson[]): MethodTemplate {
  const items = lessons.filter((l) => l.reusable).map((l) => ({ area: `교훈(${l.kind})`, item: `${l.title}: ${l.detail}`.slice(0, 500) }));
  const seen = new Set(t.checklist.map((c) => c.item));
  return { ...t, checklist: [...t.checklist, ...items.filter((i) => !seen.has(i.item))] };
}

// N6. 이해관계자 영향도와 의견 반영, 변화관리 활동.
export function stakeholderReview(p: GovProject) {
  const g = gov(p);
  const opinions = g.stakeholders.flatMap((s) => s.opinions.map((o) => ({ ...o, stakeholder: s })));
  const acts = g.changeActivities;
  return {
    total: g.stakeholders.length,
    keyPlayers: g.stakeholders.filter((s) => s.influence >= 4 && s.interest >= 4),
    concerned: g.stakeholders.filter((s) => s.influence >= 4 && s.stance === "우려"),
    opinions,
    pending: opinions.filter((o) => o.status === "검토중"),
    rejectedNoReason: opinions.filter((o) => o.status === "미반영" && !o.reason.trim()),
    reflectRate: pct(opinions.filter((o) => o.status === "반영").length, opinions.length),
    activities: acts,
    lateActivities: acts.filter((a) => a.status !== "완료" && before(p, a.due)),
  };
}

// 성과지표: 기획(목표 수립) → 집행(단계별 평가) → 사후관리(달성 평가)
export function kpiReview(p: GovProject) {
  const g = gov(p);
  const rows = g.kpis.map((k) => ({
    kpi: k,
    achieved: k.actual === null ? null : k.higherIsBetter ? k.actual >= k.target : k.actual <= k.target,
  }));
  return { rows, measured: rows.filter((r) => r.achieved !== null).length, missed: rows.filter((r) => r.achieved === false) };
}

// 별표 5 세부업무 수행 현황. 운영자 기록(taskRecords)이 있으면 우선하고, 없으면 관리 대장에서 판정한다.
export const TASK_STATES = ["수행", "일부", "기록 없음", "점검 필요", "제외"] as const;
export type TaskState = (typeof TASK_STATES)[number];
type Verdict = [TaskState, string];
type Ctx = ReturnType<typeof context>;
function context(p: GovProject, t: MethodTemplate) {
  return {
    p, t, g: gov(p), tr: traceability(p), ac: actionStatus(p), rk: riskSummary(p), sc: scopeDrift(p), au: auditSummary(p),
    fp: fpReview(p), st: staffingReview(p), sub: subcontractReview(p, t), sec: securityReview(p), ls: lessonsReview(p),
    sh: stakeholderReview(p), kp: kpiReview(p), mm: mmReview(p),
  };
}
const has = (n: number, yes: string, none = "관련 기록 없음"): Verdict => (n > 0 ? ["수행", yes] : ["기록 없음", none]);
const doc = (c: Ctx, word: string) => c.p.deliverables.find((d) => d.name.replace(/\s/g, "").includes(word));
// 조치 지시 세부업무: 관리 대상이 있고, 점검 결과 문제가 있으면 조치 지시가 있어야 "수행"이다.
function directive(c: Ctx, taskId: string, subjects: number, problems: number, label: string): Verdict {
  if (!subjects) return ["기록 없음", `${label} 기록 없음`];
  const acts = c.g.actions.filter((a) => a.taskId === taskId);
  if (problems && !acts.length) return ["점검 필요", `${label} 문제 ${problems}건, 조치 지시 없음`];
  const open = acts.filter((a) => a.status === "미착수" || a.status === "진행").length;
  return problems || acts.length ? [open ? "일부" : "수행", `문제 ${problems}건 · 조치 지시 ${acts.length}건(미이행 ${open})`] : ["수행", `${label} ${subjects}건 점검, 문제 없음`];
}
const RULES: Record<string, (c: Ctx, tid: string) => Verdict> = {
  MM: (c, tid) => { if (!c.mm.planMM) return ["기록 없음", "M/M 계획 없음"]; const [st, d] = directive(c, tid, c.mm.roles.length, c.mm.over.length, "역할별 M/M"); return [st, `M/M 실적 ${c.mm.actualMM}/${c.mm.planMM}(${c.mm.rate}%)${c.mm.over.length ? ` · 110% 초과 ${c.mm.over.map((r) => r.role).join(", ")}` : ""} · ${d}`]; },
  "P-PRF-1": (c, tid) => has(c.g.kpis.filter((k) => k.stage === "기획").length, "기획 단계 사업목표·지표 등록"),
  "P-PRF-2": (c, tid) => has(c.g.kpis.filter((k) => k.target !== null).length, `성과지표 ${c.g.kpis.length}건에 목표치 설정`),
  "E-INT-1": (c, tid) => { const d = doc(c, "사업수행계획서"); return d ? [d.status === "승인" ? "수행" : "일부", `사업수행계획서 ${d.status}`] : ["기록 없음", "사업수행계획서 미등록"]; },
  "E-INT-2": (c, tid) => has(c.p.milestones.length, `마일스톤 ${c.p.milestones.length}건 · 이슈 ${c.p.issues.length}건 모니터링`),
  "E-INT-3": (c, tid) => { const n = c.g.changes.length; const done = c.g.changes.filter((x) => x.status !== "접수").length; return n ? [done === n ? "수행" : "일부", `변경 요청 ${n}건 중 영향분석 이상 ${done}건`] : ["기록 없음", "변경 요청 없음"]; },
  "E-INT-4": (c, tid) => (c.fp.final ? ["수행", `계약→설계 ${c.fp.designRate ?? "—"}%, 설계→종료 ${c.fp.finalRate ?? "—"}%`] : c.fp.design ? [c.fp.needsBasis ? "점검 필요" : "일부", `설계 시점 FP ${c.fp.design.total} · 변동률 ${c.fp.designRate ?? "—"}%${c.fp.needsBasis ? " · 변동 근거(승인 변경) 없음" : ""}`] : ["기록 없음", "설계·종료 시점 FP 기록 없음"]),
  "E-INT-5": (c, tid) => { const n = c.p.deliverables.length; const ok = c.p.deliverables.filter((d) => d.status === "승인").length; return n ? [ok === n ? "수행" : "일부", `산출물 ${n}건 중 승인 ${ok}건`] : ["기록 없음", "산출물 미등록"]; },
  "E-INT-6": (c, tid) => has(c.g.lessons.filter((l) => l.kind === "교훈").length, `단계별 교훈 ${c.g.lessons.filter((l) => l.kind === "교훈").length}건`),
  "E-INT-7": (c, tid) => has(c.g.lessons.filter((l) => l.kind === "방법론").length, `방법론 지식화 ${c.g.lessons.filter((l) => l.kind === "방법론").length}건`),
  "E-INT-8": (c, tid) => has(c.g.lessons.filter((l) => l.kind === "위험·쟁점").length, `위험·쟁점 지식화 ${c.g.lessons.filter((l) => l.kind === "위험·쟁점").length}건`),
  "E-STK-1": (c, tid) => has(c.sh.total, `이해관계자 ${c.sh.total}명 · 핵심 ${c.sh.keyPlayers.length}명`),
  "E-STK-2": (c, tid) => directive(c, tid, c.sh.opinions.length, c.sh.pending.length + c.sh.rejectedNoReason.length, "이해관계자 의견"),
  "E-SCP-1": (c, tid) => (c.sc.baseline ? ["수행", `기준선 ${c.sc.baseline.version} · 범위 ${c.sc.scopeDelta === null ? "—" : c.sc.scopeDelta >= 0 ? `+${c.sc.scopeDelta}` : c.sc.scopeDelta}건`] : c.g.requirements.length ? ["일부", "요구사항은 있으나 범위 기준선 없음"] : ["기록 없음", "범위 기준선·요구사항 없음"]),
  "E-SCP-2": (c, tid) => (c.tr.total ? [c.tr.noTest.length ? "일부" : "수행", `요구사항 ${c.tr.total}건 · 시험 연결률 ${c.tr.coverage}%`] : ["기록 없음", "요구사항 없음"]),
  "E-SCP-3": (c, tid) => { const undecided = c.sc.pending.length; return c.g.changes.length ? [undecided ? "일부" : "수행", `변경 ${c.g.changes.length}건 · 결정 대기 ${undecided}건`] : ["기록 없음", "변경 요청 없음"]; },
  "E-RES-1": (c, tid) => has(c.st.total, `투입인력 ${c.st.total}명 · 계획 ${c.st.planMM}M/M`),
  "E-RES-2": (c, tid) => directive(c, tid, c.st.total, c.st.underInput.length + c.st.gradeShort.length, "투입인력"),
  "E-RES-3": (c, tid) => directive(c, tid, c.st.replaced.length, c.st.unapproved.length, "인력 변경"),
  "E-SCH-1": (c, tid) => has(c.p.milestones.length, `마일스톤 ${c.p.milestones.length}건`),
  "E-SCH-2": (c, tid) => { const late = c.p.milestones.filter((m) => m.status !== "완료" && before(c.p, m.finish)).length; return directive(c, tid, c.p.milestones.length, late, "마일스톤"); },
  "E-SCH-3": (c, tid) => { const n = c.g.changes.filter((x) => x.scheduleDays > 0).length; return n ? [c.g.changes.filter((x) => x.scheduleDays > 0 && x.status === "접수").length ? "일부" : "수행", `일정 영향 변경 ${n}건 검토`] : ["기록 없음", "일정변경 요청 없음"]; },
  "E-RSK-1": (c, tid) => has(c.g.risks.length, "위험 관리 기준(점수=발생×영향, 트리거) 적용"),
  "E-RSK-2": (c, tid) => has(c.g.risks.length, `위험 ${c.g.risks.length}건 식별 · 높음 ${c.rk.high.length}건`),
  "E-RSK-3": (c, tid) => (c.g.risks.length ? [c.rk.noTrigger.length ? "일부" : "수행", `대응 전략 정의 · 트리거 미정의 ${c.rk.noTrigger.length}건`] : ["기록 없음", "위험 없음"]),
  "E-RSK-4": (c, tid) => directive(c, tid, c.rk.open.length, c.rk.high.length, "진행 중 위험"),
  "E-QLT-1": (c, tid) => { const d = doc(c, "시험계획서"); return d ? [d.status === "승인" ? "수행" : "일부", `시험 계획서 ${d.status}`] : c.p.tests.length ? ["일부", "시험 기록은 있으나 시험 계획서 미등록"] : ["기록 없음", "시험 계획 없음"]; },
  "E-QLT-2": (c, tid) => (c.t.phases.length ? ["수행", `${c.t.owner} · ${c.t.phases.length}단계 필수 산출물 대조`] : ["기록 없음", "방법론 단계 없음"]),
  "E-QLT-3": (c, tid) => directive(c, tid, c.p.tests.length + c.g.audits.length, c.p.tests.filter((x) => x.failed > 0).length + c.au.critical.length, "시험·감리"),
  "E-PRF-1": (c, tid) => has(c.g.kpis.length, `성과지표 ${c.g.kpis.length}건`),
  "E-PRF-2": (c, tid) => { const n = c.g.kpis.filter((k) => k.stage === "집행").length; return n ? [c.kp.rows.some((r) => r.kpi.stage === "집행" && r.achieved === null) ? "일부" : "수행", `집행 단계 지표 ${n}건 평가`] : ["기록 없음", "집행 단계 지표 없음"]; },
  "E-PRC-1": (c, tid) => has(c.sub.total, `하도급 ${c.sub.total}건 · 계획 비율 ${c.sub.plannedRatio}%`),
  "E-PRC-2": (c, tid) => directive(c, tid, c.sub.total, c.sub.unapproved.length + c.sub.overPlan.length + (c.sub.overLimit ? 1 : 0), "하도급"),
  "E-COM-1": (c, tid) => ["수행", `${c.t.reportCadence} 보고 주기 · ${c.t.pmoType} PMO`],
  "E-COM-2": (c, tid) => (c.p.asOf ? ["수행", `${c.t.reportCadence} 보고 자동 생성(자료 기준일 ${c.p.asOf})`] : ["일부", "자료 기준일 없음"]),
  "E-COM-3": (c, tid) => has(c.g.decisions.length, `결정 ${c.g.decisions.length}건 · 조치 지시 ${c.g.actions.filter((a) => a.source.kind === "decision").length}건`),
  "E-CHG-1": (c, tid) => has(c.g.changeActivities.length, `변화관리 활동 ${c.g.changeActivities.length}건`),
  "E-CHG-2": (c, tid) => directive(c, tid, c.g.changeActivities.length, c.sh.lateActivities.length, "변화관리 활동"),
  "E-SEC-1": (c, tid) => has(c.sec.total, `관리계획 점검 항목 ${c.sec.total}건`),
  "E-SEC-2": (c, tid) => directive(c, tid, c.sec.total + c.g.scans.length, c.sec.weak.length + c.sec.unchecked.length + (c.sec.openWeakness > 0 ? 1 : 0), "보안·개인정보 점검"),
  "A-INT-2": (c, tid) => { const n = c.p.deliverables.filter((d) => d.status === "승인").length; return n ? ["일부", `승인 산출물 ${n}건 관리`] : ["기록 없음", "승인 산출물 없음"]; },
  "A-CHG-1": (c, tid) => has(c.g.changeActivities.filter((a) => a.stage === "사후관리" && a.kind === "변화관리").length, "사후관리 변화관리 활동"),
  "A-CHG-2": (c, tid) => has(c.g.changeActivities.filter((a) => a.kind !== "변화관리").length, `교육·홍보 ${c.g.changeActivities.filter((a) => a.kind !== "변화관리").length}건`),
  "A-PRF-1": (c, tid) => { const rows = c.kp.rows.filter((r) => r.kpi.stage === "사후관리"); return rows.length ? [rows.every((r) => r.achieved !== null) ? "수행" : "일부", `사후 지표 ${rows.length}건 · 미달 ${rows.filter((r) => r.achieved === false).length}건`] : ["기록 없음", "사후관리 지표 없음"]; },
};

export type TaskRow = { task: LegalTask; state: TaskState; detail: string; by: "기록" | "자동" | "템플릿"; openActions: number };
export function legalCoverage(p: GovProject, t: MethodTemplate) {
  const c = context(p, t);
  const records = new Map(c.g.taskRecords.map((r) => [r.taskId, r]));
  const rows: TaskRow[] = tasksFor(p.domain).map((task) => {
    const openActions = c.ac.open.filter((a) => a.taskId === task.id).length;
    if (t.excludedTasks.includes(task.id)) return { task, state: "제외", detail: "발주기관 조정으로 제외(제14조제2항)", by: "템플릿", openActions };
    const r = records.get(task.id);
    if (r) return { task, state: r.status === "수행" ? "수행" : r.status === "진행" ? "일부" : "제외", detail: `${r.date ?? "일자 미상"} · ${r.evidence}`, by: "기록", openActions };
    const rule = (task as FinanceTask).ruleOf !== undefined ? (task as FinanceTask).ruleOf : task.id;
    const [state, detail] = (rule && RULES[rule]?.(c, task.id)) || (["기록 없음", "수행 기록을 등록하세요"] as Verdict);
    return { task, state, detail, by: "자동", openActions };
  });
  const count = (s: TaskState) => rows.filter((r) => r.state === s).length;
  const applicable = rows.length - count("제외");
  return {
    rows,
    total: rows.length,
    applicable,
    done: count("수행"),
    partial: count("일부"),
    none: count("기록 없음"),
    attention: count("점검 필요"),
    excluded: count("제외"),
    rate: pct(count("수행"), applicable),
    byStage: STAGES.map((stage) => ({ stage, rows: rows.filter((r) => r.task.stage === stage) })),
  };
}

// U6. 정기보고: 집행단계 12개 관리항목 순서로 쓰고, 항목마다 미이행 조치 지시 건수를 붙인다.
export function periodicReport(p: GovProject, t: MethodTemplate) {
  const c = context(p, t);
  const lc = legalCoverage(p, t);
  const pv = perspectives(p, t);
  const label = { client: "실제 고객 프로젝트", sample: "시연 샘플", reference: "현장 참고자료" }[p.classification];
  const total = p.tests.reduce((n, x) => n + x.total, 0);
  const passed = p.tests.reduce((n, x) => n + x.passed, 0);
  const openIssues = p.issues.filter((i) => i.status !== "완료");
  const gaps = requiredDeliverableGaps(p, t).filter((x) => x.missing.length);
  const late = p.milestones.filter((m) => m.status !== "완료" && before(p, m.finish));
  const area = (a: Area) => c.ac.byArea.find((x) => x.area === a)!;
  const actionLines = (a: Area) => c.ac.open.filter((x) => x.area === a).map((x) => `  - ${c.ac.overdue.includes(x) ? "[기한 경과] " : ""}${x.task} · ${x.owner || "담당 미지정"} · 기한 ${x.due ?? "미정"} · ${x.status} (${ACTION_SOURCES[x.source.kind]}: ${x.basis})`);
  const body: Record<Area, string[]> = {
    통합관리: [
      `- 이슈 미완료 ${openIssues.length}건(P1 ${openIssues.filter((i) => i.priority === "P1").length}건) · 산출물 ${p.deliverables.length}건 중 승인 ${p.deliverables.filter((d) => d.status === "승인").length}건`,
      ...openIssues.filter((i) => i.priority === "P1").map((i) => `- [P1] ${i.title} · ${i.owner || "담당 미지정"} · 근거 ${i.evidence}`),
      p.domain === "finance"
        ? `- 투입공수: 실적 ${c.mm.actualMM}/${c.mm.planMM}M/M(${c.mm.rate ?? "—"}%) · 승인 변경 +${c.mm.changeMM}M/M${c.mm.planCost ? ` · 사업비 ${c.mm.actualCost}/${c.mm.planCost}만원` : ""}${c.mm.over.length ? ` · 110% 초과 역할: ${c.mm.over.map((r) => r.role).join(", ")}` : ""}`
        : `- 기능점수: 계약 ${c.fp.contract?.total ?? "—"} → 설계 ${c.fp.design?.total ?? "—"}(${c.fp.designRate ?? "—"}%) → 종료 ${c.fp.final?.total ?? "—"}${c.fp.needsBasis ? " · 10% 넘는 변동에 승인 변경 근거 없음" : ""}`,
      `- 교훈·지식화 ${c.ls.total}건(다음 사업 환류 ${c.ls.reusable.length}건)`,
    ],
    이해관계자관리: [`- 이해관계자 ${c.sh.total}명 · 고영향 우려 ${c.sh.concerned.length}명 · 의견 반영률 ${c.sh.reflectRate ?? "—"}% · 검토 중 ${c.sh.pending.length}건`],
    범위관리: [
      `- 요구사항 ${c.tr.total}건 · 시험 연결률 ${c.tr.coverage ?? "미확인"}% · 기준선 대비 ${c.sc.scopeDelta === null ? "—" : `${c.sc.scopeDelta >= 0 ? "+" : ""}${c.sc.scopeDelta}건`}`,
      ...c.sc.pending.map((x) => `- [변경 결정 대기] ${x.title}: 일정 ${x.scheduleDays}일, ${x.effortMM}M/M · 근거 ${x.evidence}`),
      ...(c.tr.noTest.length ? [`- 시험 미연결: ${c.tr.noTest.map((x) => `${x.requirement.id} ${x.requirement.title}`).join(", ")}`] : []),
    ],
    자원관리: [`- 투입 ${c.st.actualMM}/${c.st.planMM}M/M(${c.st.rate ?? "—"}%) · 등급 미달 ${c.st.gradeShort.length}명 · 미승인 교체 ${c.st.unapproved.length}건`],
    일정관리: [
      ...(late.length ? late.map((m) => `- [지연] ${m.name}: 계획 ${m.finish} · ${m.status} · ${m.owner || "담당 미지정"}`) : ["- 자료 기준일 기준 지연 마일스톤 없음"]),
      ...p.milestones.filter((m) => m.status !== "완료" && !late.includes(m)).slice(0, 3).map((m) => `- 예정 ${m.name}: ${m.finish ?? "종료일 미정"}`),
    ],
    위험관리: [
      `- 진행 중 위험 ${c.rk.open.length}건(높음 ${c.rk.high.length}건) · 트리거 미정의 ${c.rk.noTrigger.length}건`,
      ...c.rk.high.map((r) => `- [위험 ${riskScore(r)}점] ${r.title}: 대응 ${r.strategy} · 담당 ${r.owner || "미지정"} · 근거 ${r.evidence}`),
    ],
    품질관리: [
      `- 통합시험 ${total ? `${passed}/${total}건 통과` : "기록 없음"} · 감리 조치중 ${c.au.open.length}건(필수 ${c.au.critical.length}건) · 감리 확인 대기 ${c.au.unconfirmed.length}건`,
      ...c.au.critical.map((a) => `- [감리 필수·${a.term}] ${a.title}: 기한 ${a.due ?? "미정"} · 근거 ${a.evidence}`),
      ...c.au.rejectedMandatory.map((a) => `- [감리 필수 반영불가] ${a.title}: 발주기관 협의 필요`),
      ...gaps.map((x) => `- ${x.phase} 단계 필수 산출물 미등록: ${x.missing.join(", ")}`),
    ],
    성과관리: [`- 성과지표 ${c.g.kpis.length}건 · 측정 ${c.kp.measured}건 · 미달 ${c.kp.missed.length}건`, ...c.kp.missed.map((r) => `- [미달] ${r.kpi.name}: 목표 ${r.kpi.target}${r.kpi.unit}, 실적 ${r.kpi.actual}${r.kpi.unit}`)],
    조달관리: [`- 하도급 ${c.sub.total}건 · 실제 비율 ${c.sub.actualRatio}%(한도 ${c.sub.limit}%) · 미승인 ${c.sub.unapproved.length}건 · 계획 초과 ${c.sub.overPlan.length}건${c.sub.overLimit ? " · 한도 초과" : ""}`],
    의사소통관리: [`- 결정 ${c.g.decisions.length}건 · ${t.reportCadence} 보고`, ...c.g.decisions.slice(0, 3).map((d) => `- ${d.date ?? "일자 미상"} ${d.meeting}: ${d.title}`)],
    변화관리: [`- 변화관리·교육·홍보 활동 ${c.g.changeActivities.length}건 · 지연 ${c.sh.lateActivities.length}건`],
    보안관리: [`- 관리계획 이행 ${c.sec.done}/${c.sec.total}건(${c.sec.rate ?? "—"}%) · 미흡 ${c.sec.weak.length}건 · 미점검 ${c.sec.unchecked.length}건 · 보안약점 미조치 ${c.sec.openWeakness}건`],
  };
  const lines = [
    `# ${t.brand} ${t.reportCadence} PMO 보고 · ${p.name}`,
    `발주·관리 범위: ${p.client} · 구분: ${label} · 자료 기준일: ${p.asOf ?? "미확인"} · 방법론: ${t.owner}(${t.pmoType})`,
    "",
    "## 0. 요약",
    `- 관리 기준: ${standardFor(p.domain)}`,
    `- 세부업무 ${lc.applicable}개 중 수행 ${lc.done} · 일부 ${lc.partial} · 점검 필요 ${lc.attention} · 기록 없음 ${lc.none}${lc.excluded ? ` · 제외 ${lc.excluded}` : ""}`,
    `- 조치 지시 미이행 ${c.ac.open.length}건(기한 경과 ${c.ac.overdue.length}건) · PMO 확인 대기 ${c.ac.unconfirmed.length}건`,
    "",
    "## 관점별 과부족",
    ...pv.views.flatMap((v) => [
      `- ${VIEWS[v.view].label}: 부족 ${v.short} · 과다 ${v.over}(높음 ${v.high})`,
      ...v.findings.filter((f) => f.severity !== "낮음").map((f) => `  - [${f.type}·${f.severity}] ${f.title}: ${f.metric} · 근거 ${f.evidence}`),
    ]),
    "",
    ...AREAS.flatMap((a, i) => {
      const x = area(a);
      const tasks = lc.rows.filter((r) => r.task.stage === "집행" && r.task.area === a && r.state !== "제외");
      return [
        `## ${i + 1}. ${a} · 미이행 조치 지시 ${x.open}건${x.overdue ? `(기한 경과 ${x.overdue})` : ""}`,
        `- 세부업무: ${tasks.map((r) => `${r.task.id} ${r.state}`).join(", ") || "제외"}`,
        ...body[a],
        ...actionLines(a),
        "",
      ];
    }),
    `${standardFor(p.domain)}의 집행단계 관리항목 순서로 작성한 초안입니다. 기한 경과는 자료 기준일(${p.asOf ?? "미확인"})과 비교한 결과이며, PMO 검토 후 확정하세요.`,
  ];
  return lines.join("\n");
}

// U7. 자연어 질의: 질문의 의도를 찾고 관리 대장에서 표로 답한다.
// 온프레미스 LLM·NL2SQL 연결 전 단계의 규칙 기반 응답기이며, 모든 답에 근거 열을 붙인다.
export type Answer = { intent: string; title: string; headers: string[]; rows: string[][]; note: string };
const INTENTS: { id: string; words: string[] }[] = [
  { id: "view", words: ["발주사", "고객사", "수행사", "위원회", "스티어링", "과부족", "관점"] },
  { id: "legal", words: ["별표", "세부업무", "법정", "규정", "50개"] },
  { id: "directive", words: ["지시", "이행", "후속", "조치사항", "결정사항"] },
  { id: "audit", words: ["감리", "지적", "시정", "개선권고"] },
  { id: "fp", words: ["기능점수", "FP", "fp"] },
  { id: "mm", words: ["M/M", "MM", "공수", "맨먼스", "사업비", "단가"] },
  { id: "staff", words: ["인력", "투입", "교체", "등급"] },
  { id: "sub", words: ["하도급", "조달", "외주"] },
  { id: "security", words: ["보안", "개인정보", "보안약점", "취약"] },
  { id: "stakeholder", words: ["이해관계자", "의견", "변화관리", "교육", "홍보"] },
  { id: "lesson", words: ["교훈", "지식화", "노하우"] },
  { id: "change", words: ["변경", "범위", "기준선", "추가 요구"] },
  { id: "trace", words: ["요구사항", "추적", "미연결", "커버"] },
  { id: "risk", words: ["위험", "리스크"] },
  { id: "test", words: ["결함", "시험", "테스트", "실패"] },
  { id: "deliverable", words: ["산출물", "문서", "검수"] },
  { id: "schedule", words: ["일정", "마일스톤", "오픈", "지연"] },
  { id: "issue", words: ["이슈", "문제", "쟁점"] },
];
export const SAMPLE_QUESTIONS = [
  "발주사가 제때 못 하고 있는 것은?",
  "수행사 관점의 과부족은?",
  "별표 5 세부업무 중 점검이 필요한 것은?",
  "기한이 지난 조치 지시는?",
  "필수 개선권고 중 조치 중인 감리 지적은?",
  "기능점수 변동률은?",
  "승인받지 않은 인력 교체는?",
  "보안 점검에서 미흡한 항목은?",
  "시험이 연결되지 않은 요구사항은?",
  "점수가 높은 위험은?",
];
export function answer(p: GovProject, question: string, t?: MethodTemplate): Answer {
  const q = question.replace(/\s+/g, " ").trim();
  const hit = INTENTS.map((x) => ({ id: x.id, n: x.words.filter((w) => q.includes(w)).length })).sort((a, b) => b.n - a.n)[0];
  const intent = hit && hit.n > 0 ? hit.id : "summary";
  const topN = Number(q.match(/(\d+)\s*(개|건)/)?.[1]) || 10;
  const g = gov(p);
  const basis = `자료 기준일 ${p.asOf ?? "미확인"}`;
  const tpl = t ?? ({ excludedTasks: [], subcontractLimit: 50, phases: [], owner: "기본", reportCadence: "주간", pmoType: "통제형", clientKeywords: [], responseDays: 5 } as unknown as MethodTemplate);
  switch (intent) {
    case "view": {
      const pv = perspectives(p, tpl);
      const view = /수행사/.test(q) ? "vendor" : /위원회|스티어링/.test(q) ? "steerco" : /발주사|고객사/.test(q) ? "client" : null;
      const list = pv.findings.filter((f) => !view || f.view === view);
      return { intent, title: view ? `${VIEWS[view].label} 관점 과부족` : "관점별 과부족", headers: ["관점", "구분", "심각도", "항목", "지표", "근거"], rows: list.slice(0, Math.max(topN, 12)).map((f) => [VIEWS[f.view].label, f.type, f.severity, f.title, f.metric, f.evidence]), note: `${basis} · WBS·티켓·보고서 연동 데이터와 관리 대장 기준` };
    }
    case "legal": {
      const lc = legalCoverage(p, tpl);
      const list = /점검|필요|미흡|안 한|없는/.test(q) ? lc.rows.filter((r) => r.state === "점검 필요" || r.state === "기록 없음") : lc.rows;
      return { intent, title: /점검|필요|미흡|안 한|없는/.test(q) ? "점검이 필요하거나 기록이 없는 세부업무" : `${p.domain === "finance" ? "금융 관리 기준" : "별표 5"} 세부업무 수행 현황`, headers: ["번호", "단계", "관리항목", "세부업무", "판정", "근거"], rows: list.slice(0, Math.max(topN, 15)).map((r) => [r.task.id, r.task.stage, r.task.area, r.task.title, r.state, r.detail]), note: `${standardFor(p.domain)} · 수행 ${lc.done}/${lc.applicable}` };
    }
    case "directive": {
      const d = actionStatus(p);
      const list = /지난|경과|지연|늦/.test(q) ? d.overdue : d.open;
      return { intent, title: /지난|경과|지연|늦/.test(q) ? "기한이 지난 조치 지시" : "미이행 조치 지시", headers: ["관리항목", "지시", "출처", "담당", "기한", "상태", "근거"], rows: list.slice(0, topN).map((x) => [x.area, x.task, `${ACTION_SOURCES[x.source.kind]}: ${x.basis}`, x.owner || "미지정", x.due ?? "미정", x.status, x.evidence]), note: `${basis} 기준 · 전체 미이행 ${d.open.length}건` };
    }
    case "audit": {
      const a = auditSummary(p);
      const list = /필수/.test(q) ? a.critical : a.open;
      return { intent, title: /필수/.test(q) ? "필수 개선권고 중 조치 중인 지적" : "조치 중인 감리 지적사항", headers: ["회차", "감리시점", "영역", "지적", "권고", "개선시점", "기한", "근거"], rows: list.slice(0, topN).map((x) => [x.round, x.stage, x.area, x.title, x.recClass, x.term, x.due ?? "미정", x.evidence]), note: `${basis} · 필수 ${a.critical.length}건 · 확인 대기 ${a.unconfirmed.length}건` };
    }
    case "fp": {
      const f = fpReview(p);
      return { intent, title: "기능점수 시점별 비교", headers: ["시점", "일자", "FP", "산정 방식", "근거"], rows: g.fp.map((x) => [x.point, x.date ?? "미상", String(x.total), x.method, x.evidence]), note: `계약→설계 ${f.designRate ?? "—"}% · 설계→종료 ${f.finalRate ?? "—"}% · 승인 변경 ${f.approvedChanges.length}건${f.needsBasis ? " · 10% 넘는 변동의 근거 확인 필요" : ""}` };
    }
    case "mm": {
      const m = mmReview(p);
      return { intent, title: "역할별 M/M 계획 대비 실적", headers: ["역할", "계획 M/M", "실적 M/M", "실적률", "실적 사업비(만원)"], rows: m.roles.slice(0, topN).map((r) => [r.role, String(r.planMM), String(r.actualMM), `${r.rate ?? "—"}%`, r.cost ? String(r.cost) : "단가 미입력"]), note: `전체 ${m.actualMM}/${m.planMM}M/M(${m.rate ?? "—"}%) · 승인 변경 +${m.changeMM}M/M · 단가 미입력 ${m.noRate}명` };
    }
    case "staff": {
      const s = staffingReview(p);
      const list = /승인|교체/.test(q) ? s.unapproved : /등급|미달/.test(q) ? s.gradeShort : g.staff;
      return { intent, title: /승인|교체/.test(q) ? "승인받지 않은 인력 교체" : /등급|미달/.test(q) ? "요구 등급 미달 인력" : "투입인력 현황", headers: ["이름", "역할", "요구 등급", "등급", "계획 M/M", "투입 M/M", "상태", "승인", "근거"], rows: list.slice(0, topN).map((x) => [x.name, x.role, x.reqGrade, x.grade, String(x.planMM), String(x.actualMM), x.status, x.approval, x.evidence]), note: `투입률 ${s.rate ?? "—"}% · 미승인 교체 ${s.unapproved.length}건` };
    }
    case "sub": {
      const s = subcontractReview(p, tpl);
      return { intent, title: "하도급·조달 이행 현황", headers: ["업체", "범위", "계획 비율", "실제 비율", "계획 금액", "실제 금액", "승인", "근거"], rows: g.subcontracts.slice(0, topN).map((x) => [x.vendor, x.scope, `${x.plannedRatio}%`, `${x.actualRatio}%`, String(x.plannedAmount), String(x.actualAmount), x.approval, x.evidence]), note: `실제 비율 합계 ${s.actualRatio}% · 점검 한도 ${s.limit}%${s.overLimit ? " 초과" : ""}` };
    }
    case "security": {
      const s = securityReview(p);
      const list = /미흡|안 된|문제/.test(q) ? [...s.weak, ...s.unchecked] : g.security;
      return { intent, title: /미흡|안 된|문제/.test(q) ? "미흡·미점검 보안 항목" : "보안·개인정보 관리계획 점검", headers: ["구분", "항목", "상태", "점검일", "근거"], rows: list.slice(0, topN).map((x) => [x.category, x.item, x.status, x.checkedOn ?? "미상", x.evidence]), note: `이행률 ${s.rate ?? "—"}% · 보안약점 미조치 ${s.openWeakness}건` };
    }
    case "stakeholder": {
      const s = stakeholderReview(p);
      return { intent, title: "이해관계자 의견 반영", headers: ["이해관계자", "소속", "의견", "반영", "사유", "근거"], rows: s.opinions.slice(0, topN).map((o) => [o.stakeholder.name, o.stakeholder.org, o.text, o.status, o.reason || "—", o.evidence]), note: `반영률 ${s.reflectRate ?? "—"}% · 고영향 우려 ${s.concerned.length}명` };
    }
    case "lesson": {
      return { intent, title: "교훈·지식화 기록", headers: ["단계", "구분", "교훈", "내용", "환류", "근거"], rows: g.lessons.slice(0, topN).map((l) => [l.phase, l.kind, l.title, l.detail, l.reusable ? "다음 사업 반영" : "—", l.evidence]), note: `전체 ${g.lessons.length}건` };
    }
    case "change": {
      const s = scopeDrift(p);
      const list = /대기|미결|승인 전/.test(q) ? s.pending : g.changes;
      return { intent, title: /대기|미결|승인 전/.test(q) ? "결정 대기 변경 요청" : "변경 요청 대장", headers: ["변경", "요청자", "상태", "일정 영향(일)", "공수(M/M)", "연결 요구사항", "근거"], rows: list.slice(0, topN).map((c) => [c.title, c.requester, c.status, String(c.scheduleDays), String(c.effortMM), c.requirementIds.join(", ") || "없음", c.evidence]), note: `승인된 변경 누적: 일정 ${s.approvedDays}일, ${s.approvedMM}M/M${s.scopeDelta === null ? "" : ` · 기준선 대비 범위 ${s.scopeDelta >= 0 ? "+" : ""}${s.scopeDelta}건`}` };
    }
    case "trace": {
      const tr = traceability(p);
      const list = /미연결|연결되지|빠진|없는/.test(q) ? tr.noTest : tr.rows;
      return { intent, title: /미연결|연결되지|빠진|없는/.test(q) ? "시험이 연결되지 않은 요구사항" : "요구사항 추적 현황", headers: ["ID", "요구사항", "유형", "상태", "시험 영역", "산출물", "근거"], rows: list.slice(0, topN).map((x) => [x.requirement.id, x.requirement.title, x.requirement.kind, x.requirement.status, x.requirement.testAreas.join(", ") || "없음", x.docs.map((d) => `${d.name}(${d.status})`).join(", ") || "없음", x.requirement.evidence]), note: `시험 연결률 ${tr.coverage ?? "미확인"}% · 요구사항 ${tr.total}건` };
    }
    case "risk": {
      const r = riskSummary(p);
      return { intent, title: "진행 중 위험(점수순)", headers: ["위험", "점수", "등급", "대응", "트리거", "담당", "근거"], rows: r.open.slice(0, topN).map((x) => [x.title, String(riskScore(x)), riskLevel(x), x.strategy, x.trigger || "미정의", x.owner || "미지정", x.evidence]), note: `점수 = 발생가능성 × 영향(각 1~5) · 높음 ${r.high.length}건` };
    }
    case "test": {
      const rows = [...p.tests].sort((a, b) => b.failed - a.failed).slice(0, topN);
      return { intent, title: `실패가 많은 시험 영역 상위 ${rows.length}개`, headers: ["영역", "실패", "통과", "전체", "근거"], rows: rows.map((x) => [x.area, String(x.failed), String(x.passed), String(x.total), x.evidence]), note: `${basis} 시험 기록` };
    }
    case "deliverable": {
      const list = p.deliverables.filter((d) => d.status !== "승인");
      return { intent, title: "승인되지 않은 산출물", headers: ["산출물", "상태", "근거"], rows: list.slice(0, topN).map((d) => [d.name, d.status, d.evidence]), note: `전체 ${p.deliverables.length}건 중 승인 ${p.deliverables.length - list.length}건` };
    }
    case "schedule": {
      const list = p.milestones.filter((m) => m.status !== "완료");
      return { intent, title: "남은 마일스톤", headers: ["마일스톤", "종료일", "상태", "지연", "담당"], rows: list.slice(0, topN).map((m) => [m.name, m.finish ?? "미정", m.status, before(p, m.finish) ? "지연" : "—", m.owner || "미지정"]), note: basis };
    }
    case "issue": {
      const list = p.issues.filter((i) => i.status !== "완료").sort((a, b) => a.priority.localeCompare(b.priority));
      return { intent, title: "미완료 이슈", headers: ["우선순위", "이슈", "담당", "기한", "상태", "근거"], rows: list.slice(0, topN).map((i) => [i.priority, i.title, i.owner || "미지정", i.due ?? "미정", i.status, i.evidence]), note: basis };
    }
    default: {
      const lc = legalCoverage(p, tpl), tr = traceability(p), ac = actionStatus(p), rk = riskSummary(p), au = auditSummary(p);
      return { intent: "summary", title: "프로젝트 관리 요약", headers: ["항목", "값"], rows: [[`${p.domain === "finance" ? "금융 관리 기준" : "별표 5"} 세부업무 수행`, `${lc.done}/${lc.applicable}(점검 필요 ${lc.attention})`], ["요구사항 시험 연결률", `${tr.coverage ?? "미확인"}%`], ["미이행 조치 지시", `${ac.open.length}건(기한 경과 ${ac.overdue.length})`], ["진행 중 위험", `${rk.open.length}건(높음 ${rk.high.length})`], ["조치 중 감리 지적", `${au.open.length}건(필수 ${au.critical.length})`], ["미완료 이슈", `${p.issues.filter((i) => i.status !== "완료").length}건`]], note: "질문에서 관리 항목을 찾지 못해 요약을 보여드립니다. 예: 별표 5, M/M, 조치 지시, 감리, 기능점수, 인력, 하도급, 보안, 이해관계자, 교훈, 위험, 일정" };
    }
  }
}
