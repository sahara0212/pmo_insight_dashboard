export type Source = {
  kind: "github" | "local";
  location: string;
  verified: boolean;
  branch?: string;
  commit?: string;
  documents: { label: string; location: string }[];
};
export type ProjectAction = {
  priority: "P1" | "P2" | "P3";
  title: string;
  basis: string;
  url?: string;
};
export type PortfolioProject = {
  id: string;
  name: string;
  category: string;
  stage: "GitHub 관리" | "로컬 개발" | "지원 자산" | "보류";
  sources: Source[];
  actions: ProjectAction[];
  summary: string;
  service?: {
    url: string;
    status: number | null;
    checkedAt: string;
    note: string;
  };
  lastActivity?: string;
};
export type PortfolioSnapshot = {
  kind: "project-portfolio-v1";
  checkedAt: string;
  scope: string;
  projects: PortfolioProject[];
};
const stages = new Set(["GitHub 관리", "로컬 개발", "지원 자산", "보류"]);
const str = (v: unknown): v is string =>
  typeof v === "string" && v.length <= 10000;
export const safeWebUrl = (value: unknown): value is string => {
  try {
    return (
      typeof value === "string" &&
      ["http:", "https:"].includes(new URL(value).protocol)
    );
  } catch {
    return false;
  }
};
// Imported files remain untrusted until every nested field used by the UI is checked.
export function parsePortfolio(value: unknown): PortfolioSnapshot {
  const x = value as PortfolioSnapshot;
  if (
    !x ||
    x.kind !== "project-portfolio-v1" ||
    !str(x.checkedAt) ||
    !Number.isFinite(Date.parse(x.checkedAt)) ||
    !str(x.scope) ||
    !Array.isArray(x.projects) ||
    !x.projects.length ||
    x.projects.length > 500
  )
    throw new Error("지원되는 프로젝트 조사 JSON 형식이 아닙니다.");
  const ids = new Set<string>();
  for (const p of x.projects) {
    if (
      !p ||
      !str(p.id) ||
      !p.id ||
      ids.has(p.id) ||
      !str(p.name) ||
      !str(p.category) ||
      !str(p.summary) ||
      !stages.has(p.stage) ||
      !Array.isArray(p.sources) ||
      !Array.isArray(p.actions)
    )
      throw new Error("프로젝트 필드 또는 중복 ID를 확인하세요.");
    ids.add(p.id);
    if (p.lastActivity && !Number.isFinite(Date.parse(p.lastActivity)))
      throw new Error("프로젝트 활동 날짜가 올바르지 않습니다.");
    for (const s of p.sources) {
      if (
        !s ||
        !["github", "local"].includes(s.kind) ||
        !str(s.location) ||
        typeof s.verified !== "boolean" ||
        !Array.isArray(s.documents) ||
        (s.kind === "github" && !safeWebUrl(s.location)) ||
        (s.branch !== undefined && !str(s.branch)) ||
        (s.commit !== undefined && !str(s.commit))
      )
        throw new Error("자료 출처가 올바르지 않습니다.");
      for (const d of s.documents)
        if (
          !d ||
          !str(d.label) ||
          !str(d.location) ||
          (s.kind === "github" && !safeWebUrl(d.location))
        )
          throw new Error("문서 출처가 올바르지 않습니다.");
    }
    for (const a of p.actions)
      if (
        !a ||
        !["P1", "P2", "P3"].includes(a.priority) ||
        !str(a.title) ||
        !str(a.basis) ||
        (a.url !== undefined && !safeWebUrl(a.url))
      )
        throw new Error("대응 안건이 올바르지 않습니다.");
    if (
      p.service &&
      (!safeWebUrl(p.service.url) ||
        !(
          p.service.status === null ||
          (Number.isInteger(p.service.status) &&
            p.service.status >= 100 &&
            p.service.status <= 599)
        ) ||
        !str(p.service.note) ||
        !Number.isFinite(Date.parse(p.service.checkedAt)))
    )
      throw new Error("서비스 점검 정보가 올바르지 않습니다.");
  }
  return x;
}
export function portfolioMetrics(snapshot: PortfolioSnapshot) {
  const projects = snapshot.projects.filter((p) => p.stage !== "지원 자산");
  const sources = snapshot.projects.flatMap((p) => p.sources);
  return {
    projects: projects.length,
    assets: snapshot.projects.length - projects.length,
    repos: new Set(
      sources.filter((s) => s.kind === "github").map((s) => s.location),
    ).size,
    local: new Set(
      sources
        .filter((s) => s.kind === "local" && s.verified)
        .map((s) => s.location),
    ).size,
    documents: new Set(
      sources.flatMap((s) => s.documents.map((d) => d.location)),
    ).size,
    responding: projects.filter(
      (p) =>
        p.service?.status && p.service.status >= 200 && p.service.status < 400,
    ).length,
    p1: projects
      .filter((p) => p.stage !== "보류")
      .flatMap((p) => p.actions.filter((a) => a.priority === "P1")).length,
  };
}
export function selectSnapshotData(values: unknown[]) {
  let portfolio: PortfolioSnapshot | null = null;
  let analysis: unknown = null;
  for (const value of values) {
    if ((value as { kind?: string })?.kind === "project-portfolio-v1") {
      if (!portfolio)
        try {
          portfolio = parsePortfolio(value);
        } catch {
          /* Ignore malformed history without exposing another user's data. */
        }
    } else if (
      !analysis &&
      (value as any)?.dashboard &&
      Array.isArray((value as any)?.steerCo)
    )
      analysis = value;
  }
  return { portfolio, analysis };
}
