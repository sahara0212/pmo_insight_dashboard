import test from "node:test";
import assert from "node:assert/strict";
import { parseClients, type ClientSnapshot } from "./clientPMO";
import {
  auditSummary, changeImpact, defaultTemplate, directiveStatus, newAction, parseGovernance, parseTemplate,
  requiredDeliverableGaps, riskSummary, scopeDrift, traceability,
} from "./governance";
import { answer, legalCoverage, lessonsToTemplate, mmReview, periodicReport, securityReview, stakeholderReview, staffingReview, subcontractReview, fpReview } from "./compliance";
import { FINANCE_TASKS, LEGAL_TASKS } from "./byeolpyo5";
import { importApms, parseCsv, guessMapping } from "./apms";
import { sampleFinanceProject, sampleGovernanceProject } from "./sampleProject";

const snapshot = (): ClientSnapshot => ({ kind: "client-pmo-v1", checkedAt: "2026-12-07T00:00:00Z", projects: [sampleGovernanceProject()], template: defaultTemplate() });

test("sample snapshot with governance and template passes validation", () => {
  const s = parseClients(snapshot());
  assert.equal(s.projects[0].classification, "sample");
});

test("invalid governance is rejected before saving", () => {
  const s = snapshot();
  s.projects[0].governance!.risks[0].probability = 9;
  assert.throws(() => parseClients(s), /발생가능성/);
  const d = snapshot();
  d.projects[0].governance!.actions[1].id = d.projects[0].governance!.actions[0].id;
  assert.throws(() => parseClients(d), /조치 지시 ID/);
  const a = snapshot();
  (a.projects[0].governance!.audits[0] as any).recClass = "중대";
  assert.throws(() => parseClients(a), /필수·협의·권고/);
});

test("traceability flags requirements whose test area has no test record", () => {
  const t = traceability(sampleGovernanceProject());
  assert.equal(t.total, 7);
  assert.deepEqual(t.noTest.map((x) => x.requirement.id).sort(), ["DAR-001", "PER-002"]);
  assert.equal(t.coverage, 71.4);
  assert.ok(t.withFailures.some((x) => x.requirement.id === "SFR-014" && x.failedTests === 32));
});

test("excluded requirements do not count toward coverage", () => {
  const p = sampleGovernanceProject();
  p.governance!.requirements = p.governance!.requirements.map((r) => (r.id === "PER-002" || r.id === "DAR-001" ? { ...r, status: "제외" as const } : r));
  const t = traceability(p);
  assert.equal(t.coverage, 100);
  assert.equal(t.excluded, 2);
});

test("overdue actions use the data as-of date, not today, across all sources", () => {
  const p = sampleGovernanceProject();
  const d = directiveStatus(p);
  assert.deepEqual(d.overdue.map((x) => x.id).sort(), ["ACT-R01", "ACT-ST1", "X-11-1", "X-11-2"]);
  assert.equal(d.unconfirmed.length, 1);
  assert.equal(d.byArea.length, 12);
  assert.equal(d.byArea.find((x) => x.area === "의사소통관리")!.open, 3);
  p.asOf = null;
  assert.equal(directiveStatus(p).overdue.length, 0);
});

test("risk scoring, heatmap and missing triggers", () => {
  const r = riskSummary(sampleGovernanceProject());
  assert.equal(r.open[0].id, "R-01");
  assert.deepEqual(r.high.map((x) => x.id).sort(), ["R-01", "R-02"]);
  assert.equal(r.noTrigger.length, 1);
  assert.equal(r.matrix[0][3], 1); // 영향 5, 발생 4
});

test("change impact follows requirement links to tests and deliverables", () => {
  const i = changeImpact(sampleGovernanceProject(), "CR-07")!;
  assert.deepEqual(i.tests.map((t) => t.area), ["민원 접수"]);
  assert.deepEqual(i.deliverables.map((d) => d.id).sort(), ["d2", "d7"]);
  const s = scopeDrift(sampleGovernanceProject());
  assert.equal(s.scopeDelta, 1);
  assert.equal(s.approvedDays, 5);
  assert.equal(s.pending.length, 1);
});

