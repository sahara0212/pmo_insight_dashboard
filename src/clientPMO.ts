import { parseGovernance, parseTemplate, type Governance, type MethodTemplate } from "./governance";
import type { Domain } from "./byeolpyo5";
import { validMember, type Member } from "./access";
import type { TrendPoint } from "./trend";
export type ClientMaterial = {
  id: string;
  name: string;
  kind: "엑셀" | "사진" | "문서" | "동영상";
  path: string;
  url?: string;
  sourceNote: string;
  preview?: string;
};
export type ClientMilestone = {
  id: string;
  name: string;
  start: string | null;
  finish: string | null;
  owner: string;
  status: "미확인" | "예정" | "진행" | "완료";
  evidence: string;
};
export type ClientIssue = {
  id: string;
  title: string;
  priority: "P1" | "P2" | "P3";
  owner: string;
  due: string | null;
  status: "미확인" | "대기" | "진행" | "완료";
  evidence: string;
};
export type ClientProject = {
  id: string;
  name: string;
  client: string;
  classification: "client" | "sample" | "reference";
  phase: string;
  // 관리 영역: 공공(별표 5·FP 기준) 또는 금융(M/M 기준). 없으면 공공으로 본다.
  domain?: Domain;
  asOf: string | null;
  summary: string;
  materials: ClientMaterial[];
  milestones: ClientMilestone[];
  issues: ClientIssue[];
  tests: {
    area: string;
    total: number;
    passed: number;
    failed: number;
    owner: string;
    evidence: string;
  }[];
  goLiveCriteria?: {
    name: string;
    status: "미평가" | "확인필요" | "충족";
    evidence: string;
  }[];
  deliverables: {
    id: string;
    name: string;
    status: "미확인" | "작성중" | "검토중" | "승인";
    evidence: string;
  }[];
  governance?: Governance;
  // 주간 지표 이력(저장할 때마다 그 주 값을 갱신)
  trend?: TrendPoint[];
  // 이 사업을 함께 보는 사람과 역할(발주사·수행사·위원회는 읽기 전용)
  members?: Member[];
};
export type ClientSnapshot = {
  kind: "client-pmo-v1";
  checkedAt: string;
  projects: ClientProject[];
  template?: MethodTemplate;
};
const text = (x: unknown): x is string =>
  typeof x === "string" && x.length <= 15000;
const nullableDate = (x: unknown) =>
  x === null ||
  (typeof x === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(x) &&
    Number.isFinite(Date.parse(x)));
