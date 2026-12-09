// 저장 구조: 계정 전체를 문서 하나에 넣던 방식(client-pmo-v1, 800KB 한도)에서 사업별 문서로 바꾼다.
// 기존 Firestore 규칙(analysis_results: 본인 문서 생성·읽기·삭제)을 그대로 쓰기 위해, 같은 컬렉션에
// 종류(kind)가 다른 기록을 추가만 하고, 읽을 때 시간순으로 겹쳐 현재 상태를 만든다.
//  - client-pmo-v1: 예전 전체 스냅샷(읽기 전용 호환)
//  - client-pmo-project-v1: 사업 하나의 최신본
//  - client-pmo-project-deleted-v1: 사업 삭제 표시
//  - client-pmo-template-v1: 방법론 템플릿
// 기록은 덮어쓰지 않고 쌓이므로 사업별 저장 이력이 그대로 남는다.
import { parseClients, type ClientProject, type ClientSnapshot } from "./clientPMO";
import { parseTemplate, type MethodTemplate } from "./governance";

export const PROJECT_KIND = "client-pmo-project-v1";
export const DELETED_KIND = "client-pmo-project-deleted-v1";
export const TEMPLATE_KIND = "client-pmo-template-v1";
export const DOC_LIMIT = 800000; // Firestore 문서 1MB 한도 아래로 여유

export type StoredRecord = { createdAt: string; value: unknown };
export type Write =
  | { kind: typeof PROJECT_KIND; projectId: string; project: ClientProject }
  | { kind: typeof DELETED_KIND; projectId: string }
  | { kind: typeof TEMPLATE_KIND; template: MethodTemplate };

const one = (p: unknown): ClientProject =>
  parseClients({ kind: "client-pmo-v1", checkedAt: new Date(0).toISOString(), projects: [p] }).projects[0];

// 저장 기록들을 시간순으로 겹쳐 현재 상태를 만든다. 형식이 깨진 기록은 건너뛴다.
export function assemble(records: StoredRecord[]): ClientSnapshot | null {
  const ordered = [...records].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const projects = new Map<string, ClientProject>();
  let template: MethodTemplate | undefined;
  let checkedAt: string | null = null;
  for (const r of ordered) {
    const v = r.value as { kind?: string; projectId?: string; project?: unknown; template?: unknown };
    if (!v || typeof v !== "object") continue;
    try {
      if (v.kind === "client-pmo-v1") {
        const s = parseClients(v);
        projects.clear();
        for (const p of s.projects) projects.set(p.id, p);
        if (s.template) template = s.template;
      } else if (v.kind === PROJECT_KIND) {
        const p = one(v.project);
        projects.set(p.id, p); // 기존 사업이면 목록 자리를 유지한 채 내용만 바꾼다
      } else if (v.kind === DELETED_KIND && typeof v.projectId === "string") {
        projects.delete(v.projectId);
      } else if (v.kind === TEMPLATE_KIND) {
        template = parseTemplate(v.template);
      } else continue;
      checkedAt = r.createdAt;
    } catch {
      // 깨진 기록은 무시하고 다음 기록으로 진행
    }
  }
  if (!checkedAt) return null;
  return { kind: "client-pmo-v1", checkedAt, projects: [...projects.values()], ...(template ? { template } : {}) };
}

// 직전 저장본과 비교해 바뀐 사업·삭제된 사업·바뀐 템플릿만 기록으로 만든다.
export function diff(prev: ClientSnapshot | null, next: ClientSnapshot): Write[] {
  const before = new Map((prev?.projects ?? []).map((p) => [p.id, JSON.stringify(p)]));
  const out: Write[] = [];
  for (const p of next.projects)
    if (before.get(p.id) !== JSON.stringify(p)) out.push({ kind: PROJECT_KIND, projectId: p.id, project: p });
  const ids = new Set(next.projects.map((p) => p.id));
  for (const id of before.keys()) if (!ids.has(id)) out.push({ kind: DELETED_KIND, projectId: id });
  if (next.template && JSON.stringify(next.template) !== JSON.stringify(prev?.template)) out.push({ kind: TEMPLATE_KIND, template: next.template });
  return out;
}

export function sizeOf(w: Write) {
  return new TextEncoder().encode(JSON.stringify(w)).length;
}