test("audit summary uses NIA terms: mandatory, short-term, confirmation", () => {
  const a = auditSummary(sampleGovernanceProject());
  assert.equal(a.open.length, 2);
  assert.equal(a.critical.length, 2);
  assert.deepEqual(a.overdue.map((x) => x.id), ["A-2-03"]);
  assert.deepEqual(a.unconfirmed.map((x) => x.id), ["A-2-09"]);
});

test("required deliverable gaps compare template names with registered deliverables", () => {
  const gaps = requiredDeliverableGaps(sampleGovernanceProject(), defaultTemplate());
  const start = gaps.find((g) => g.phase === "착수")!;
  assert.deepEqual(start.missing, ["방법론 테일러링 결과서"]);
});

test("periodic report carries basis date and evidence", () => {
  const r = periodicReport(sampleGovernanceProject(), { ...defaultTemplate(), brand: "KITS PMO" });
  assert.match(r, /^# KITS PMO 주간 PMO 보고/);
  assert.match(r, /자료 기준일: 2026-11-30/);
  assert.match(r, /\[기한 경과\] 연계 캐시 설계안 제출/);
  assert.match(r, /근거 변경요청서 CR-07/);
  // 12개 관리항목 순서, 항목마다 미이행 조치 지시 건수
  const heads = [...r.matchAll(/^## (\d+)\. (\S+) · 미이행 조치 지시 (\d+)건/gm)].map((m) => m[2]);
  assert.deepEqual(heads, ["통합관리", "이해관계자관리", "범위관리", "자원관리", "일정관리", "위험관리", "품질관리", "성과관리", "조달관리", "의사소통관리", "변화관리", "보안관리"]);
  assert.match(r, /## 10\. 의사소통관리 · 미이행 조치 지시 3건\(기한 경과 2\)/);
});

test("natural language questions route to the right register", () => {
  const p = sampleGovernanceProject();
  assert.equal(answer(p, "기한이 지난 지시사항은?").rows.length, 4);
  assert.equal(answer(p, "시험이 연결되지 않은 요구사항은?").rows.length, 2);
  const top = answer(p, "실패가 많은 시험 영역 상위 3개는?");
  assert.deepEqual(top.rows.map((r) => r[0]), ["급여 지급", "외부 연계", "민원 접수"]);
  assert.equal(answer(p, "결정 대기 중인 변경 요청은?").rows.length, 1);
  assert.equal(answer(p, "오늘 날씨는?").intent, "summary");
});

test("byeolpyo 5 catalog has 3 stages, 12 execution areas and 50 tasks, 9 directive tasks in 8 areas", () => {
  assert.equal(LEGAL_TASKS.length, 50);
  assert.equal(new Set(LEGAL_TASKS.map((t) => t.id)).size, 50);
  assert.equal(new Set(LEGAL_TASKS.filter((t) => t.stage === "집행").map((t) => t.area)).size, 12);
  assert.equal(LEGAL_TASKS.filter((t) => t.directive).length, 9);
  assert.equal(new Set(LEGAL_TASKS.filter((t) => t.directive).map((t) => t.area)).size, 8);
  assert.equal(new Set(FINANCE_TASKS.map((t) => t.id)).size, FINANCE_TASKS.length);
  for (const t of FINANCE_TASKS) if (t.ruleOf && t.ruleOf !== "MM") assert.ok(LEGAL_TASKS.some((x) => x.id === t.ruleOf), t.id);
});

test("legal coverage: records win, problems without directives need attention, tailoring excludes", () => {
  const p = sampleGovernanceProject();
  const lc = legalCoverage(p, defaultTemplate());
  const row = (id: string) => lc.rows.find((r) => r.task.id === id)!;
  assert.equal(lc.total, 50);
  assert.equal(row("P-INT-1").state, "수행");
  assert.equal(row("P-INT-1").by, "기록");
  assert.equal(row("P-INT-2").state, "기록 없음");
  // 하도급 미승인·계획 초과가 있는데 조치 지시가 없다
  assert.equal(row("E-PRC-2").state, "점검 필요");
  // 인력 교체 미승인에 조치 지시가 있고 아직 미이행
  assert.equal(row("E-RES-3").state, "일부");
  assert.equal(row("E-INT-4").state, "일부");
  const t = { ...defaultTemplate(), excludedTasks: ["E-PRC-1", "E-PRC-2"] };
  const ex = legalCoverage(p, t);
  assert.equal(ex.excluded, 2);
  assert.equal(ex.applicable, 48);
});

test("legacy governance with directives inside decisions migrates to shared actions", () => {
  const g: any = parseGovernance({
    requirements: [], risks: [], changes: [], baselines: [],
    decisions: [{ id: "D1", meeting: "주간", date: "2026-01-02", title: "결정", decision: "", evidence: "회의록", directives: [{ id: "X1", task: "지시", owner: "", due: null, status: "진행", evidence: "회의록" }] }],
    audits: [{ id: "A1", round: "1차", area: "보안", viewpoint: "절차", title: "지적", severity: "중대", plan: "", owner: "", due: null, status: "확인완료", requirementIds: [], deliverableIds: [], evidence: "감리" }],
  });
  assert.equal(g.actions[0].source.kind, "decision");
  assert.equal(g.actions[0].taskId, "E-COM-3");
  assert.equal(g.decisions[0].directives, undefined);
  assert.equal(g.audits[0].recClass, "필수");
  assert.equal(g.audits[0].status, "조치완료");
  assert.equal(g.audits[0].confirmed, true);
  const t = parseTemplate({ ...defaultTemplate(), modules: { trace: false, directives: false }, excludedTasks: undefined, subcontractLimit: undefined });
  assert.equal(t.modules.actions, false);
  assert.equal(t.modules.legal, true);
  assert.equal(t.subcontractLimit, 50);
});

test("N1 FP variance, N2 staffing, N3 subcontracts, N4 security, N6 stakeholders", () => {
  const p = sampleGovernanceProject();
  const f = fpReview(p);
  assert.equal(f.designRate, 11.5);
  assert.equal(f.needsBasis, false);
  const s = staffingReview(p);
  assert.deepEqual(s.gradeShort.map((x) => x.id), ["S-03"]);
  assert.deepEqual(s.unapproved.map((x) => x.id), ["S-04"]);
  const sub = subcontractReview(p, defaultTemplate());
  assert.equal(sub.actualRatio, 31);
  assert.equal(sub.overLimit, false);
  assert.equal(subcontractReview(p, { ...defaultTemplate(), subcontractLimit: 30 }).overLimit, true);
  const sec = securityReview(p);
  assert.equal(sec.weak.length, 2);
  assert.equal(sec.openWeakness, 23);
  const sh = stakeholderReview(p);
  assert.deepEqual(sh.concerned.map((x) => x.id), ["SH-02"]);
  assert.equal(sh.rejectedNoReason.length, 1);
  assert.deepEqual(sh.lateActivities.map((x) => x.id), ["CA-2"]);
});

test("N5 reusable lessons flow into the template checklist once", () => {
  const p = sampleGovernanceProject();
  const t = lessonsToTemplate(defaultTemplate(), p.governance!.lessons);
  assert.equal(t.checklist.length, defaultTemplate().checklist.length + 2);
  assert.equal(lessonsToTemplate(t, p.governance!.lessons).checklist.length, t.checklist.length);
});

test("finance profile manages by M/M and uses the finance catalog", () => {
  const p = sampleFinanceProject();
  const s = parseClients({ kind: "client-pmo-v1", checkedAt: "2026-12-07T00:00:00Z", projects: [p] });
  assert.equal(s.projects[0].domain, "finance");
  const m = mmReview(p);
  assert.equal(m.planMM, 40);
  assert.equal(m.actualMM, 36.8);
  assert.deepEqual(m.over.map((r) => r.role), ["연계 개발"]);
  assert.equal(m.actualCost, 1450 * 10 + 1200 * 7.5 + 900 * 10.5 + 1200 * 4 + 850 * 4.8);
  const lc = legalCoverage(p, defaultTemplate());
  assert.equal(lc.total, FINANCE_TASKS.length);
  assert.equal(lc.rows.find((r) => r.task.id === "FE-INT-4")!.state, "점검 필요");
  assert.equal(lc.rows.find((r) => r.task.id === "FP-INT-2")!.by, "기록");
  assert.ok(p.governance!.actions.every((a) => a.taskId === null || a.taskId.startsWith("F")));
  assert.equal(newAction(p, "staff", "S-04", "교체", "승인 요청").taskId, "FE-RES-3");
  const r = periodicReport(p, defaultTemplate());
  assert.match(r, /투입공수: 실적 36.8\/40M\/M/);
  assert.doesNotMatch(r, /기능점수:/);
  assert.equal(answer(p, "역할별 M/M 실적은?", defaultTemplate()).intent, "mm");
});

test("APMS import maps exported columns, upserts its own rows and never overwrites manual rows", () => {
  const rows = parseCsv('\uFEFF요구사항ID,요구사항명,상태\nSFR-001,"민원, 접수 개선",분석\nAPMS-9,신규 요구,식별\n,빈 ID,식별\n');
  assert.equal(rows.length, 3);
  const map = guessMapping("requirements", Object.keys(rows[0]));
  assert.equal(map.id, "요구사항ID");
  assert.equal(map.title, "요구사항명");
  const p = sampleGovernanceProject();
  const r = importApms(p, "requirements", rows, map, "2026-12-01");
  assert.equal(r.added, 1);
  assert.equal(r.skipped, 2); // 빈 ID 1 + 직접 입력한 SFR-001 1
  const added = r.project.governance!.requirements.find((x) => x.id === "APMS-9")!;
  assert.equal(added.evidence, "APMS:APMS-9 (2026-12-01 내보내기)");
  const again = importApms(r.project, "requirements", [{ 요구사항ID: "APMS-9", 요구사항명: "신규 요구(수정)", 상태: "설계" }], map, null);
  assert.equal(again.updated, 1);
  assert.equal(again.project.governance!.requirements.find((x) => x.id === "APMS-9")!.status, "설계");
});

test("perspectives split shortfalls by client, vendor and steering committee using PMS data", async () => {
  const { perspectives, plannedProgress } = await import("./perspectives");
  const p = sampleGovernanceProject();
  const r = perspectives(p, defaultTemplate());
  const titles = (v: string) => r.findings.filter((f) => f.view === v).map((f) => f.title);
  assert.ok(titles("client").includes("업무정의(요건 확정) 지연"));
  assert.ok(titles("client").includes("수행사 질의·요청에 대한 응답 지연"));
  assert.ok(titles("client").includes("범위 증가(기준선 대비)"));
  assert.ok(titles("vendor").includes("WBS 납기 지연"));
  assert.ok(titles("vendor").includes("주간 보고 누락"));
  assert.ok(titles("steerco").includes("상정이 필요한 결정 안건"));
  assert.ok(titles("steerco").includes("연동 데이터 갱신 지연"));
  const vendor = r.wbs.byParty.find((x) => x.party === "수행사")!;
  assert.equal(vendor.spi, 0.83);
  assert.deepEqual(r.cadence.missed.map((s) => s.end), ["2026-11-16"]);
  assert.equal(r.findings.find((f) => f.title === "범위 증가(기준선 대비)")!.type, "과다");
  // 계획 진척은 자료 기준일 기준 선형
  assert.equal(plannedProgress({ planStart: "2026-11-01", planFinish: "2026-11-11" } as any, "2026-11-06"), 50);
  // 데이터가 없으면 WBS·티켓 판정을 만들지 않는다
  const empty = sampleGovernanceProject();
  empty.governance = { ...empty.governance!, wbs: [], tickets: [], docs: [], sources: [] };
  const e = perspectives(empty, defaultTemplate());
  assert.ok(!e.findings.some((f) => f.title === "WBS 납기 지연" || f.title.includes("보고 누락")));
  const report = periodicReport(p, defaultTemplate());
  assert.match(report, /## 관점별 과부족/);
  assert.equal(answer(p, "수행사 관점의 과부족은?", defaultTemplate()).rows.every((r) => r[0] === "수행사"), true);
});

test("Jira, MS Project WBS and Confluence exports import without manual entry", async () => {
  const { toDay, inferParty } = await import("./apms");
  assert.equal(toDay("01/Dec/26 10:00 AM"), "2026-12-01");
  assert.equal(toDay("2026/12/1 09:00"), "2026-12-01");
  assert.equal(toDay("2026. 12. 3."), "2026-12-03");
  assert.equal(inferParty("", "발주기관 급여팀", ["발주"]), "발주사");
  assert.equal(inferParty("", "홍길동", ["발주"]), "수행사");
  const p = sampleGovernanceProject();
  p.governance = { ...p.governance!, wbs: [], tickets: [], docs: [], sources: [] };
  const tpl = { clientKeywords: ["현업", "김과장"] };
  const jira = parseCsv("Issue key,Summary,Issue Type,Status,Priority,Assignee,Reporter,Created,Resolved\nPRJ-1,기준 확인,Question,Open,High,김과장,이개발,10/Nov/26 9:00 AM,\nPRJ-2,반올림 오류,Bug,Done,Highest,이개발,현업 담당,20/Nov/26 9:00 AM,\n");
  const r1 = importApms(p, "tickets", jira, guessMapping("tickets", Object.keys(jira[0])), "2026-11-30", "Jira", tpl);
  const t = r1.project.governance!.tickets;
  assert.deepEqual(t.map((x) => [x.type, x.raisedBy, x.assignedTo]), [["질의", "수행사", "발주사"], ["결함", "발주사", "수행사"]]);
  assert.equal(t[1].resolved, "2026-11-30"); // 해결일 열이 비었지만 상태가 Done
  assert.equal(t[0].evidence, "Jira:PRJ-1 (2026-11-30 내보내기)");
  const wbs = parseCsv("Unique ID,Task Name,Resource Names,Start,Finish,Baseline Finish,% Complete\n1,요건 확정(급여),현업 급여팀,2026-11-01,2026-11-10,2026-11-10,50%\n2,급여 모듈 개발,업무2팀,2026-11-01,2026-11-30,2026-11-20,70%\n");
  const r2 = importApms(r1.project, "wbs", wbs, guessMapping("wbs", Object.keys(wbs[0])), "2026-11-30", "WBS", tpl);
  assert.deepEqual(r2.project.governance!.wbs.map((x) => [x.party, x.kind, x.progress]), [["발주사", "업무정의", 50], ["수행사", "개발", 70]]);
  const cf = [{ "Page ID": "9", Title: "11월 4주 주간보고", Created: "2026-11-27", Creator: "PMO" }];
  const r3 = importApms(r2.project, "docs", cf, guessMapping("docs", Object.keys(cf[0])), "2026-11-30", "Confluence", tpl);
  assert.equal(r3.project.governance!.docs[0].kind, "주간보고");
  assert.deepEqual(r3.project.governance!.sources.map((s) => s.name), ["Jira", "WBS(MS Project)", "Confluence"]);
  // 같은 원천에서 다시 받으면 갱신
  const again = importApms(r3.project, "wbs", [{ ...wbs[0], "% Complete": "100%" }], guessMapping("wbs", Object.keys(wbs[0])), "2026-12-05", "WBS", tpl);
  assert.equal(again.updated, 1);
  assert.equal(again.project.governance!.wbs[0].progress, 100);
  assert.equal(again.project.governance!.sources.find((s) => s.name === "WBS(MS Project)")!.importedOn, "2026-12-05");
});
