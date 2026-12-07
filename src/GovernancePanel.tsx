import { useMemo, useState } from "react";
import type { ClientProject } from "./clientPMO";
import {
  AUDIT_AREAS, AUDIT_SEVERITY, AUDIT_STATUS, AUDIT_VIEW, CHANGE_STATUS, DIRECTIVE_STATUS, MODULES, PMO_TYPES,
  REQ_KINDS, REQ_STATUS, RISK_STATUS, RISK_STRATEGY, SAMPLE_QUESTIONS, answer, auditSummary, changeImpact,
  directiveStatus, emptyGovernance, periodicReport, requiredDeliverableGaps, riskLevel, riskScore, riskSummary,
  scopeDrift, traceability, type Governance, type MethodTemplate, type ModuleId,
} from "./governance";

export type GovMode = "trace" | "directives" | "risks" | "audit" | "report" | "ask" | "template";
const panel = "rounded-2xl border border-slate-800 bg-[#101720] p-5 md:p-6";
const input = "bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-sm w-full";
const th = "text-left text-xs font-medium text-slate-400 py-2 pr-3 whitespace-nowrap";
const td = "py-2 pr-3 align-top";
const btn = "border border-slate-700 hover:bg-slate-800 px-3 py-1.5 rounded-lg text-sm";
const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

