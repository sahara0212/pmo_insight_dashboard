import test from "node:test";
import assert from "node:assert/strict";
import { parseClients, type ClientSnapshot } from "./clientPMO";
import {
  answer, auditSummary, changeImpact, defaultTemplate, directiveStatus, periodicReport, requiredDeliverableGaps,
  riskSummary, scopeDrift, traceability,
} from "./governance";
import { sampleGovernanceProject } from "./sampleProject";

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
  d.projects[0].governance!.decisions[1].directives[0].id = d.projects[0].governance!.decisions[0].directives[0].id;
  assert.throws(() => parseClients(d), /지시사항 ID/);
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

test("overdue directives use the data as-of date, not today", () => {
  const p = sampleGovernanceProject();
  const d = directiveStatus(p);
  assert.deepEqual(d.overdue.map((x) => x.id).sort(), ["X-11-1", "X-11-2"]);
  assert.equal(d.unconfirmed.length, 1);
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

test("audit summary counts open, critical and overdue findings", () => {
  const a = auditSummary(sampleGovernanceProject());
  assert.equal(a.open.length, 3);
  assert.equal(a.critical.length, 1);
  assert.deepEqual(a.overdue.map((x) => x.id), ["A-2-03"]);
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
});

test("natural language questions route to the right register", () => {
  const p = sampleGovernanceProject();
  assert.equal(answer(p, "기한이 지난 지시사항은?").rows.length, 2);
  assert.equal(answer(p, "시험이 연결되지 않은 요구사항은?").rows.length, 2);
  const top = answer(p, "실패가 많은 시험 영역 상위 3개는?");
  assert.deepEqual(top.rows.map((r) => r[0]), ["급여 지급", "외부 연계", "민원 접수"]);
  assert.equal(answer(p, "결정 대기 중인 변경 요청은?").rows.length, 1);
  assert.equal(answer(p, "오늘 날씨는?").intent, "summary");
});
