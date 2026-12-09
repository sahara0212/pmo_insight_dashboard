import test from "node:test";
import assert from "node:assert/strict";
import { parseClients, type ClientSnapshot } from "./clientPMO";
import { defaultTemplate } from "./governance";
import { sampleFinanceProject, sampleGovernanceProject } from "./sampleProject";
import { assemble, diff, DELETED_KIND, PROJECT_KIND, TEMPLATE_KIND } from "./store";
import { earlyWarnings, health, recordTrend, weekOf, type TrendPoint } from "./trend";
import { canEdit, canSee, groupsFor, NAV, roleOf } from "./access";

const snap = (projects = [sampleGovernanceProject()]): ClientSnapshot => ({ kind: "client-pmo-v1", checkedAt: "2026-12-01T00:00:00.000Z", projects });

test("사업별 저장: 바뀐 사업만 기록하고, 겹쳐 읽으면 같은 상태가 된다", () => {
  const a = sampleGovernanceProject(), b = sampleFinanceProject();
  const first = diff(null, snap([a, b]));
  assert.equal(first.filter((w) => w.kind === PROJECT_KIND).length, 2);
  const prev = snap([a, b]);
  const next = snap([{ ...a, phase: "이행 준비(변경)" }, b]);
  const second = diff(prev, next);
  assert.deepEqual(second.map((w) => w.kind), [PROJECT_KIND]);
  const records = [...first, ...second].map((value, i) => ({ createdAt: new Date(Date.UTC(2026, 11, 1, 0, 0, i)).toISOString(), value }));
  const out = assemble(records)!;
  assert.deepEqual(out.projects.map((p) => p.id), [a.id, b.id]); // 수정해도 목록 순서 유지
  assert.equal(out.projects[0].phase, "이행 준비(변경)");
});

test("사업별 저장: 삭제 표시·템플릿·예전 전체 스냅샷 호환", () => {
  const a = sampleGovernanceProject(), b = sampleFinanceProject();
  const legacy = { createdAt: "2026-11-01T00:00:00.000Z", value: snap([a, b]) };
  const t = { ...defaultTemplate(), brand: "고객사 PMO" };
  const writes = diff(snap([a, b]), { ...snap([a]), template: t });
  assert.deepEqual(writes.map((w) => w.kind).sort(), [DELETED_KIND, TEMPLATE_KIND].sort());
  const out = assemble([legacy, ...writes.map((value, i) => ({ createdAt: `2026-12-01T00:00:0${i}.000Z`, value }))])!;
  assert.deepEqual(out.projects.map((p) => p.id), [a.id]);
  assert.equal(out.template?.brand, "고객사 PMO");
  // 깨진 기록·예전 AI 분석 기록은 건너뛴다
  assert.equal(assemble([{ createdAt: "2026-12-01T00:00:00.000Z", value: { dashboard: {} } }]), null);
});

test("주간 추이: 같은 주는 덮어쓰고 주가 바뀌면 쌓인다", () => {
  assert.equal(weekOf("2026-12-03"), "2026-11-30");
  assert.equal(weekOf("2026-11-30"), "2026-11-30");
  const t = defaultTemplate();
  const p = { ...sampleGovernanceProject(), trend: [] };
  const once = recordTrend(p, t);
  const twice = recordTrend({ ...once, asOf: "2026-12-02" }, t);
  assert.equal(twice.trend!.length, 1);
  assert.equal(twice.trend![0].asOf, "2026-12-02");
  const next = recordTrend({ ...twice, asOf: "2026-12-08" }, t);
  assert.deepEqual(next.trend!.map((x) => x.week), ["2026-11-30", "2026-12-07"]);
  // 저장본이 형식 검사를 통과한다
  assert.doesNotThrow(() => parseClients(snap([next])));
});

test("조기경보: 연속 악화만 경보로 본다", () => {
  const pt = (week: string, vendorSpi: number, overdue: number): TrendPoint => ({ week, asOf: week, spi: vendorSpi, clientSpi: 1, vendorSpi, clientWaiting: 0, vendorWaiting: 0, openActions: overdue, overdueActions: overdue, client: 0, vendor: 0, steerco: 0, high: 0 });
  assert.deepEqual(earlyWarnings([pt("2026-11-16", 0.95, 1), pt("2026-11-23", 0.97, 1), pt("2026-11-30", 0.96, 1)]), []);
  const w = earlyWarnings([pt("2026-11-16", 0.95, 1), pt("2026-11-23", 0.9, 2), pt("2026-11-30", 0.86, 3)]);
  assert.ok(w.some((x) => x.title.includes("SPI") && x.level === "경보"));
  assert.ok(w.some((x) => x.title.includes("기한 경과") && x.level === "경보"));
  assert.deepEqual(earlyWarnings(undefined), []);
});

test("시연 샘플: 7주 과거 추이로 조기경보와 적색 신호등이 나온다", () => {
  const p = sampleGovernanceProject();
  assert.equal(p.trend!.length, 7);
  assert.ok(p.trend!.every((x) => x.synthetic));
  const full = recordTrend(p, defaultTemplate());
  assert.equal(full.trend!.length, 8);
  assert.ok(earlyWarnings(full.trend).length >= 2);
  assert.equal(health(full, defaultTemplate()).rag, "적색");
  assert.equal(p.members!.length, 3);
});

test("역할: PMO만 편집, 위원회는 현황·보고만", () => {
  assert.equal(roleOf([], "a@x.com", true), "pmo");
  assert.equal(roleOf([{ email: "Vendor@X.com", name: "", role: "vendor" }], "vendor@x.com", false), "vendor");
  assert.equal(roleOf([], "z@x.com", false), null);
  assert.ok(canEdit("pmo") && !canEdit("client"));
  assert.deepEqual(groupsFor("steerco").map((g) => g.id), ["overview", "report"]);
  assert.ok(canSee("client", "actions") && !canSee("client", "audit") && !canSee("vendor", "members"));
  // 모든 화면은 정확히 한 그룹에 속한다
  const tabs = NAV.flatMap((g) => g.tabs.map((t) => t.id));
  assert.equal(new Set(tabs).size, tabs.length);
  assert.throws(() => parseClients(snap([{ ...sampleGovernanceProject(), members: [{ email: "bad", name: "", role: "pmo" }] }])));
});
