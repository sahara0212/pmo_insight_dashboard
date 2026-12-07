// N7. APMS 연동 계층: 감리·PMO 수행사가 이미 쓰는 관리 시스템(APMS)을 대체하지 않고,
// 그 데이터를 읽기 전용으로 받아 PMO Insight의 분석·보고 계층에 올린다.
// APMS의 실제 스키마는 첫 미팅에서 확인하므로, 여기서는 내보내기 파일(CSV·JSON)의 열 이름을
// 대장 필드에 연결하는 매핑 방식으로 받는다. 받은 행에는 모두 "APMS:<원천 ID>" 근거를 붙인다.
import type { ClientProject } from "./clientPMO";
import { emptyGovernance, type Requirement, type Staff, type AuditFinding } from "./governance";

export const APMS_ENTITIES = {
  requirements: { label: "요구사항", fields: ["id", "title", "status", "source"] },
  issues: { label: "이슈", fields: ["id", "title", "priority", "status", "owner", "due"] },
  deliverables: { label: "산출물", fields: ["id", "name", "status"] },
  staff: { label: "투입인력", fields: ["id", "name", "role", "grade", "planMM", "actualMM"] },
  audits: { label: "감리 지적", fields: ["id", "title", "area", "recClass", "status", "due"] },
} as const;
export type ApmsEntity = keyof typeof APMS_ENTITIES;
export type ApmsMapping = Record<string, string>;

// 따옴표·쉼표가 든 칸을 지원하는 단순 CSV 파서
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  const [head, ...body] = rows;
  if (!head) return [];
  const keys = head.map((h) => h.replace(/^﻿/, "").trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

// 열 이름이 같으면 자동으로 연결하고, 흔한 한글 열 이름도 추정한다. 추정은 화면에서 확인·수정한다.
const GUESS: Record<string, string[]> = {
  id: ["id", "ID", "번호", "식별자", "요구사항ID", "이슈ID"],
  title: ["title", "제목", "명칭", "요구사항명", "이슈명", "지적사항"],
  name: ["name", "이름", "성명", "산출물명"],
  status: ["status", "상태", "진행상태"],
  source: ["source", "출처", "근거"],
  priority: ["priority", "우선순위", "중요도"],
  owner: ["owner", "담당", "담당자"],
  due: ["due", "기한", "완료예정일", "조치기한"],
  role: ["role", "역할", "담당업무"],
  grade: ["grade", "등급"],
  planMM: ["planMM", "계획MM", "계획 M/M"],
  actualMM: ["actualMM", "투입MM", "실적 M/M"],
  area: ["area", "영역", "감리영역"],
  recClass: ["recClass", "개선권고", "권고유형"],
};
export function guessMapping(entity: ApmsEntity, columns: string[]): ApmsMapping {
  return Object.fromEntries(
    APMS_ENTITIES[entity].fields.map((f) => [f, columns.find((c) => (GUESS[f] ?? [f]).some((g) => c.replace(/\s/g, "") === g.replace(/\s/g, ""))) ?? ""]),
  );
}

const pick = <T extends string>(v: string, list: readonly T[], fallback: T): T => ((list as readonly string[]).includes(v) ? (v as T) : fallback);
const day = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const n = (v: string) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export type ApmsResult = { project: ClientProject; added: number; updated: number; skipped: number };
// 같은 ID는 갱신, 새 ID는 추가. PMO Insight에서 직접 입력한 기록(근거가 APMS가 아닌 행)은 건드리지 않는다.
export function importApms(project: ClientProject, entity: ApmsEntity, rows: Record<string, string>[], map: ApmsMapping, exportedOn: string | null): ApmsResult {
  const get = (r: Record<string, string>, f: string) => (map[f] ? r[map[f]] ?? "" : "");
  const evidence = (id: string) => `APMS:${id}${exportedOn ? ` (${exportedOn} 내보내기)` : ""}`;
  const g = project.governance ?? emptyGovernance();
  let added = 0, updated = 0, skipped = 0;
  function upsert<T extends { id: string; evidence: string }>(list: T[], items: T[]): T[] {
    const next = [...list];
    for (const item of items) {
      const i = next.findIndex((x) => x.id === item.id);
      if (i < 0) { next.push(item); added++; }
      else if (next[i].evidence.startsWith("APMS:")) { next[i] = { ...next[i], ...item }; updated++; }
      else skipped++;
    }
    return next;
  }
  const valid = rows.filter((r) => get(r, "id").trim());
  skipped += rows.length - valid.length;
  const p = { ...project };
  if (entity === "requirements") {
    const items: Requirement[] = valid.map((r) => ({ id: get(r, "id"), title: get(r, "title") || "(제목 없음)", source: get(r, "source") || "APMS", kind: "기능", status: pick(get(r, "status"), ["식별", "분석", "설계", "구현", "시험", "완료", "제외"] as const, "식별"), design: "", testAreas: [], deliverableIds: [], evidence: evidence(get(r, "id")) }));
    p.governance = { ...g, requirements: upsert(g.requirements, items) };
  } else if (entity === "staff") {
    const items: Staff[] = valid.map((r) => { const grade = pick(get(r, "grade"), ["초급", "중급", "고급", "특급"] as const, "중급"); return { id: get(r, "id"), name: get(r, "name") || "(이름 없음)", role: get(r, "role"), reqGrade: grade, grade, planMM: n(get(r, "planMM")), actualMM: n(get(r, "actualMM")), rate: 0, status: "투입", changedOn: null, replacement: "", approval: "해당없음", evidence: evidence(get(r, "id")) }; });
    p.governance = { ...g, staff: upsert(g.staff, items) };
  } else if (entity === "audits") {
    const items: AuditFinding[] = valid.map((r) => ({ id: get(r, "id"), round: "APMS", stage: "설계", area: pick(get(r, "area"), ["사업관리", "응용시스템", "데이터베이스", "시스템구조", "보안"] as const, "사업관리"), viewpoint: "산출물", title: get(r, "title") || "(지적 내용 없음)", recClass: pick(get(r, "recClass"), ["필수", "협의", "권고"] as const, "협의"), term: "단기", plan: "", owner: "", due: day(get(r, "due")), status: pick(get(r, "status"), ["조치중", "조치완료", "반영불가"] as const, "조치중"), confirmed: false, requirementIds: [], deliverableIds: [], evidence: evidence(get(r, "id")) }));
    p.governance = { ...g, audits: upsert(g.audits, items) };
  } else if (entity === "issues") {
    const items = valid.map((r) => ({ id: get(r, "id"), title: get(r, "title") || "(제목 없음)", priority: pick(get(r, "priority"), ["P1", "P2", "P3"] as const, "P2"), owner: get(r, "owner"), due: day(get(r, "due")), status: pick(get(r, "status"), ["미확인", "대기", "진행", "완료"] as const, "미확인"), evidence: evidence(get(r, "id")) }));
    p.issues = upsert(project.issues, items);
  } else {
    const items = valid.map((r) => ({ id: get(r, "id"), name: get(r, "name") || "(이름 없음)", status: pick(get(r, "status"), ["미확인", "작성중", "검토중", "승인"] as const, "미확인"), evidence: evidence(get(r, "id")) }));
    p.deliverables = upsert(project.deliverables, items);
  }
  return { project: p, added, updated, skipped };
}
