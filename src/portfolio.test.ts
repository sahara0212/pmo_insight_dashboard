import test from "node:test";
import assert from "node:assert/strict";
import {
  parsePortfolio,
  portfolioMetrics,
  portfolioReport,
  selectSnapshotData,
  type PortfolioSnapshot,
} from "./portfolio";
const fixture = (): PortfolioSnapshot => ({
  kind: "project-portfolio-v1",
  checkedAt: "2026-12-06T00:00:00Z",
  scope: "test",
  projects: [
    {
      id: "a",
      name: "A",
      category: "test",
      stage: "GitHub 관리",
      summary: "fact",
      sources: [
        {
          kind: "github",
          location: "https://github.com/example/a",
          verified: true,
          documents: [],
        },
        {
          kind: "local",
          location: "/private/project-a",
          verified: true,
          documents: [
            { label: "README", location: "/private/project-a/README.md" },
          ],
        },
      ],
      actions: [{ priority: "P1", title: "review", basis: "issue" }],
    },
    {
      id: "asset",
      name: "Asset",
      category: "test",
      stage: "지원 자산",
      summary: "support",
      sources: [],
      actions: [{ priority: "P1", title: "support", basis: "note" }],
    },
    {
      id: "held",
      name: "Hold",
      category: "test",
      stage: "보류",
      summary: "hold",
      sources: [],
      actions: [{ priority: "P1", title: "hold", basis: "note" }],
    },
  ],
});
test("deduplicated projects exclude support assets and held P1 actions", () => {
  const m = portfolioMetrics(parsePortfolio(fixture()));
  assert.equal(m.projects, 2);
  assert.equal(m.assets, 1);
  assert.equal(m.p1, 1);
  assert.equal(m.repos, 1);
  assert.equal(m.local, 1);
  assert.equal(m.documents, 1);
});
test("rejects duplicate projects and executable links before persistence", () => {
  const duplicate = fixture();
  duplicate.projects.push(duplicate.projects[0]);
  assert.throws(() => parsePortfolio(duplicate));
  const unsafe = fixture();
  unsafe.projects[0].actions[0].url = "javascript:alert(1)";
  assert.throws(() => parsePortfolio(unsafe));
  const malformed = fixture();
  (malformed.projects[0].sources[0] as any).documents = null;
  assert.throws(() => parsePortfolio(malformed));
});
test("latest portfolio does not mask separate AI analysis and malformed history is skipped", () => {
  const analysis = { companyName: "Existing", dashboard: {}, steerCo: [] };
  const snapshot = fixture();
  const result = selectSnapshotData([
    { kind: "project-portfolio-v1" },
    snapshot,
    analysis,
  ]);
  assert.equal(result.portfolio, snapshot);
  assert.equal(result.analysis, analysis);
  assert.equal(selectSnapshotData([snapshot]).analysis, null);
});

 test("report uses collected facts and labels missing operational measurements",()=>{const report=portfolioReport(fixture());assert.match(report,/관리 프로젝트 2개/);assert.match(report,/A: review/);assert.doesNotMatch(report,/Asset: support/);assert.match(report,/공통 원자료가 없어 산정하지 않았습니다/);});