const web = (x: string) => {
  try {
    return ["https:", "http:"].includes(new URL(x).protocol);
  } catch {
    return false;
  }
};
export function parseClients(input: unknown): ClientSnapshot {
  const data = input as ClientSnapshot;
  if (
    !data ||
    data.kind !== "client-pmo-v1" ||
    !text(data.checkedAt) ||
    !Number.isFinite(Date.parse(data.checkedAt)) ||
    !Array.isArray(data.projects) ||
    data.projects.length > 100
  )
    throw new Error("고객 PMO 조사 형식을 확인하세요.");
  const ids = new Set<string>();
  for (const p of data.projects) {
    if (
      !p ||
      !text(p.id) ||
      !p.id ||
      ids.has(p.id) ||
      !text(p.name) ||
      !p.name.trim() ||
      !text(p.client) ||
      !["client", "sample", "reference"].includes(p.classification) ||
      !text(p.phase) ||
      !text(p.summary) ||
      !nullableDate(p.asOf) ||
      !["materials", "milestones", "issues", "tests", "deliverables"].every(
        (key) => Array.isArray(p[key]),
      )
    )
      throw new Error("고객 프로젝트 필드 또는 중복 ID를 확인하세요.");
    ids.add(p.id);
    for (const m of p.materials)
      if (
        !m ||
        !text(m.id) ||
        !text(m.name) ||
        !text(m.path) ||
        !text(m.sourceNote) ||
        !["엑셀", "사진", "문서", "동영상"].includes(m.kind) ||
        (m.url !== undefined && (!text(m.url) || !web(m.url))) ||
        (m.preview !== undefined &&
          (typeof m.preview !== "string" ||
            m.preview.length > 180000 ||
            !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(
              m.preview,
            )))
      )
        throw new Error("자료 정보 또는 미리보기 형식이 올바르지 않습니다.");
    for (const m of p.milestones)
      if (
        !m ||
        !text(m.id) ||
        !text(m.name) ||
        !text(m.owner) ||
        !text(m.evidence) ||
        !nullableDate(m.start) ||
        !nullableDate(m.finish) ||
        (m.start !== null && m.finish !== null && m.finish < m.start) ||
        !["미확인", "예정", "진행", "완료"].includes(m.status)
      )
        throw new Error("일정 정보가 올바르지 않습니다.");
    for (const i of p.issues)
      if (
        !i ||
        !text(i.id) ||
        !text(i.title) ||
        !text(i.owner) ||
        !text(i.evidence) ||
        !nullableDate(i.due) ||
        !["P1", "P2", "P3"].includes(i.priority) ||
        !["미확인", "대기", "진행", "완료"].includes(i.status)
      )
        throw new Error("이슈 정보가 올바르지 않습니다.");
    for (const t of p.tests)
      if (
        !t ||
        !text(t.area) ||
        !text(t.owner) ||
        !text(t.evidence) ||
        ![t.total, t.passed, t.failed].every(
          (x) => Number.isInteger(x) && x >= 0,
        ) ||
        t.passed + t.failed > t.total
      )
        throw new Error("테스트 분모와 성공·실패 수량을 확인하세요.");
    if (
      p.goLiveCriteria !== undefined &&
      (!Array.isArray(p.goLiveCriteria) ||
        p.goLiveCriteria.some(
          (c) =>
            !c ||
            !text(c.name) ||
            !text(c.evidence) ||
            !["미평가", "확인필요", "충족"].includes(c.status),
        ))
    )
      throw new Error("오픈 판단 기준을 확인하세요.");
    for (const d of p.deliverables)
      if (
        !d ||
        !text(d.id) ||
        !text(d.name) ||
        !text(d.evidence) ||
        !["미확인", "작성중", "검토중", "승인"].includes(d.status)
      )
        throw new Error("산출물 정보가 올바르지 않습니다.");
    if (p.domain !== undefined && p.domain !== "public" && p.domain !== "finance")
      throw new Error("관리 영역은 공공 또는 금융이어야 합니다.");
    if (p.governance !== undefined) p.governance = parseGovernance(p.governance);
    if (p.members !== undefined && (!Array.isArray(p.members) || p.members.length > 100 || !p.members.every(validMember)))
      throw new Error("사용자·권한 명단을 확인하세요.");
    if (
      p.trend !== undefined &&
      (!Array.isArray(p.trend) ||
        p.trend.length > 60 ||
        !p.trend.every((x) => x && nullableDate(x.week) && nullableDate(x.asOf) && typeof x.week === "string" && typeof x.openActions === "number"))
    )
      throw new Error("주간 추이 기록을 확인하세요.");
  }
  if (data.template !== undefined) data.template = parseTemplate(data.template);
  return data;
}
export function clientMetrics(project: ClientProject) {
  const total = project.tests.reduce((n, t) => n + t.total, 0),
    passed = project.tests.reduce((n, t) => n + t.passed, 0),
    failed = project.tests.reduce((n, t) => n + t.failed, 0);
  return {
    total,
    passed,
    failed,
    passRate: total ? Math.round((passed / total) * 1000) / 10 : null,
    openIssues: project.issues.filter((i) => i.status !== "완료").length,
    approved: project.deliverables.filter((d) => d.status === "승인").length,
  };
}
export function clientReport(p: ClientProject) {
  const m = clientMetrics(p);
  return [
    `# ${p.name}`,
    `구분: ${{ client: "실제 고객 프로젝트", sample: "시연 샘플", reference: "현장 참고자료" }[p.classification]}`,
    `고객/범위: ${p.client}`,
    `자료 기준일: ${p.asOf || "미확인"}`,
    "",
    p.summary,
    "",
    `테스트 성공 ${m.passed}/${m.total} · 성공률 ${m.passRate === null ? "미확인" : m.passRate + "%"} · 실패 ${m.failed}`,
    `미완료 이슈 ${m.openIssues}건 · 승인 산출물 ${m.approved}건`,
    "",
    "## 일정",
    ...p.milestones.map(
      (x) =>
        `- ${x.name}: ${x.start || "미정"} ~ ${x.finish || "미정"} / ${x.status} / ${x.owner || "담당 미지정"}`,
    ),
    "",
    "## 이슈·의사결정",
    ...p.issues.map(
      (x) =>
        `- [${x.priority}/${x.status}] ${x.title} / ${x.owner || "담당 미지정"} / ${x.due || "기한 미지정"}\n  근거: ${x.evidence}`,
    ),
    "",
    "## 산출물·검수",
    ...p.deliverables.map((d) => `- ${d.name}: ${d.status} / ${d.evidence}`),
    "",
    "기록된 기준일의 자료입니다. 과거 일정 경과를 현재 지연으로 판정하지 않으며 시연 수치는 실제 고객 실적으로 집계하지 않습니다.",
  ].join("\n");
}
