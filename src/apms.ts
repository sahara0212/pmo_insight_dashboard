// N7. PMS 연동 계층: 사업에 이미 있는 관리 시스템(APMS, Jira, Confluence, MS Project WBS 등)을 대체하지 않고,
// 그 데이터를 읽기 전용으로 받아 PMO Insight의 분석·보고 계층에 올린다. PMO가 같은 내용을 다시 입력하지 않게 하는 것이 목적이다.
// 실제 스키마는 사업마다 다르므로, 내보내기 파일(CSV·JSON)의 열 이름을 대장 필드에 연결하는 매핑 방식으로 받는다.
// 받은 행에는 모두 "<원천>:<원천 ID>" 근거를 붙이고, 같은 원천에서 다시 받으면 갱신한다.
import type { ClientProject } from "./clientPMO";
import {
  emptyGovernance, type AuditFinding, type MethodTemplate, type Party, type ReportDoc, type Requirement, type Staff, type Ticket,
  type WbsTask,
} from "./governance";

export const PMS_SOURCES = {
  Jira: { label: "Jira", hint: "이슈 내보내기(CSV). 질의·요청·결함·이슈 티켓", entities: ["tickets", "issues"] },
  WBS: { label: "WBS(MS Project·엑셀)", hint: "작업 목록(CSV). 계획·기준선·실적·진척률·담당", entities: ["wbs"] },
  Confluence: { label: "Confluence", hint: "페이지 목록(CSV·JSON). 주간보고·회의록·위원회 보고", entities: ["docs"] },
  APMS: { label: "APMS", hint: "요구사항·산출물·인력·감리 지적 내보내기", entities: ["requirements", "deliverables", "staff", "audits", "issues"] },
} as const;
export type PmsSource = keyof typeof PMS_SOURCES;
export const isImported = (evidence: string) => /^(APMS|Jira|WBS|Confluence):/.test(evidence);

