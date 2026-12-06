import test from "node:test";
import assert from "node:assert/strict";
import {
  parseClients,
  clientMetrics,
  clientReport,
  type ClientSnapshot,
} from "./clientPMO";
const fixture = (): ClientSnapshot => ({
  kind: "client-pmo-v1",
  checkedAt: "2026-12-06T00:00:00Z",
  projects: [
    {
      id: "sample",
      name: "Historical test",
      client: "Example insurer",
      classification: "sample",
      phase: "Test",
      asOf: "2024-02-25",
      summary: "Historical source",
      materials: [],
      milestones: [],
      issues: [],
      deliverables: [],
      tests: [
        {
          area: "A",
          total: 100,
          passed: 70,
          failed: 30,
          owner: "Sample",
          evidence: "Sheet1!A2:D2",
        },
        {
          area: "B",
          total: 20,
          passed: 20,
          failed: 0,
          owner: "Sample",
          evidence: "Sheet1!A3:D3",
        },
      ],
    },
  ],
});
test("weighted test success uses summed raw numerator and denominator", () => {
  const data = parseClients(fixture());
  const m = clientMetrics(data.projects[0]);
  assert.equal(m.passRate, 75);
  assert.equal(m.failed, 30);
  assert.equal(m.total, 120);
  assert.equal(data.projects[0].classification, "sample");
  assert.match(clientReport(data.projects[0]), /시연 샘플/);
  assert.match(clientReport(data.projects[0]), /현재 지연으로 판정하지/);
});
test("missing test evidence is unknown, not a healthy zero rate", () => {
  const p = fixture().projects[0];
  p.tests = [];
  assert.equal(clientMetrics(p).passRate, null);
});
test("rejects impossible counts, cross-project duplicate IDs and executable material URLs", () => {
  const counts = fixture();
  counts.projects[0].tests[0].passed = 101;
  assert.throws(() => parseClients(counts));
  const duplicates = fixture();
  duplicates.projects.push(duplicates.projects[0]);
  assert.throws(() => parseClients(duplicates));
  const unsafe = fixture();
  unsafe.projects[0].materials.push({
    id: "x",
    name: "link",
    kind: "문서",
    path: "/a",
    sourceNote: "source",
    url: "javascript:alert(1)",
  });
  assert.throws(() => parseClients(unsafe));
});
test("only bounded image formats can be used for private previews", () => {
  const data = fixture();
  data.projects[0].materials.push({
    id: "p",
    name: "photo",
    kind: "사진",
    path: "/a.jpg",
    sourceNote: "source",
    preview: "data:image/svg+xml;base64,PHN2Zz4=",
  });
  assert.throws(() => parseClients(data));
});