function Stat({ label, value, note, warn }: { label: string; value: string; note?: string; warn?: boolean }) {
  return (
    <section className={panel}>
      <h3 className="text-sm text-slate-400">{label}</h3>
      <p className={`text-3xl font-bold mt-3 ${warn ? "text-amber-300" : "text-white"}`}>{value}</p>
      {note && <p className="text-xs text-slate-500 mt-2">{note}</p>}
    </section>
  );
}
function Select<T extends string>({ value, options, onChange, label }: { value: T; options: readonly T[]; onChange: (v: T) => void; label: string }) {
  return (
    <select aria-label={label} className={input} value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
}
function Field({ value, onChange, label, type = "text" }: { value: string; onChange: (v: string) => void; label: string; type?: string }) {
  return <input aria-label={label} type={type} className={input} value={value} onChange={(e) => onChange(e.target.value)} />;
}

export default function GovernancePanel({
  project, template, mode, onChange, onTemplate,
}: {
  project: ClientProject;
  template: MethodTemplate;
  mode: GovMode;
  onChange: (p: ClientProject) => void;
  onTemplate: (t: MethodTemplate) => void;
}) {
  const g = project.governance ?? emptyGovernance();
  const set = (patch: Partial<Governance>) => onChange({ ...project, governance: { ...g, ...patch } });
  const moduleOff = mode !== "template" && template.modules[mode as ModuleId] === false;
  if (moduleOff)
    return <section className={panel}><p className="text-sm text-slate-400">「{MODULES[mode as ModuleId]}」 모듈은 현재 방법론 템플릿에서 꺼져 있습니다. 방법론 템플릿 탭에서 켤 수 있습니다.</p></section>;
  return (
    <div className="space-y-6">
      {mode === "trace" && <Trace project={project} g={g} set={set} template={template} />}
      {mode === "directives" && <Directives project={project} g={g} set={set} />}
      {mode === "risks" && <Risks project={project} g={g} set={set} />}
      {mode === "audit" && <Audit project={project} g={g} set={set} />}
      {mode === "report" && <Report project={project} template={template} />}
      {mode === "ask" && <Ask project={project} />}
      {mode === "template" && <Template project={project} template={template} onTemplate={onTemplate} />}
    </div>
  );
}

export function GovernanceSummary({ project }: { project: ClientProject }) {
  const t = traceability(project), d = directiveStatus(project), r = riskSummary(project), a = auditSummary(project), s = scopeDrift(project);
  if (!project.governance) return null;
  const items = [
    { label: "요구사항 시험 연결률", value: t.coverage === null ? "—" : `${t.coverage}%`, note: `미연결 ${t.noTest.length}건`, warn: t.noTest.length > 0 },
    { label: "미이행 지시", value: `${d.open.length}건`, note: `기한 경과 ${d.overdue.length}건`, warn: d.overdue.length > 0 },
    { label: "높은 위험", value: `${r.high.length}건`, note: `진행 중 ${r.open.length}건`, warn: r.high.length > 0 },
    { label: "미종결 감리 지적", value: `${a.open.length}건`, note: `중대 ${a.critical.length}건 · 변경 대기 ${s.pending.length}건`, warn: a.critical.length > 0 },
  ];
  return (
    <section className={panel}>
      <h3 className="text-lg font-semibold text-white">PMO 관리 대장 요약</h3>
      <p className="text-xs text-slate-500 mt-1 mb-4">요구사항 추적·결정 지시·위험·감리 대장 기준 · 자료 기준일 {project.asOf ?? "미확인"}</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">{items.map((x) => <div key={x.label} className="bg-slate-900 rounded-xl p-4"><p className="text-xs text-slate-400">{x.label}</p><p className={`text-2xl mt-2 ${x.warn ? "text-amber-300" : "text-white"}`}>{x.value}</p><p className="text-xs text-slate-500 mt-1">{x.note}</p></div>)}</div>
    </section>
  );
}

type Sub = { project: ClientProject; g: Governance; set: (p: Partial<Governance>) => void };

function Trace({ project, g, set, template }: Sub & { template: MethodTemplate }) {
  const t = traceability(project);
  const gaps = requiredDeliverableGaps(project, template).filter((x) => x.missing.length);
  const upd = (id: string, patch: Record<string, unknown>) => set({ requirements: g.requirements.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  const [onlyGaps, setOnlyGaps] = useState(false);
  const rows = onlyGaps ? t.rows.filter((x) => !x.testLinked || !x.deliverableLinked || x.failedTests > 0) : t.rows;
  return (
    <>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat label="관리 요구사항" value={`${t.total}건`} note={`제외 ${t.excluded}건 별도 · 완료 ${t.done}건`} />
        <Stat label="시험 연결률" value={t.coverage === null ? "—" : `${t.coverage}%`} note="시험 영역이 실제 시험 기록과 연결된 비율" warn={t.coverage !== null && t.coverage < 100} />
        <Stat label="시험 미연결" value={`${t.noTest.length}건`} note="검사 전 과업 이행 점검 대상" warn={t.noTest.length > 0} />
        <Stat label="시험 실패 연결" value={`${t.withFailures.length}건`} note="연결된 시험 영역에 실패가 있는 요구사항" warn={t.withFailures.length > 0} />
      </div>
      <section className={panel}>
        <div className="flex flex-wrap justify-between gap-3 items-center mb-4">
          <div><h3 className="text-lg font-semibold text-white">요구사항 추적 매트릭스</h3><p className="text-xs text-slate-400 mt-1">요구사항 → 설계 → 시험 영역 → 산출물. 시험 영역 이름은 통합시험 기록의 영역명과 같아야 연결됩니다.</p></div>
          <div className="flex gap-2">
            <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={onlyGaps} onChange={(e) => setOnlyGaps(e.target.checked)} />빈 곳만 보기</label>
            <button className={btn} onClick={() => set({ requirements: [...g.requirements, { id: uid("REQ"), title: "새 요구사항", source: "", kind: "기능", status: "식별", design: "", testAreas: [], deliverableIds: [], evidence: "운영자 직접 등록" }] })}>요구사항 추가</button>
          </div>
        </div>
        <div className="overflow-x-auto"><table className="w-full text-sm min-w-[1000px]">
          <thead><tr><th className={th}>ID</th><th className={th}>요구사항</th><th className={th}>출처</th><th className={th}>유형</th><th className={th}>상태</th><th className={th}>시험 영역(쉼표)</th><th className={th}>산출물</th><th className={th}>판정</th></tr></thead>
          <tbody className="divide-y divide-slate-800">{rows.map(({ requirement: r, testLinked, missingTestAreas, failedTests, docs }) => (
            <tr key={r.id}>
              <td className={`${td} font-mono text-xs text-slate-400`}>{r.id}</td>
              <td className={td}><Field label="요구사항" value={r.title} onChange={(v) => upd(r.id, { title: v })} /></td>
              <td className={`${td} w-28`}><Field label="출처" value={r.source} onChange={(v) => upd(r.id, { source: v })} /></td>
              <td className={`${td} w-24`}><Select label="유형" value={r.kind} options={REQ_KINDS} onChange={(v) => upd(r.id, { kind: v })} /></td>
              <td className={`${td} w-24`}><Select label="상태" value={r.status} options={REQ_STATUS} onChange={(v) => upd(r.id, { status: v })} /></td>
              <td className={`${td} w-44`}><Field label="시험 영역" value={r.testAreas.join(", ")} onChange={(v) => upd(r.id, { testAreas: list(v) })} /></td>
              <td className={`${td} w-56`}>
                <div className="flex flex-wrap gap-1">{project.deliverables.map((d) => {
                  const on = r.deliverableIds.includes(d.id);
                  return <button key={d.id} aria-pressed={on} onClick={() => upd(r.id, { deliverableIds: on ? r.deliverableIds.filter((x) => x !== d.id) : [...r.deliverableIds, d.id] })} className={`text-[11px] px-2 py-0.5 rounded border ${on ? "border-teal-400 text-teal-200" : "border-slate-700 text-slate-500"}`}>{d.name}</button>;
                })}</div>
              </td>
              <td className={`${td} text-xs w-40`}>
                {!testLinked && <p className="text-amber-300">시험 미연결{missingTestAreas.length ? `: ${missingTestAreas.join(", ")} 기록 없음` : ""}</p>}
                {failedTests > 0 && <p className="text-rose-300">시험 실패 {failedTests}건</p>}
                {!docs.length && <p className="text-amber-300">산출물 미연결</p>}
                {testLinked && !failedTests && docs.length > 0 && <p className="text-teal-300">연결 정상</p>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
        {!g.requirements.length && <p className="text-sm text-slate-400 py-6 text-center">등록된 요구사항이 없습니다. RFP·요구사항 정의서에서 요구사항을 추가하세요.</p>}
      </section>
      <section className={panel}>
        <h3 className="text-lg font-semibold text-white">방법론 기준 필수 산출물 점검</h3>
        <p className="text-xs text-slate-400 mt-1 mb-4">{template.owner}의 단계별 필수 산출물과 등록된 산출물 이름을 대조합니다.</p>
        {gaps.length ? <ul className="space-y-2 text-sm">{gaps.map((x) => <li key={x.phase}><span className="text-white">{x.phase}</span> <span className="text-slate-400">미등록 {x.missing.length}/{x.total}:</span> <span className="text-amber-200">{x.missing.join(", ")}</span></li>)}</ul> : <p className="text-sm text-teal-300">모든 단계의 필수 산출물이 등록되어 있습니다.</p>}
      </section>
    </>
  );
}

function Directives({ project, g, set }: Sub) {
  const d = directiveStatus(project);
  const overdue = new Set(d.overdue.map((x) => x.id));
  const updDecision = (id: string, patch: Record<string, unknown>) => set({ decisions: g.decisions.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const updDirective = (decId: string, id: string, patch: Record<string, unknown>) =>
    set({ decisions: g.decisions.map((x) => (x.id === decId ? { ...x, directives: x.directives.map((y) => (y.id === id ? { ...y, ...patch } : y)) } : x)) });
  return (
    <>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat label="결정사항" value={`${g.decisions.length}건`} note="회의별 결정 기록" />
        <Stat label="미이행 지시" value={`${d.open.length}건`} note="미착수·진행" warn={d.open.length > 0} />
        <Stat label="기한 경과" value={project.asOf ? `${d.overdue.length}건` : "—"} note={project.asOf ? `자료 기준일 ${project.asOf}과 비교` : "자료 기준일이 없어 판정하지 않습니다"} warn={d.overdue.length > 0} />
        <Stat label="PMO 확인 대기" value={`${d.unconfirmed.length}건`} note="이행완료 보고 후 PMO 확인 전" warn={d.unconfirmed.length > 0} />
      </div>
      <div className="flex justify-between items-center flex-wrap gap-3">
        <p className="text-xs text-slate-400">공공 PMO 규정 제14조 집행단계의 「결정사항의 지시·관리 및 이행 점검」을 기록합니다.</p>
        <button className={btn} onClick={() => set({ decisions: [{ id: uid("D"), meeting: "주간 사업관리 회의", date: project.asOf, title: "새 결정사항", decision: "", directives: [], evidence: "회의록" }, ...g.decisions] })}>결정사항 추가</button>
      </div>
      {g.decisions.map((dec) => (
        <section key={dec.id} className={panel}>
          <div className="grid md:grid-cols-[1fr_2fr_8rem] gap-3">
            <Field label="회의" value={dec.meeting} onChange={(v) => updDecision(dec.id, { meeting: v })} />
            <Field label="결정 제목" value={dec.title} onChange={(v) => updDecision(dec.id, { title: v })} />
            <Field label="회의일" type="date" value={dec.date ?? ""} onChange={(v) => updDecision(dec.id, { date: v || null })} />
          </div>
          <textarea aria-label="결정 내용" className={`${input} mt-3`} rows={2} value={dec.decision} placeholder="결정 내용" onChange={(e) => updDecision(dec.id, { decision: e.target.value })} />
          <div className="overflow-x-auto mt-4"><table className="w-full text-sm min-w-[760px]">
            <thead><tr><th className={th}>지시사항</th><th className={th}>담당</th><th className={th}>기한</th><th className={th}>상태</th><th className={th}>이행 근거</th></tr></thead>
            <tbody className="divide-y divide-slate-800">{dec.directives.map((x) => (
              <tr key={x.id} className={overdue.has(x.id) ? "bg-rose-500/5" : ""}>
                <td className={td}><Field label="지시" value={x.task} onChange={(v) => updDirective(dec.id, x.id, { task: v })} />{overdue.has(x.id) && <span className="text-[11px] text-rose-300">기한 경과</span>}</td>
                <td className={`${td} w-36`}><Field label="담당" value={x.owner} onChange={(v) => updDirective(dec.id, x.id, { owner: v })} /></td>
                <td className={`${td} w-36`}><Field label="기한" type="date" value={x.due ?? ""} onChange={(v) => updDirective(dec.id, x.id, { due: v || null })} /></td>
                <td className={`${td} w-28`}><Select label="상태" value={x.status} options={DIRECTIVE_STATUS} onChange={(v) => updDirective(dec.id, x.id, { status: v })} /></td>
                <td className={`${td} w-48`}><Field label="근거" value={x.evidence} onChange={(v) => updDirective(dec.id, x.id, { evidence: v })} /></td>
              </tr>
            ))}</tbody>
          </table></div>
          <button className={`${btn} mt-3`} onClick={() => updDecision(dec.id, { directives: [...dec.directives, { id: uid("X"), task: "새 지시사항", owner: "", due: null, status: "미착수", evidence: dec.evidence }] })}>지시 추가</button>
        </section>
      ))}
      {!g.decisions.length && <section className={panel}><p className="text-sm text-slate-400 text-center py-6">등록된 결정사항이 없습니다.</p></section>}
    </>
  );
}

function Risks({ project, g, set }: Sub) {
  const r = riskSummary(project);
  const s = scopeDrift(project);
  const [selected, setSelected] = useState<string | null>(null);
  const impact = selected ? changeImpact(project, selected) : null;
  const updRisk = (id: string, patch: Record<string, unknown>) => set({ risks: g.risks.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const updChange = (id: string, patch: Record<string, unknown>) => set({ changes: g.changes.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const scoreOpts = ["1", "2", "3", "4", "5"] as const;
  return (
    <>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat label="진행 중 위험" value={`${r.open.length}건`} note={`높음 ${r.high.length}건 · 이슈 전환 ${r.converted.length}건`} warn={r.high.length > 0} />
        <Stat label="트리거 미정의" value={`${r.noTrigger.length}건`} note="조기경보 지표가 없는 위험" warn={r.noTrigger.length > 0} />
        <Stat label="기준선 대비 범위" value={s.scopeDelta === null ? "—" : `${s.scopeDelta >= 0 ? "+" : ""}${s.scopeDelta}건`} note={s.baseline ? `기준선 ${s.baseline.version}(${s.baseline.approvedOn ?? "승인일 미상"}) 요구사항 ${s.baseline.scopeCount}건` : "등록된 기준선 없음"} warn={!!s.scopeDelta} />
        <Stat label="승인 변경 누적" value={`${s.approvedDays}일`} note={`${s.approvedMM}M/M · 결정 대기 ${s.pending.length}건`} warn={s.pending.length > 0} />
      </div>
      <div className="grid xl:grid-cols-[18rem_minmax(0,1fr)] gap-6">
        <section className={panel}>
          <h3 className="font-semibold text-white">위험 히트맵</h3>
          <p className="text-xs text-slate-400 mb-4">세로 영향, 가로 발생가능성(진행 중 위험)</p>
          <div className="grid grid-cols-5 gap-1">{r.matrix.flatMap((row, i) => row.map((n, j) => {
            const sc = (5 - i) * (j + 1);
            return <div key={`${i}-${j}`} title={`영향 ${5 - i} × 발생 ${j + 1}`} className={`aspect-square rounded flex items-center justify-center text-sm ${sc >= 15 ? "bg-rose-500/30" : sc >= 8 ? "bg-amber-400/20" : "bg-slate-800"} ${n ? "text-white font-bold" : "text-transparent"}`}>{n}</div>;
          }))}</div>
        </section>
        <section className={panel}>
          <div className="flex justify-between items-center mb-3"><h3 className="text-lg font-semibold text-white">위험 대장</h3><button className={btn} onClick={() => set({ risks: [...g.risks, { id: uid("R"), title: "새 위험", probability: 3, impact: 3, strategy: "완화", trigger: "", owner: "", status: "식별", issueId: null, evidence: "운영자 직접 등록" }] })}>위험 추가</button></div>
          <div className="overflow-x-auto"><table className="w-full text-sm min-w-[900px]">
            <thead><tr><th className={th}>위험</th><th className={th}>발생</th><th className={th}>영향</th><th className={th}>점수</th><th className={th}>대응</th><th className={th}>트리거 지표</th><th className={th}>담당</th><th className={th}>상태</th></tr></thead>
            <tbody className="divide-y divide-slate-800">{g.risks.map((x) => (
              <tr key={x.id}>
                <td className={td}><Field label="위험" value={x.title} onChange={(v) => updRisk(x.id, { title: v })} /></td>
                <td className={`${td} w-16`}><Select label="발생가능성" value={String(x.probability) as (typeof scoreOpts)[number]} options={scoreOpts} onChange={(v) => updRisk(x.id, { probability: Number(v) })} /></td>
                <td className={`${td} w-16`}><Select label="영향" value={String(x.impact) as (typeof scoreOpts)[number]} options={scoreOpts} onChange={(v) => updRisk(x.id, { impact: Number(v) })} /></td>
                <td className={`${td} w-16 ${riskLevel(x) === "높음" ? "text-rose-300" : riskLevel(x) === "중간" ? "text-amber-200" : ""}`}>{riskScore(x)} {riskLevel(x)}</td>
                <td className={`${td} w-20`}><Select label="대응" value={x.strategy} options={RISK_STRATEGY} onChange={(v) => updRisk(x.id, { strategy: v })} /></td>
                <td className={`${td} w-52`}><Field label="트리거" value={x.trigger} onChange={(v) => updRisk(x.id, { trigger: v })} /></td>
                <td className={`${td} w-32`}><Field label="담당" value={x.owner} onChange={(v) => updRisk(x.id, { owner: v })} /></td>
                <td className={`${td} w-24`}><Select label="상태" value={x.status} options={RISK_STATUS} onChange={(v) => updRisk(x.id, { status: v })} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        </section>
      </div>
      <section className={panel}>
        <div className="flex justify-between items-center mb-3"><div><h3 className="text-lg font-semibold text-white">변경 요청 대장</h3><p className="text-xs text-slate-400 mt-1">행을 선택하면 연결된 요구사항의 시험·산출물로 영향 범위를 보여줍니다.</p></div><button className={btn} onClick={() => set({ changes: [{ id: uid("CR"), title: "새 변경 요청", requester: "", reason: "", requirementIds: [], scheduleDays: 0, effortMM: 0, status: "접수", decidedOn: null, evidence: "변경요청서" }, ...g.changes] })}>변경 요청 추가</button></div>
        <div className="overflow-x-auto"><table className="w-full text-sm min-w-[900px]">
          <thead><tr><th className={th}>변경</th><th className={th}>요청자</th><th className={th}>연결 요구사항(쉼표)</th><th className={th}>일정(일)</th><th className={th}>공수(M/M)</th><th className={th}>상태</th><th className={th}></th></tr></thead>
          <tbody className="divide-y divide-slate-800">{g.changes.map((c) => (
            <tr key={c.id} className={selected === c.id ? "bg-teal-500/5" : ""}>
              <td className={td}><Field label="변경" value={c.title} onChange={(v) => updChange(c.id, { title: v })} /></td>
              <td className={`${td} w-28`}><Field label="요청자" value={c.requester} onChange={(v) => updChange(c.id, { requester: v })} /></td>
              <td className={`${td} w-40`}><Field label="연결 요구사항" value={c.requirementIds.join(", ")} onChange={(v) => updChange(c.id, { requirementIds: list(v) })} /></td>
              <td className={`${td} w-20`}><Field label="일정" type="number" value={String(c.scheduleDays)} onChange={(v) => updChange(c.id, { scheduleDays: Number(v) || 0 })} /></td>
              <td className={`${td} w-20`}><Field label="공수" type="number" value={String(c.effortMM)} onChange={(v) => updChange(c.id, { effortMM: Number(v) || 0 })} /></td>
              <td className={`${td} w-28`}><Select label="상태" value={c.status} options={CHANGE_STATUS} onChange={(v) => updChange(c.id, { status: v, decidedOn: ["승인", "반려"].includes(v) ? project.asOf : c.decidedOn })} /></td>
              <td className={`${td} w-20`}><button className="text-teal-300 text-xs" onClick={() => setSelected(selected === c.id ? null : c.id)}>영향 보기</button></td>
            </tr>
          ))}</tbody>
        </table></div>
        {impact && (
          <div className="mt-4 rounded-xl bg-slate-900 p-4 text-sm space-y-2">
            <p className="text-white font-medium">{impact.change.title} 영향 범위</p>
            <p>요구사항: {impact.requirements.map((r) => `${r.id} ${r.title}`).join(", ") || "연결 없음"}</p>
            {impact.unknownRequirementIds.length > 0 && <p className="text-amber-300">대장에 없는 요구사항 ID: {impact.unknownRequirementIds.join(", ")}</p>}
            <p>재시험 대상 영역: {impact.tests.map((t) => `${t.area}(${t.total}건)`).join(", ") || "없음"}</p>
            <p>개정 대상 산출물: {impact.deliverables.map((d) => `${d.name}(${d.status})`).join(", ") || "없음"}</p>
          </div>
        )}
      </section>
    </>
  );
}

function Audit({ project, g, set }: Sub) {
  const a = auditSummary(project);
  const overdue = new Set(a.overdue.map((x) => x.id));
  const upd = (id: string, patch: Record<string, unknown>) => set({ audits: g.audits.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  return (
    <>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat label="미종결 지적" value={`${a.open.length}건`} note={`전체 ${g.audits.length}건`} warn={a.open.length > 0} />
        <Stat label="중대 지적" value={`${a.critical.length}건`} note="미종결 중 중대" warn={a.critical.length > 0} />
        <Stat label="조치 기한 경과" value={project.asOf ? `${a.overdue.length}건` : "—"} note={project.asOf ? `자료 기준일 ${project.asOf} 기준` : "자료 기준일 없음"} warn={a.overdue.length > 0} />
        <Stat label="확인 대기" value={`${g.audits.filter((x) => x.status === "조치완료").length}건`} note="조치완료 후 감리인·PMO 확인 전" />
      </div>
      <section className={panel}>
        <h3 className="font-semibold text-white mb-3">감리 영역별 지적 현황</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">{a.byArea.map((x) => <div key={x.area} className="bg-slate-900 rounded-xl p-3"><p className="text-xs text-slate-400">{x.area}</p><p className="text-xl text-white mt-1">{x.open}<span className="text-sm text-slate-500"> / {x.total}</span></p></div>)}</div>
      </section>
      <section className={panel}>
        <div className="flex justify-between items-center mb-3"><div><h3 className="text-lg font-semibold text-white">지적사항 시정조치</h3><p className="text-xs text-slate-400 mt-1">지적 → 조치계획 → 조치완료 → 확인완료. 관련 요구사항과 산출물을 연결해 다음 감리 증적으로 씁니다.</p></div><button className={btn} onClick={() => set({ audits: [...g.audits, { id: uid("A"), round: "", area: "사업관리", viewpoint: "산출물", title: "새 지적사항", severity: "보통", plan: "", owner: "", due: null, status: "지적", requirementIds: [], deliverableIds: [], evidence: "감리 보고서" }] })}>지적 추가</button></div>
        <div className="overflow-x-auto"><table className="w-full text-sm min-w-[1100px]">
          <thead><tr><th className={th}>회차</th><th className={th}>영역</th><th className={th}>관점</th><th className={th}>지적사항</th><th className={th}>심각도</th><th className={th}>조치계획</th><th className={th}>담당</th><th className={th}>기한</th><th className={th}>상태</th><th className={th}>관련 요구사항</th></tr></thead>
          <tbody className="divide-y divide-slate-800">{g.audits.map((x) => (
            <tr key={x.id} className={overdue.has(x.id) ? "bg-rose-500/5" : ""}>
              <td className={`${td} w-28`}><Field label="회차" value={x.round} onChange={(v) => upd(x.id, { round: v })} /></td>
              <td className={`${td} w-28`}><Select label="영역" value={x.area} options={AUDIT_AREAS} onChange={(v) => upd(x.id, { area: v })} /></td>
              <td className={`${td} w-20`}><Select label="관점" value={x.viewpoint} options={AUDIT_VIEW} onChange={(v) => upd(x.id, { viewpoint: v })} /></td>
              <td className={td}><Field label="지적사항" value={x.title} onChange={(v) => upd(x.id, { title: v })} />{overdue.has(x.id) && <span className="text-[11px] text-rose-300">조치 기한 경과</span>}</td>
              <td className={`${td} w-20`}><Select label="심각도" value={x.severity} options={AUDIT_SEVERITY} onChange={(v) => upd(x.id, { severity: v })} /></td>
              <td className={`${td} w-44`}><Field label="조치계획" value={x.plan} onChange={(v) => upd(x.id, { plan: v })} /></td>
              <td className={`${td} w-28`}><Field label="담당" value={x.owner} onChange={(v) => upd(x.id, { owner: v })} /></td>
              <td className={`${td} w-36`}><Field label="기한" type="date" value={x.due ?? ""} onChange={(v) => upd(x.id, { due: v || null })} /></td>
              <td className={`${td} w-28`}><Select label="상태" value={x.status} options={AUDIT_STATUS} onChange={(v) => upd(x.id, { status: v })} /></td>
              <td className={`${td} w-32`}><Field label="관련 요구사항" value={x.requirementIds.join(", ")} onChange={(v) => upd(x.id, { requirementIds: list(v) })} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>
    </>
  );
}

function Report({ project, template }: { project: ClientProject; template: MethodTemplate }) {
  const text = useMemo(() => periodicReport(project, template), [project, template]);
  const [notice, setNotice] = useState("");
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `PMO_${template.reportCadence}보고_${project.asOf ?? "기준일미상"}.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section className={panel}>
      <div className="flex flex-wrap justify-between gap-3 items-center mb-4">
        <div><h3 className="text-lg font-semibold text-white">{template.reportCadence} PMO 보고 초안</h3><p className="text-xs text-slate-400 mt-1">요구사항·지시·위험·변경·감리·이슈·일정 대장에서 자동으로 만든 초안입니다. 모든 항목에 근거가 붙습니다.</p></div>
        <div className="flex gap-2">
          <button className={btn} onClick={async () => { try { await navigator.clipboard.writeText(text); setNotice("복사했습니다."); } catch { setNotice("본문을 선택해 복사하세요."); } }}>복사</button>
          <button className="bg-teal-400 text-slate-950 px-3 py-1.5 rounded-lg text-sm font-semibold" onClick={download}>내려받기(.md)</button>
        </div>
      </div>
      {notice && <p role="status" className="text-xs text-teal-200 mb-2">{notice}</p>}
      <pre className="whitespace-pre-wrap text-sm leading-7 bg-slate-950 rounded-xl p-5 border border-slate-800">{text}</pre>
    </section>
  );
}

function Ask({ project }: { project: ClientProject }) {
  const [q, setQ] = useState("");
  const [result, setResult] = useState<ReturnType<typeof answer> | null>(null);
  const run = (question: string) => { setQ(question); setResult(answer(project, question)); };
  return (
    <section className={panel}>
      <h3 className="text-lg font-semibold text-white">프로젝트에 질문하기</h3>
      <p className="text-xs text-slate-400 mt-1">발주기관 질의에 대장 기록으로 바로 답합니다. 현재는 규칙 기반 응답이며, 미소 플랫폼의 NL2SQL·온톨로지와 연결하면 자유 질의로 확장됩니다.</p>
      <form className="flex gap-2 mt-4" onSubmit={(e) => { e.preventDefault(); if (q.trim()) run(q); }}>
        <input aria-label="질문" className={input} value={q} placeholder="예: 기한이 지난 지시사항은?" onChange={(e) => setQ(e.target.value)} />
        <button className="bg-teal-400 text-slate-950 px-4 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0" type="submit">질문</button>
      </form>
      <div className="flex flex-wrap gap-2 mt-3">{SAMPLE_QUESTIONS.map((x) => <button key={x} className="text-xs border border-slate-700 rounded-full px-3 py-1 hover:bg-slate-800" onClick={() => run(x)}>{x}</button>)}</div>
      {result && (
        <div className="mt-6">
          <h4 className="text-white font-medium">{result.title} <span className="text-xs text-slate-500">({result.rows.length}건)</span></h4>
          <div className="overflow-x-auto mt-3"><table className="w-full text-sm">
            <thead><tr>{result.headers.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-800">{result.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={`${td} ${j === r.length - 1 && result.headers[j] === "근거" ? "text-xs text-slate-400" : ""}`}>{c}</td>)}</tr>)}</tbody>
          </table></div>
          {!result.rows.length && <p className="text-sm text-slate-400 py-4">해당하는 기록이 없습니다.</p>}
          <p className="text-xs text-slate-500 mt-3">{result.note}</p>
        </div>
      )}
    </section>
  );
}

function Template({ project, template, onTemplate }: { project: ClientProject; template: MethodTemplate; onTemplate: (t: MethodTemplate) => void }) {
  const set = (patch: Partial<MethodTemplate>) => onTemplate({ ...template, ...patch });
  const phasesText = template.phases.map((p) => `${p.name}: ${p.requiredDeliverables.join(", ")}`).join("\n");
  const checklistText = template.checklist.map((c) => `${c.area} | ${c.item}`).join("\n");
  const [phases, setPhases] = useState(phasesText);
  const [checklist, setChecklist] = useState(checklistText);
  const gaps = requiredDeliverableGaps(project, template);
  return (
    <>
      <section className={panel}>
        <h3 className="text-lg font-semibold text-white">방법론 템플릿 · 화이트라벨 설정</h3>
        <p className="text-xs text-slate-400 mt-1 mb-5">제품 이름, PMO 유형, 보고 주기, 단계별 필수 산출물, 점검표를 회사 방법론으로 바꿉니다. 저장하면 모든 프로젝트에 적용됩니다.</p>
        <div className="grid md:grid-cols-4 gap-4">
          <label className="text-sm">제품 표시 이름<input className={`${input} mt-2`} maxLength={60} value={template.brand} onChange={(e) => set({ brand: e.target.value })} /></label>
          <label className="text-sm">방법론 출처<input className={`${input} mt-2`} maxLength={120} value={template.owner} onChange={(e) => set({ owner: e.target.value })} /></label>
          <label className="text-sm">PMO 유형<div className="mt-2"><Select label="PMO 유형" value={template.pmoType} options={PMO_TYPES} onChange={(v) => set({ pmoType: v })} /></div></label>
          <label className="text-sm">보고 주기<div className="mt-2"><Select label="보고 주기" value={template.reportCadence} options={["주간", "격주", "월간"] as const} onChange={(v) => set({ reportCadence: v })} /></div></label>
        </div>
        <fieldset className="mt-5"><legend className="text-sm mb-2">사용 모듈</legend>
          <div className="flex flex-wrap gap-4">{(Object.keys(MODULES) as ModuleId[]).map((k) => <label key={k} className="text-sm flex items-center gap-2"><input type="checkbox" checked={template.modules[k]} onChange={(e) => set({ modules: { ...template.modules, [k]: e.target.checked } })} />{MODULES[k]}</label>)}</div>
          <p className="text-xs text-slate-500 mt-2">지원형 PMO는 정기보고·질의만, 통제형은 추적·지시·감리까지, 지시형은 전 모듈 사용을 권장합니다.</p>
        </fieldset>
      </section>
      <div className="grid xl:grid-cols-2 gap-6">
        <section className={panel}>
          <h3 className="font-semibold text-white">단계별 필수 산출물</h3>
          <p className="text-xs text-slate-400 mt-1 mb-3">한 줄에 한 단계, 「단계: 산출물, 산출물」 형식</p>
          <textarea aria-label="단계별 필수 산출물" className={input} rows={8} value={phases} onChange={(e) => setPhases(e.target.value)} onBlur={() => set({ phases: phases.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [name, rest = ""] = l.split(":"); return { name: name.trim(), requiredDeliverables: list(rest) }; }) })} />
          <ul className="mt-4 text-xs space-y-1">{gaps.map((x) => <li key={x.phase}>{x.phase}: 등록 {x.total - x.missing.length}/{x.total}{x.missing.length ? <span className="text-amber-200"> · 미등록 {x.missing.join(", ")}</span> : ""}</li>)}</ul>
        </section>
        <section className={panel}>
          <h3 className="font-semibold text-white">PMO 점검표</h3>
          <p className="text-xs text-slate-400 mt-1 mb-3">한 줄에 한 항목, 「영역 | 점검 항목」 형식. 회사의 IT-PMO 교재·감리 점검표로 바꿔 넣으세요.</p>
          <textarea aria-label="점검표" className={input} rows={8} value={checklist} onChange={(e) => setChecklist(e.target.value)} onBlur={() => set({ checklist: checklist.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [area, ...rest] = l.split("|"); return { area: area.trim(), item: rest.join("|").trim() || area.trim() }; }) })} />
        </section>
      </div>
    </>
  );
}