export const APMS_ENTITIES = {
  wbs: { label: "WBS 작업", fields: ["id", "name", "owner", "party", "kind", "planStart", "planFinish", "baselineFinish", "actualFinish", "progress"] },
  tickets: { label: "티켓", fields: ["id", "title", "type", "status", "priority", "assignee", "reporter", "created", "resolved", "reopened"] },
  docs: { label: "보고서·회의록", fields: ["id", "title", "kind", "date", "author"] },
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
  id: ["id", "ID", "번호", "식별자", "요구사항ID", "이슈ID", "Issue key", "Key", "WBS", "Unique ID", "Page ID"],
  title: ["title", "제목", "명칭", "요구사항명", "이슈명", "지적사항", "Summary", "요약", "Title"],
  name: ["name", "이름", "성명", "산출물명", "Task Name", "Name", "작업명", "작업 이름"],
  status: ["status", "상태", "진행상태", "Status"],
  type: ["type", "유형", "Issue Type", "이슈 유형"],
  assignee: ["assignee", "담당자", "Assignee"],
  reporter: ["reporter", "보고자", "Reporter", "요청자"],
  created: ["created", "생성일", "Created", "등록일"],
  resolved: ["resolved", "해결일", "Resolved", "완료일"],
  reopened: ["reopened", "재오픈", "Reopen Count", "재오픈 횟수"],
  party: ["party", "구분", "주체", "발주/수행"],
  kind: ["kind", "작업유형", "업무유형", "Type"],
  planStart: ["planStart", "Start", "시작", "계획시작", "시작 날짜"],
  planFinish: ["planFinish", "Finish", "완료", "계획종료", "완료 날짜"],
  baselineFinish: ["baselineFinish", "Baseline Finish", "기준 완료", "기준선 종료"],
  actualFinish: ["actualFinish", "Actual Finish", "실제 완료", "실적종료"],
  progress: ["progress", "% Complete", "진척률", "완료율", "% 완료"],
  date: ["date", "Created", "작성일", "생성일", "Last Modified"],
  author: ["author", "Creator", "작성자", "Author"],
  source: ["source", "출처", "근거"],
  priority: ["priority", "우선순위", "중요도"],
  owner: ["owner", "담당", "담당자", "Resource Names", "리소스 이름"],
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
const MONTHS: Record<string, string> = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };
// Jira(01/Dec/26 10:00 AM), MS Project(2026-12-01 09:00, 2026/12/01), 한글(2026. 12. 1.) 날짜를 YYYY-MM-DD로
export function toDay(v: string): string | null {
  const s = v.trim();
  let m = s.match(/^(\d{4})[-/.]\s?(\d{1,2})[-/.]\s?(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})\/([A-Za-z]{3})\/(\d{2,4})/);
  if (m && MONTHS[m[2].toLowerCase()]) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${MONTHS[m[2].toLowerCase()]}-${m[1].padStart(2, "0")}`;
  return null;
}
const day = toDay;
const n = (v: string) => (Number.isFinite(Number(String(v).replace(/[%,\s]/g, ""))) ? Number(String(v).replace(/[%,\s]/g, "")) : 0);
// 담당자·부서 이름으로 발주사·수행사를 구분한다. 명시된 구분 열이 있으면 그것을 쓴다.
export function inferParty(explicit: string, who: string, keywords: string[]): Party {
  if (/발주|고객|client/i.test(explicit)) return "발주사";
  if (/수행|vendor|사업자/i.test(explicit)) return "수행사";
  if (/공동|joint/i.test(explicit)) return "공동";
  return keywords.some((k) => k && who.includes(k)) ? "발주사" : "수행사";
}
const ticketType = (v: string): Ticket["type"] => (/bug|결함|defect/i.test(v) ? "결함" : /question|질의|문의/i.test(v) ? "질의" : /request|요청|change/i.test(v) ? "요청" : /issue|이슈|risk/i.test(v) ? "이슈" : "작업");
const wbsKind = (v: string, name: string): WbsTask["kind"] => {
  const s = `${v} ${name}`;
  if (/현업.*테스트|인수.*테스트|UAT/i.test(s)) return "현업테스트";
  if (/테스트|시험|test/i.test(s)) return "개발테스트";
  if (/업무정의|요건|요구사항.*(확정|정의)|사양 확정/.test(s)) return "업무정의";
  if (/결정|승인|의사결정/.test(s)) return "의사결정";
  if (/설계|design/i.test(s)) return "설계";
  if (/이행|전환|오픈|개통|cutover/i.test(s)) return "이행";
  if (/보고/.test(s)) return "보고";
  if (/개발|구현|build|dev/i.test(s)) return "개발";
  return "기타";
};
const docKind = (v: string, title: string): ReportDoc["kind"] => {
  const s = `${v} ${title}`;
  if (/위원회|steer/i.test(s)) return "위원회보고";
  if (/이행/.test(s)) return "이행보고서";
  if (/주간|weekly/i.test(s)) return "주간보고";
  if (/월간|monthly/i.test(s)) return "월간보고";
  if (/회의록|minutes/i.test(s)) return "회의록";
  return "기타";
};

export type ApmsResult = { project: ClientProject; added: number; updated: number; skipped: number };
// 같은 ID는 갱신, 새 ID는 추가. PMO Insight에서 직접 입력한 기록(근거가 APMS가 아닌 행)은 건드리지 않는다.
export function importApms(project: ClientProject, entity: ApmsEntity, rows: Record<string, string>[], map: ApmsMapping, exportedOn: string | null, source: PmsSource = "APMS", template?: Pick<MethodTemplate, "clientKeywords">): ApmsResult {
  const get = (r: Record<string, string>, f: string) => (map[f] ? r[map[f]] ?? "" : "");
  const evidence = (id: string) => `${source}:${id}${exportedOn ? ` (${exportedOn} 내보내기)` : ""}`;
  const keywords = template?.clientKeywords ?? [];
  const g = project.governance ?? emptyGovernance();
  let added = 0, updated = 0, skipped = 0;
  function upsert<T extends { id: string; evidence: string }>(list: T[], items: T[]): T[] {
    const next = [...list];
    for (const item of items) {
      const i = next.findIndex((x) => x.id === item.id);
      if (i < 0) { next.push(item); added++; }
      else if (isImported(next[i].evidence)) { next[i] = { ...next[i], ...item }; updated++; }
      else skipped++;
    }
    return next;
  }
  const valid = rows.filter((r) => get(r, "id").trim());
  skipped += rows.length - valid.length;
  const p = { ...project };
  if (entity === "wbs") {
    const items: WbsTask[] = valid.map((r) => ({ id: get(r, "id"), name: get(r, "name") || "(작업명 없음)", owner: get(r, "owner"), party: inferParty(get(r, "party"), get(r, "owner"), keywords), kind: wbsKind(get(r, "kind"), get(r, "name")), planStart: day(get(r, "planStart")), planFinish: day(get(r, "planFinish")), baselineFinish: day(get(r, "baselineFinish")), actualFinish: day(get(r, "actualFinish")), progress: Math.min(100, Math.max(0, n(get(r, "progress")))), evidence: evidence(get(r, "id")) }));
    p.governance = { ...g, wbs: upsert(g.wbs, items) };
  } else if (entity === "tickets") {
    const items: Ticket[] = valid.map((r) => { const status = get(r, "status"); const resolved = day(get(r, "resolved")); return { id: get(r, "id"), type: ticketType(get(r, "type")), title: get(r, "title") || "(제목 없음)", raisedBy: inferParty("", get(r, "reporter"), keywords), assignedTo: inferParty("", get(r, "assignee"), keywords), assignee: get(r, "assignee"), priority: get(r, "priority") || "—", status: status || "—", created: day(get(r, "created")), resolved: resolved ?? (/done|closed|resolved|완료|종료/i.test(status) ? exportedOn : null), reopened: Math.max(0, Math.round(n(get(r, "reopened")))), evidence: evidence(get(r, "id")) }; });
    p.governance = { ...g, tickets: upsert(g.tickets, items) };
  } else if (entity === "docs") {
    const items: ReportDoc[] = valid.map((r) => ({ id: get(r, "id"), kind: docKind(get(r, "kind"), get(r, "title")), title: get(r, "title") || "(제목 없음)", date: day(get(r, "date")), author: get(r, "author"), evidence: evidence(get(r, "id")) }));
    p.governance = { ...g, docs: upsert(g.docs, items) };
  } else if (entity === "requirements") {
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
  if (added + updated) {
    const gg = p.governance ?? emptyGovernance();
    const name = source === "WBS" ? "WBS(MS Project)" : source;
    p.governance = { ...gg, sources: [...gg.sources.filter((x) => x.name !== name), { name, importedOn: exportedOn, rows: valid.length }] };
  }
  return { project: p, added, updated, skipped };
}
