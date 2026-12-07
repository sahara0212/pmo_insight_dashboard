// 관점별 과부족: 같은 PMS 데이터를 발주사·수행사·스티어링커미티 세 관점에서 다시 읽는다.
// "부족"은 해야 할 일이 제때 안 되는 것, "과다"는 지나쳐서 위험이 되는 것(범위 증가, 과투입 등)이다.
// 모든 판정은 자료 기준일(asOf)을 기준으로 하고, 근거 데이터가 없으면 판정하지 않는다.
import {
  actionStatus, auditSummary, emptyGovernance, riskSummary, scopeDrift, type ActionSourceKind, type GovProject,
  type Governance, type MethodTemplate, type Party, type WbsTask,
} from "./governance";
import { mmReview, staffingReview, stakeholderReview } from "./compliance";

const gov = (p: GovProject): Governance => p.governance ?? emptyGovernance();
const DAY = 86400000;
export const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const round1 = (n: number) => Math.round(n * 10) / 10;

// 자료 기준일에 계획상 도달했어야 할 진척률(계획 시작~종료 사이 선형)
export function plannedProgress(t: WbsTask, asOf: string | null): number | null {
  if (!asOf || !t.planStart || !t.planFinish) return null;
  if (asOf <= t.planStart) return 0;
  if (asOf >= t.planFinish) return 100;
  const total = days(t.planStart, t.planFinish);
  return total <= 0 ? 100 : Math.round((days(t.planStart, asOf) / total) * 1000) / 10;
}
const isLate = (t: WbsTask, asOf: string | null) => !!(asOf && t.planFinish && t.planFinish < asOf && t.progress < 100 && !t.actualFinish);

// WBS: 당사자별 계획 대비 진척(SPI 근사), 지연, 기준선 대비 슬립
export function wbsReview(p: GovProject) {
  const g = gov(p);
  const byParty = (["발주사", "수행사", "공동"] as Party[]).map((party) => {
    const xs = g.wbs.filter((t) => t.party === party);
    const planned = xs.map((t) => plannedProgress(t, p.asOf)).filter((x): x is number => x !== null);
    const plannedSum = xs.reduce((n, t) => n + (plannedProgress(t, p.asOf) ?? 0), 0);
    const actualSum = xs.filter((t) => plannedProgress(t, p.asOf) !== null).reduce((n, t) => n + t.progress, 0);
    return {
      party,
      total: xs.length,
      late: xs.filter((t) => isLate(t, p.asOf)),
      slipped: xs.filter((t) => t.baselineFinish && t.planFinish && t.planFinish > t.baselineFinish),
      spi: planned.length && plannedSum > 0 ? Math.round((actualSum / plannedSum) * 100) / 100 : null,
    };
  });
  return {
    total: g.wbs.length,
    byParty,
    late: g.wbs.filter((t) => isLate(t, p.asOf)),
    of: (party: Party | null, kinds: string[]) => g.wbs.filter((t) => (party === null || t.party === party) && kinds.includes(t.kind)),
  };
}

// 티켓(Jira 등): 당사자별 대기, 응답 리드타임, 결함 재오픈
export function ticketReview(p: GovProject, t: MethodTemplate) {
  const g = gov(p);
  const open = g.tickets.filter((x) => !x.resolved);
  const age = (x: (typeof g.tickets)[number]) => (p.asOf && x.created ? days(x.created, p.asOf) : null);
  const waiting = (party: Party, types?: string[]) => open.filter((x) => x.assignedTo === party && (!types || types.includes(x.type)) && (age(x) ?? 0) > t.responseDays);
  const lead = (party: Party, type: string) => {
    const xs = g.tickets.filter((x) => x.assignedTo === party && x.type === type && x.created && x.resolved);
    return xs.length ? round1(xs.reduce((n, x) => n + days(x.created!, x.resolved!), 0) / xs.length) : null;
  };
  const defects = g.tickets.filter((x) => x.type === "결함");
  return {
    total: g.tickets.length,
    open,
    age,
    waiting,
    lead,
    defectsOpen: defects.filter((x) => !x.resolved),
    defectsCritical: defects.filter((x) => !x.resolved && /P1|Highest|Blocker|Critical|긴급|높음/i.test(x.priority)),
    reopenRate: defects.length ? Math.round((defects.filter((x) => x.reopened > 0).length / defects.length) * 1000) / 10 : null,
    clientRequests30: p.asOf ? g.tickets.filter((x) => x.raisedBy === "발주사" && x.type === "요청" && x.created && days(x.created, p.asOf!) <= 30).length : 0,
  };
}

// 운영 리듬: 정기보고·회의록·위원회 보고가 평소대로 나오는지, 연동 데이터가 최신인지
export function cadenceReview(p: GovProject, t: MethodTemplate) {
  const g = gov(p);
  const asOf = p.asOf;
  const period = t.reportCadence === "주간" ? 7 : t.reportCadence === "격주" ? 14 : 30;
  const slots = asOf
    ? Array.from({ length: 8 }, (_, i) => {
        const end = new Date(Date.parse(asOf) - i * period * DAY).toISOString().slice(0, 10);
        const start = new Date(Date.parse(asOf) - (i + 1) * period * DAY + DAY).toISOString().slice(0, 10);
        const hit = g.docs.filter((d) => (d.kind === "주간보고" || d.kind === "월간보고") && d.date && d.date >= start && d.date <= end);
        return { start, end, docs: hit };
      }).reverse()
    : [];
  // 자료가 시작된 뒤의 구간만 본다(사업 착수 전 구간을 누락으로 세지 않는다)
  const first = [...g.docs.map((d) => d.date), ...g.wbs.map((w) => w.planStart)].filter(Boolean).sort()[0] ?? null;
  const counted = slots.filter((s) => first && s.end >= first);
  const last = (kind: string) => g.docs.filter((d) => d.kind === kind && d.date).map((d) => d.date!).sort().pop() ?? null;
  const decisionsNoMinutes = g.decisions.filter((d) => d.date && !g.docs.some((x) => x.kind === "회의록" && x.date && Math.abs(days(d.date!, x.date)) <= 3));
  const stale = asOf ? g.sources.filter((s) => !s.importedOn || days(s.importedOn, asOf) > 7) : [];
  return {
    period,
    slots,
    missed: counted.filter((s) => !s.docs.length),
    counted: counted.length,
    lastSteerco: last("위원회보고"),
    lastMinutes: last("회의록"),
    decisionsNoMinutes,
    stale,
    sources: g.sources,
  };
}

export type View = "client" | "vendor" | "steerco";
export const VIEWS: Record<View, { label: string; note: string }> = {
  client: { label: "발주사(고객사)", note: "업무정의·현업 테스트·의사결정·질의 응답을 제때 하고 있는가" },
  vendor: { label: "수행사", note: "WBS·납기대로 개발하고, 이슈·결함·개발테스트·보고를 관리하는가" },
  steerco: { label: "스티어링커미티", note: "올라와야 할 안건이 올라오고, 결정이 이행되며, 보고가 제때 오는가" },
};
export type Finding = {
  id: string;
  view: View;
  type: "부족" | "과다";
  severity: "높음" | "중간" | "낮음";
  title: string;
  metric: string;
  evidence: string;
  task: string;
  source: ActionSourceKind;
};

export function perspectives(p: GovProject, t: MethodTemplate) {
  const g = gov(p);
  const asOf = p.asOf;
  const w = wbsReview(p), tk = ticketReview(p, t), cd = cadenceReview(p, t), ac = actionStatus(p);
  const sc = scopeDrift(p), rk = riskSummary(p), au = auditSummary(p), st = staffingReview(p), mm = mmReview(p), sh = stakeholderReview(p);
  const out: Finding[] = [];
  const add = (f: Omit<Finding, "id">) => out.push({ ...f, id: `${f.view}-${out.length + 1}` });
  const sev = (n: number, high = 3) => (n >= high ? "높음" : n >= 1 ? "중간" : "낮음") as Finding["severity"];
  const names = (xs: { name?: string; title?: string; id: string }[], n = 3) => xs.slice(0, n).map((x) => x.name ?? x.title ?? x.id).join(", ") + (xs.length > n ? ` 외 ${xs.length - n}건` : "");
  const lateDays = (xs: WbsTask[]) => (asOf && xs.length ? Math.max(...xs.map((x) => days(x.planFinish!, asOf))) : 0);
  const party = (target: string) => (/발주|현업|고객/.test(target) ? "client" : "vendor");

  // 발주사
  for (const [kind, label, task] of [
    ["업무정의", "업무정의(요건 확정) 지연", "지연된 업무정의 항목의 확정 일정과 담당 현업을 회신"],
    ["현업테스트", "현업 테스트 지연", "현업 테스트 참여 인원과 일정 재확정"],
    ["의사결정", "의사결정 지연", "결정 지연 안건의 결정 기한과 결정권자 지정"],
  ] as const) {
    const late = w.of(null, [kind]).filter((x) => x.party !== "수행사" && isLate(x, asOf));
    if (late.length) add({ view: "client", type: "부족", severity: lateDays(late) > 14 ? "높음" : "중간", title: label, metric: `${late.length}건 · 최장 ${lateDays(late)}일 지연`, evidence: `WBS: ${names(late)}`, task, source: "milestone" });
  }
  const cw = tk.waiting("발주사", ["질의", "요청"]);
  if (cw.length) add({ view: "client", type: "부족", severity: sev(cw.length), title: "수행사 질의·요청에 대한 응답 지연", metric: `${t.responseDays}일 넘게 대기 ${cw.length}건 · 평균 응답 ${tk.lead("발주사", "질의") ?? "—"}일`, evidence: `티켓: ${cw.slice(0, 3).map((x) => x.id).join(", ")}`, task: "미응답 질의의 답변 기한과 담당자 지정", source: "issue" });
  const clientActs = ac.open.filter((a) => party(a.target + a.owner) === "client");
  if (clientActs.length) add({ view: "client", type: "부족", severity: ac.overdue.some((a) => clientActs.includes(a)) ? "높음" : "중간", title: "발주사 대상 조치 지시 미이행", metric: `${clientActs.length}건(기한 경과 ${ac.overdue.filter((a) => clientActs.includes(a)).length})`, evidence: clientActs.slice(0, 3).map((a) => a.task).join(", "), task: "미이행 지시의 이행 계획 회신", source: "inspection" });
  if (sc.scopeDelta !== null && sc.scopeDelta > 0) add({ view: "client", type: "과다", severity: sc.scopeDelta >= 3 ? "높음" : "중간", title: "범위 증가(기준선 대비)", metric: `요구사항 +${sc.scopeDelta}건 · 승인 변경 ${sc.approvedDays}일, ${sc.approvedMM}M/M`, evidence: `기준선 ${sc.baseline?.version ?? "—"}`, task: "추가 요구의 우선순위 조정과 기준선 재승인", source: "change" });
  if (tk.clientRequests30 >= 5) add({ view: "client", type: "과다", severity: tk.clientRequests30 >= 10 ? "높음" : "중간", title: "발주사 요청 티켓 급증", metric: `최근 30일 ${tk.clientRequests30}건`, evidence: "티켓 유형 「요청」, 제기 발주사", task: "요청 창구 일원화와 변경 통제 절차 적용", source: "change" });
  if (sh.concerned.length) add({ view: "client", type: "부족", severity: "중간", title: "고영향 이해관계자 우려 미해소", metric: `${sh.concerned.length}명 · 검토 중 의견 ${sh.pending.length}건`, evidence: names(sh.concerned), task: "우려 이해관계자 면담과 의견 반영 여부 회신", source: "stakeholder" });

  // 수행사
  const v = w.byParty.find((x) => x.party === "수행사")!;
  const devLate = w.of("수행사", ["설계", "개발", "개발테스트", "이행"]).filter((x) => isLate(x, asOf));
  if (devLate.length) add({ view: "vendor", type: "부족", severity: lateDays(devLate) > 14 || devLate.length >= 3 ? "높음" : "중간", title: "WBS 납기 지연", metric: `${devLate.length}건 · 최장 ${lateDays(devLate)}일 · SPI ${v.spi ?? "—"}`, evidence: `WBS: ${names(devLate)}`, task: "지연 작업의 만회 계획(인력·일정) 제출", source: "milestone" });
  else if (v.spi !== null && v.spi < 0.9) add({ view: "vendor", type: "부족", severity: "중간", title: "계획 대비 진척 부족", metric: `SPI ${v.spi}`, evidence: "WBS 진척률", task: "진척 부족 원인과 만회 계획 제출", source: "milestone" });
  if (v.slipped.length) add({ view: "vendor", type: "부족", severity: sev(v.slipped.length), title: "기준선 대비 일정 재조정", metric: `${v.slipped.length}건 종료일이 기준선보다 늦음`, evidence: `WBS: ${names(v.slipped)}`, task: "기준선 변경 사유와 승인 근거 제출", source: "change" });
  if (tk.defectsCritical.length || (tk.reopenRate ?? 0) > 10) add({ view: "vendor", type: "부족", severity: tk.defectsCritical.length ? "높음" : "중간", title: "결함 조치 품질", metric: `미해결 결함 ${tk.defectsOpen.length}건(긴급 ${tk.defectsCritical.length}) · 재오픈률 ${tk.reopenRate ?? "—"}%`, evidence: `티켓: ${tk.defectsCritical.slice(0, 3).map((x) => x.id).join(", ") || "결함 목록"}`, task: "긴급 결함 조치 일정과 재발 방지 대책 제출", source: "test" });
  const total = p.tests.reduce((n, x) => n + x.total, 0), passed = p.tests.reduce((n, x) => n + x.passed, 0);
  const devTestLate = w.of("수행사", ["개발테스트"]).filter((x) => isLate(x, asOf));
  if ((total && passed / total < 0.95) || devTestLate.length) add({ view: "vendor", type: "부족", severity: total && passed / total < 0.9 ? "높음" : "중간", title: "개발테스트 품질·일정", metric: `통과율 ${total ? Math.round((passed / total) * 1000) / 10 : "—"}% · 개발테스트 지연 ${devTestLate.length}건`, evidence: "시험 결과·WBS", task: "실패 영역 재시험 계획 제출", source: "test" });
  const vw = tk.waiting("수행사");
  if (vw.length) add({ view: "vendor", type: "부족", severity: sev(vw.length), title: "이슈·요청 처리 지연", metric: `${t.responseDays}일 넘게 대기 ${vw.length}건${(tk.lead("수행사", "이슈") ?? tk.lead("수행사", "요청")) !== null ? ` · 평균 처리 ${tk.lead("수행사", "이슈") ?? tk.lead("수행사", "요청")}일` : ""}`, evidence: `티켓: ${vw.slice(0, 3).map((x) => x.id).join(", ")}`, task: "장기 미처리 티켓의 처리 계획 제출", source: "issue" });
  if (st.underInput.length || st.gradeShort.length || st.unapproved.length) add({ view: "vendor", type: "부족", severity: st.unapproved.length ? "높음" : "중간", title: "투입인력 부족·변경", metric: `미투입 ${st.underInput.length} · 등급 미달 ${st.gradeShort.length} · 미승인 교체 ${st.unapproved.length}`, evidence: names(st.underInput.concat(st.gradeShort)), task: "인력 투입 계획 준수 방안과 교체 승인 요청", source: "staff" });
  if (mm.over.length) add({ view: "vendor", type: "과다", severity: "중간", title: "특정 역할 과투입(M/M 110% 초과)", metric: mm.over.map((r) => `${r.role} ${r.rate}%`).join(", "), evidence: "투입인력 M/M", task: "과투입 원인(범위·생산성)과 계획 조정안 제출", source: "staff" });
  if (cd.missed.length) add({ view: "vendor", type: "부족", severity: cd.missed.length >= 2 ? "높음" : "중간", title: `${t.reportCadence} 보고 누락`, metric: `최근 ${cd.counted}회 중 ${cd.missed.length}회 미제출`, evidence: cd.missed.map((s) => `${s.start}~${s.end}`).join(", "), task: `누락된 ${t.reportCadence} 보고 제출`, source: "inspection" });
  const vendorActs = ac.open.filter((a) => party(a.target + a.owner) === "vendor");
  if (vendorActs.length) add({ view: "vendor", type: "부족", severity: ac.overdue.some((a) => vendorActs.includes(a)) ? "높음" : "중간", title: "수행사 대상 조치 지시 미이행", metric: `${vendorActs.length}건(기한 경과 ${ac.overdue.filter((a) => vendorActs.includes(a)).length})`, evidence: vendorActs.slice(0, 3).map((a) => a.task).join(", "), task: "미이행 지시의 이행 결과 보고", source: "inspection" });
  if (au.critical.length) add({ view: "vendor", type: "부족", severity: "높음", title: "감리 필수 개선사항 조치 중", metric: `${au.critical.length}건(기한 경과 ${au.overdue.length})`, evidence: names(au.critical), task: "필수 개선사항 조치 완료 일정 제출", source: "audit" });

  // 스티어링커미티
  const agenda = [...sc.pending.map((c) => `변경 ${c.id}`), ...rk.high.map((r) => `위험 ${r.id}`), ...au.rejectedMandatory.map((a) => `감리 ${a.id}`), ...p.issues.filter((i) => i.priority === "P1" && i.status !== "완료").map((i) => `P1 ${i.id}`)];
  if (agenda.length) add({ view: "steerco", type: "부족", severity: agenda.length >= 4 ? "높음" : "중간", title: "상정이 필요한 결정 안건", metric: `${agenda.length}건 대기`, evidence: agenda.slice(0, 6).join(", "), task: "다음 위원회 안건으로 상정하고 결정 옵션 준비", source: "decision" });
  if (asOf && (!cd.lastSteerco || days(cd.lastSteerco, asOf) > 30)) add({ view: "steerco", type: "부족", severity: cd.lastSteerco ? "중간" : "낮음", title: "위원회 보고 주기 경과", metric: cd.lastSteerco ? `마지막 위원회 보고 ${days(cd.lastSteerco, asOf)}일 전` : "위원회 보고 기록 없음", evidence: cd.lastSteerco ?? "연동된 문서 없음", task: "위원회 정기 보고 일정 확정", source: "decision" });
  const decActs = g.actions.filter((a) => a.source.kind === "decision");
  const done = decActs.filter((a) => a.status === "이행완료" || a.status === "확인완료").length;
  if (decActs.length && done / decActs.length < 0.8) add({ view: "steerco", type: "부족", severity: done / decActs.length < 0.5 ? "높음" : "중간", title: "결정 후속 지시 이행률 저조", metric: `${done}/${decActs.length}건 이행(${Math.round((done / decActs.length) * 100)}%)`, evidence: "결정에서 나온 조치 지시", task: "미이행 후속 지시의 책임자 보고", source: "decision" });
  if (cd.decisionsNoMinutes.length) add({ view: "steerco", type: "부족", severity: "낮음", title: "결정에 대응하는 회의록 없음", metric: `${cd.decisionsNoMinutes.length}건`, evidence: names(cd.decisionsNoMinutes), task: "결정 회의록 작성·배포", source: "decision" });
  const golive = p.milestones.find((m) => /개통|오픈|이행|Go-?Live/i.test(m.name) && m.status !== "완료" && m.finish && asOf && days(asOf, m.finish) <= 60);
  if (golive) {
    const hasTransition = g.docs.some((d) => d.kind === "이행보고서");
    if (!hasTransition) add({ view: "steerco", type: "부족", severity: "중간", title: "이행(개통) 준비 보고 없음", metric: `${golive.name}까지 ${days(asOf!, golive.finish!)}일`, evidence: "연동 문서에 이행보고서 없음", task: "이행 계획·리허설 결과 보고서 제출", source: "milestone" });
  }
  if (cd.stale.length) add({ view: "steerco", type: "부족", severity: "낮음", title: "연동 데이터 갱신 지연", metric: cd.stale.map((s) => `${s.name} ${s.importedOn ?? "미상"}`).join(", "), evidence: "PMS 연동 이력", task: "PMS 최신 자료 내보내기 공유", source: "inspection" });

  const views = (Object.keys(VIEWS) as View[]).map((view) => {
    const xs = out.filter((f) => f.view === view);
    return { view, findings: xs, short: xs.filter((f) => f.type === "부족").length, over: xs.filter((f) => f.type === "과다").length, high: xs.filter((f) => f.severity === "높음").length };
  });
  return { findings: out, views, wbs: w, tickets: tk, cadence: cd };
}
