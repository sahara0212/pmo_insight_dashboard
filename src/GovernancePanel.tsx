import { useMemo, useState } from "react";
import type { ClientProject } from "./clientPMO";
import { AREAS, STAGES, legalTask, standardFor, tasksFor, type Area } from "./byeolpyo5";
import {
  ACTION_SOURCES, ACTION_STATUS, AUDIT_AREAS, AUDIT_CLASS, AUDIT_STAGE, AUDIT_STATUS, AUDIT_TERM, AUDIT_VIEW, CHANGE_STATUS,
  MODULES, PMO_TYPES, REQ_KINDS, REQ_STATUS, RISK_STATUS, RISK_STRATEGY, TASK_RECORD_STATUS, actionStatus, actionsFor,
  auditSummary, changeImpact, emptyGovernance, newAction, requiredDeliverableGaps, riskLevel, riskScore, riskSummary,
  scopeDrift, traceability, type ActionSourceKind, type Governance, type MethodTemplate, type ModuleId,
} from "./governance";
import { SAMPLE_QUESTIONS, answer, legalCoverage, periodicReport, type TaskState } from "./compliance";
import { ActBtn, Empty, Field, Head, Legal, Select, Stat, Stats, Table, btn, input, list, panel, td, th, uid, type Sub } from "./govUi";
import { Apms, Fp, Lessons, Security, Staffing, Stakeholders } from "./GovernanceModules";
import { Perspectives } from "./PerspectivePanel";

export type GovMode = ModuleId | "template" | "apms";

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
  const moduleOff = mode in MODULES && template.modules[mode as ModuleId] === false;
  if (moduleOff)
    return <section className={panel}><p className="text-sm text-slate-400">「{MODULES[mode as ModuleId]}」 모듈은 현재 방법론 템플릿에서 꺼져 있습니다. 방법론 템플릿 탭에서 켤 수 있습니다.</p></section>;
  const sub = { project, g, set };
  return (
    <div className="space-y-6">
      {mode === "views" && <Perspectives {...sub} template={template} />}
      {mode === "legal" && <LegalBoard {...sub} template={template} />}
      {mode === "actions" && <Actions {...sub} />}
      {mode === "trace" && <Trace {...sub} template={template} />}
      {mode === "risks" && <Risks {...sub} />}
      {mode === "audit" && <Audit {...sub} />}
      {mode === "fp" && <Fp {...sub} />}
      {mode === "staffing" && <Staffing {...sub} template={template} />}
      {mode === "security" && <Security {...sub} />}
      {mode === "stakeholders" && <Stakeholders {...sub} />}
      {mode === "lessons" && <Lessons {...sub} template={template} onTemplate={onTemplate} />}
      {mode === "report" && <Report project={project} template={template} />}
      {mode === "ask" && <Ask project={project} template={template} />}
      {mode === "apms" && <Apms project={project} onChange={onChange} template={template} />}
      {mode === "template" && <Template project={project} template={template} onTemplate={onTemplate} />}
    </div>
  );
}

const stateColor: Record<TaskState, string> = {
  수행: "bg-teal-400/20 text-teal-200 border-teal-400/40",
  일부: "bg-sky-400/10 text-sky-200 border-sky-400/30",
  "점검 필요": "bg-rose-500/20 text-rose-200 border-rose-400/40",
  "기록 없음": "bg-slate-800 text-slate-400 border-slate-700",
  제외: "bg-transparent text-slate-600 border-slate-800 line-through",
};

export function GovernanceSummary({ project, template }: { project: ClientProject; template: MethodTemplate }) {
  if (!project.governance) return null;
  const lc = legalCoverage(project, template), t = traceability(project), d = actionStatus(project), r = riskSummary(project), a = auditSummary(project);
  const items = [
    { label: project.domain === "finance" ? "금융 기준 세부업무 수행" : "별표 5 세부업무 수행", value: `${lc.done}/${lc.applicable}`, note: `일부 ${lc.partial} · 점검 필요 ${lc.attention} · 기록 없음 ${lc.none}`, warn: lc.attention > 0 },
    { label: "미이행 조치 지시", value: `${d.open.length}건`, note: `기한 경과 ${d.overdue.length}건 · 확인 대기 ${d.unconfirmed.length}건`, warn: d.overdue.length > 0 },
    { label: "요구사항 시험 연결률", value: t.coverage === null ? "—" : `${t.coverage}%`, note: `미연결 ${t.noTest.length}건`, warn: t.noTest.length > 0 },
    { label: "높은 위험 · 감리 필수", value: `${r.high.length} · ${a.critical.length}`, note: `진행 중 위험 ${r.open.length}건 · 조치 중 지적 ${a.open.length}건`, warn: r.high.length + a.critical.length > 0 },
  ];
  return (
    <section className={panel}>
      <h3 className="text-lg font-semibold text-white">공공 PMO 관리 요약</h3>
      <p className="text-xs text-slate-400 mt-1 mb-4">{standardFor(project.domain)} 기준 · 자료 기준일 {project.asOf ?? "미확인"}</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">{items.map((x) => <div key={x.label} className="bg-slate-900 rounded-xl p-4"><p className="text-xs text-slate-400">{x.label}</p><p className={`text-2xl mt-2 ${x.warn ? "text-amber-300" : "text-white"}`}>{x.value}</p><p className="text-xs text-slate-500 mt-1">{x.note}</p></div>)}</div>
    </section>
  );
}

// 별표 5: 3단계·12개 관리항목·50개 세부업무를 한 화면에. 칸을 누르면 수행 기록을 남긴다.
function LegalBoard({ project, g, set, template }: Sub & { template: MethodTemplate }) {
  const lc = legalCoverage(project, template);
  const ac = actionStatus(project);
  const [sel, setSel] = useState<string | null>(null);
  const row = lc.rows.find((r) => r.task.id === sel) ?? null;
  const rec = g.taskRecords.find((r) => r.taskId === sel) ?? null;
  const setRec = (patch: Partial<(typeof g.taskRecords)[number]> | null) => {
    if (!sel) return;
    const others = g.taskRecords.filter((r) => r.taskId !== sel);
    set({ taskRecords: patch === null ? others : [...others, { taskId: sel, status: "수행", date: project.asOf, evidence: "PMO 수행 기록", ...(rec ?? {}), ...patch }] });
  };
  const areasOf = (stage: string) => AREAS.filter((a) => lc.rows.some((r) => r.task.stage === stage && r.task.area === a));
  return (
    <>
      <Stats>
        <Stat label="세부업무 수행" value={`${lc.done}/${lc.applicable}`} note={`수행률 ${lc.rate ?? "—"}% · 제외 ${lc.excluded}개`} />
        <Stat label="일부 수행" value={`${lc.partial}개`} note="기록은 있으나 미완료 항목이 남은 업무" />
        <Stat label="점검 필요" value={`${lc.attention}개`} note="문제가 있는데 조치 지시가 없는 업무" warn={lc.attention > 0} />
        <Stat label="기록 없음" value={`${lc.none}개`} note="관리 대장에 근거가 없는 업무" warn={lc.none > 0} />
      </Stats>
      <section className={panel}>
        <Head title={project.domain === "finance" ? "금융 PMO 관리 기준 현황 · M/M 기준" : "법정 PMO 업무 현황 · 별표 5"} note={`${standardFor(project.domain)}. 3단계 · 관리항목 · 세부업무 ${lc.total}개. 판정은 관리 대장 기록에서 자동 계산하고, PMO가 남긴 수행 기록이 있으면 그것을 우선합니다.`} />
        <div className="flex flex-wrap gap-2 mb-5 text-xs">{(["수행", "일부", "점검 필요", "기록 없음", "제외"] as TaskState[]).map((s) => <span key={s} className={`border rounded px-2 py-0.5 ${stateColor[s]}`}>{s}</span>)}</div>
        <div className="space-y-6">
          {lc.byStage.map(({ stage }) => (
            <div key={stage}>
              <h4 className="text-sm font-semibold text-white mb-2">{stage} 단계</h4>
              <div className="space-y-1.5">
                {areasOf(stage).map((area) => {
                  const rows = lc.rows.filter((r) => r.task.stage === stage && r.task.area === area);
                  const open = stage === "집행" ? ac.byArea.find((x) => x.area === area)?.open ?? 0 : 0;
                  return (
                    <div key={area} className="grid md:grid-cols-[9rem_minmax(0,1fr)_7rem] gap-2 items-start">
                      <p className="text-sm text-slate-300 pt-1">{area}</p>
                      <div className="flex flex-wrap gap-1.5">{rows.map((r) => (
                        <button key={r.task.id} title={`${r.task.title} · ${r.detail}`} onClick={() => setSel(r.task.id)} className={`text-left border rounded-lg px-2 py-1 text-xs max-w-[17rem] ${stateColor[r.state]} ${sel === r.task.id ? "ring-2 ring-teal-300" : ""}`}>
                          <span className="font-mono mr-1 opacity-70">{r.task.no}</span>{r.task.title}{r.task.directive && <span className="ml-1 opacity-70">⚑</span>}
                        </button>
                      ))}</div>
                      <p className={`text-xs pt-1 ${open ? "text-amber-300" : "text-slate-600"}`}>{stage === "집행" ? `미이행 지시 ${open}건` : ""}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-500 mt-4">⚑ 세부업무 문구에 「조치 지시」가 들어 있는 업무. 문제가 발견되면 조치 지시가 있어야 「수행」으로 판정합니다.</p>
      </section>
      {row && (
        <section className={panel}>
          <Head title={`${row.task.id} ${row.task.title}`} note={`${row.task.stage} · ${row.task.area} · 판정 ${row.state}(${row.by}) · ${row.detail}`}>
            <button className={btn} onClick={() => set({ actions: [{ ...newAction(project, "inspection", null, `${row.task.id} ${row.task.title} 점검`, ""), area: row.task.area, taskId: row.task.id }, ...g.actions] })}>이 업무로 조치 지시</button>
            <button className={btn} onClick={() => setSel(null)}>닫기</button>
          </Head>
          <div className="grid md:grid-cols-[10rem_10rem_minmax(0,1fr)_auto] gap-3 items-end">
            <label className="text-sm">수행 기록<div className="mt-2"><Select label="수행 기록" value={rec?.status ?? ("자동 판정" as never)} options={["자동 판정", ...TASK_RECORD_STATUS] as never} onChange={(v) => setRec((v as string) === "자동 판정" ? null : { status: v as never })} /></div></label>
            <label className="text-sm">수행일<Field label="수행일" type="date" value={rec?.date ?? ""} onChange={(v) => rec && setRec({ date: v || null })} /></label>
            <label className="text-sm">근거(문서·회의록)<Field label="근거" value={rec?.evidence ?? ""} onChange={(v) => rec && setRec({ evidence: v })} /></label>
          </div>
          <p className="text-xs text-slate-500 mt-3">기획·사후관리 단계처럼 대장에 자동 근거가 없는 업무는 여기서 수행 기록을 남깁니다. 「자동 판정」으로 두면 대장 기록으로 계산합니다.</p>
        </section>
      )}
    </>
  );
}

// U4 확장: 조치 지시 공통 대장. 회의 결정·위험·감리·인력·보안·이해관계자 등 출처와 관리항목·별표 5 세부업무를 함께 기록한다.
function Actions({ project, g, set }: Sub) {
  const d = actionStatus(project);
  const overdue = new Set(d.overdue.map((x) => x.id));
  const [area, setArea] = useState<Area | "전체">("전체");
  const [source, setSource] = useState<string>("전체");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const rows = g.actions.filter((a) => (area === "전체" || a.area === area) && (source === "전체" || ACTION_SOURCES[a.source.kind] === source) && (!onlyOpen || a.status === "미착수" || a.status === "진행"));
  const upd = (id: string, patch: Record<string, unknown>) => set({ actions: g.actions.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const updDecision = (id: string, patch: Record<string, unknown>) => set({ decisions: g.decisions.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const sourceName = (kind: ActionSourceKind, refId: string | null) => {
    if (!refId) return ACTION_SOURCES[kind];
    const ref = kind === "decision" ? g.decisions.find((x) => x.id === refId)?.title : kind === "risk" ? g.risks.find((x) => x.id === refId)?.title : kind === "audit" ? g.audits.find((x) => x.id === refId)?.title : kind === "issue" ? project.issues.find((x) => x.id === refId)?.title : kind === "staff" ? g.staff.find((x) => x.id === refId)?.name : kind === "security" ? g.security.find((x) => x.id === refId)?.item : kind === "stakeholder" ? g.stakeholders.find((x) => x.id === refId)?.name : kind === "milestone" ? project.milestones.find((x) => x.id === refId)?.name : kind === "subcontract" ? g.subcontracts.find((x) => x.id === refId)?.vendor : null;
    return `${ACTION_SOURCES[kind]} · ${ref ?? refId}`;
  };
  return (
    <>
      <Stats>
        <Stat label="조치 지시" value={`${g.actions.length}건`} note={`출처 ${new Set(g.actions.map((a) => a.source.kind)).size}종 · 관리항목 ${new Set(g.actions.map((a) => a.area)).size}개`} />
        <Stat label="미이행" value={`${d.open.length}건`} note="미착수·진행" warn={d.open.length > 0} />
        <Stat label="기한 경과" value={project.asOf ? `${d.overdue.length}건` : "—"} note={project.asOf ? `자료 기준일 ${project.asOf}과 비교` : "자료 기준일이 없어 판정하지 않습니다"} warn={d.overdue.length > 0} />
        <Stat label="PMO 확인 대기" value={`${d.unconfirmed.length}건`} note="이행완료 보고 후 PMO 확인 전" warn={d.unconfirmed.length > 0} />
      </Stats>
      <section className={panel}>
        <Head title="관리항목별 미이행 조치 지시" note="집행단계 12개 관리항목. 칸을 누르면 그 항목만 봅니다." />
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">{d.byArea.map((x) => (
          <button key={x.area} onClick={() => setArea(area === x.area ? "전체" : x.area)} className={`text-left rounded-xl p-3 border ${area === x.area ? "border-teal-400" : "border-transparent"} bg-slate-900`}>
            <p className="text-xs text-slate-400">{x.area}</p>
            <p className={`text-xl mt-1 ${x.overdue ? "text-rose-300" : x.open ? "text-amber-200" : "text-white"}`}>{x.open}<span className="text-sm text-slate-500"> / {x.total}</span></p>
            {x.overdue > 0 && <p className="text-[11px] text-rose-300">기한 경과 {x.overdue}</p>}
          </button>
        ))}</div>
      </section>
      <section className={panel}>
        <Head title="조치 지시 대장" note="지시 → 이행 → PMO 확인. 위험·감리·인력·보안·이해관계자 화면의 「+ 조치 지시」로 만든 지시도 여기에 모입니다.">
          <div className="w-36"><Select label="관리항목 필터" value={area} options={["전체", ...AREAS] as const} onChange={(v) => setArea(v as Area | "전체")} /></div>
          <div className="w-36"><Select label="출처 필터" value={source} options={["전체", ...Object.values(ACTION_SOURCES)]} onChange={setSource} /></div>
          <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />미이행만</label>
          <button className={btn} onClick={() => set({ actions: [{ ...newAction(project, "inspection", null, "PMO 정기 점검", "새 조치 지시"), area: area === "전체" ? "통합관리" : area, taskId: null }, ...g.actions] })}>지시 추가</button>
        </Head>
        <Table min={1250} head={["관리항목", "세부업무", "출처·근거", "지시 내용", "대상", "담당", "기한", "상태", "이행 증적"]}>
          {rows.map((x) => {
            const taskOptions = tasksFor(project.domain).filter((t) => t.area === x.area).map((t) => t.id);
            return (
              <tr key={x.id} className={overdue.has(x.id) ? "bg-rose-500/5" : ""}>
                <td className={`${td} w-32`}><Select label="관리항목" value={x.area} options={AREAS} onChange={(v) => upd(x.id, { area: v, taskId: tasksFor(project.domain).find((t) => t.area === v && t.stage === "집행")?.id ?? null })} /></td>
                <td className={`${td} w-28`}><select aria-label="세부업무" className={input} value={x.taskId ?? ""} title={x.taskId ? legalTask(x.taskId)?.title : ""} onChange={(e) => upd(x.id, { taskId: e.target.value || null })}><option value="">미지정</option>{taskOptions.map((id) => <option key={id} value={id}>{id}</option>)}</select></td>
                <td className={`${td} w-56 text-xs`}><p className="text-slate-300">{sourceName(x.source.kind, x.source.refId)}</p><input aria-label="근거" className={`${input} mt-1 text-xs`} value={x.basis} onChange={(e) => upd(x.id, { basis: e.target.value })} /></td>
                <td className={td}><Field label="지시 내용" value={x.task} onChange={(v) => upd(x.id, { task: v })} />{overdue.has(x.id) && <span className="text-[11px] text-rose-300">기한 경과</span>}</td>
                <td className={`${td} w-24`}><Field label="대상" value={x.target} onChange={(v) => upd(x.id, { target: v })} /></td>
                <td className={`${td} w-28`}><Field label="담당" value={x.owner} onChange={(v) => upd(x.id, { owner: v })} /></td>
                <td className={`${td} w-36`}><Field label="기한" type="date" value={x.due ?? ""} onChange={(v) => upd(x.id, { due: v || null })} /></td>
                <td className={`${td} w-28`}><Select label="상태" value={x.status} options={ACTION_STATUS} onChange={(v) => upd(x.id, { status: v })} /></td>
                <td className={`${td} w-40`}><Field label="이행 증적" value={x.evidence} onChange={(v) => upd(x.id, { evidence: v })} /></td>
              </tr>
            );
          })}
        </Table>
        {!rows.length && <Empty>조건에 맞는 조치 지시가 없습니다.</Empty>}
      </section>
      <section className={panel}>
        <Head title="회의 결정 대장" note="별표 5 E-COM-3 발주기관의 의사결정 지원. 결정마다 조치 지시를 내리고 이행을 추적합니다.">
          <button className={btn} onClick={() => set({ decisions: [{ id: uid("D"), meeting: "주간 사업관리 회의", date: project.asOf, title: "새 결정사항", decision: "", evidence: "회의록" }, ...g.decisions] })}>결정 추가</button>
        </Head>
        <Table min={900} head={["회의", "회의일", "결정", "내용", "근거", "조치 지시"]}>
          {g.decisions.map((dec) => (
            <tr key={dec.id}>
              <td className={`${td} w-40`}><Field label="회의" value={dec.meeting} onChange={(v) => updDecision(dec.id, { meeting: v })} /></td>
              <td className={`${td} w-36`}><Field label="회의일" type="date" value={dec.date ?? ""} onChange={(v) => updDecision(dec.id, { date: v || null })} /></td>
              <td className={`${td} w-48`}><Field label="결정 제목" value={dec.title} onChange={(v) => updDecision(dec.id, { title: v })} /></td>
              <td className={td}><Field label="결정 내용" value={dec.decision} onChange={(v) => updDecision(dec.id, { decision: v })} /></td>
              <td className={`${td} w-32`}><Field label="근거" value={dec.evidence} onChange={(v) => updDecision(dec.id, { evidence: v })} /></td>
              <td className={`${td} w-24`}><ActBtn project={project} g={g} set={set} kind="decision" refId={dec.id} basis={`${dec.meeting} 결정: ${dec.title}`} task="새 지시사항" /></td>
            </tr>
          ))}
        </Table>
        {!g.decisions.length && <Empty>등록된 결정사항이 없습니다.</Empty>}
      </section>
    </>
  );
}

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
          <div><h3 className="text-lg font-semibold text-white">요구사항 추적 매트릭스 <Legal ids="E-SCP-2" /></h3><p className="text-xs text-slate-400 mt-1">요구사항 → 설계 → 시험 영역 → 산출물. 시험 영역 이름은 통합시험 기록의 영역명과 같아야 연결됩니다.</p></div>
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
          <div className="flex justify-between items-center mb-3"><h3 className="text-lg font-semibold text-white">위험 대장 <Legal ids="E-RSK-2~4" /></h3><button className={btn} onClick={() => set({ risks: [...g.risks, { id: uid("R"), title: "새 위험", probability: 3, impact: 3, strategy: "완화", trigger: "", owner: "", status: "식별", issueId: null, evidence: "운영자 직접 등록" }] })}>위험 추가</button></div>
          <div className="overflow-x-auto"><table className="w-full text-sm min-w-[1000px]">
            <thead><tr><th className={th}>위험</th><th className={th}>발생</th><th className={th}>영향</th><th className={th}>점수</th><th className={th}>대응</th><th className={th}>트리거 지표</th><th className={th}>담당</th><th className={th}>상태</th><th className={th}>조치 지시</th></tr></thead>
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
                <td className={`${td} w-24`}><ActBtn project={project} g={g} set={set} kind="risk" refId={x.id} basis={`위험 ${x.id} ${x.title}(${riskScore(x)}점)`} task={`${x.title} 대응계획 이행 결과 보고`} owner={x.owner} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        </section>
      </div>
      <section className={panel}>
        <div className="flex justify-between items-center mb-3"><div><h3 className="text-lg font-semibold text-white">변경 요청 대장 <Legal ids="E-INT-3 · E-SCP-3 · E-SCH-3" /></h3><p className="text-xs text-slate-400 mt-1">행을 선택하면 연결된 요구사항의 시험·산출물로 영향 범위를 보여줍니다.</p></div><button className={btn} onClick={() => set({ changes: [{ id: uid("CR"), title: "새 변경 요청", requester: "", reason: "", requirementIds: [], scheduleDays: 0, effortMM: 0, status: "접수", decidedOn: null, evidence: "변경요청서" }, ...g.changes] })}>변경 요청 추가</button></div>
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

// U5. 감리 대응: NIA 감리 수행가이드(2022) 용어. 감리시점 → 개선권고(필수·협의·권고) → 개선시점(단기·장기) → 조치현황 → 조치확인.
function Audit({ project, g, set }: Sub) {
  const a = auditSummary(project);
  const overdue = new Set(a.overdue.map((x) => x.id));
  const upd = (id: string, patch: Record<string, unknown>) => set({ audits: g.audits.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  return (
    <>
      <Stats>
        <Stat label="조치 중 지적" value={`${a.open.length}건`} note={`전체 ${g.audits.length}건 · 단기 ${a.shortTerm.length}건`} warn={a.open.length > 0} />
        <Stat label="필수 개선권고" value={`${a.critical.length}건`} note={`조치 중 필수 · 반영불가 필수 ${a.rejectedMandatory.length}건`} warn={a.critical.length + a.rejectedMandatory.length > 0} />
        <Stat label="조치 기한 경과" value={project.asOf ? `${a.overdue.length}건` : "—"} note={project.asOf ? `자료 기준일 ${project.asOf} 기준` : "자료 기준일 없음"} warn={a.overdue.length > 0} />
        <Stat label="조치확인 대기" value={`${a.unconfirmed.length}건`} note="조치완료·반영불가 후 감리인 확인 전(C00)" warn={a.unconfirmed.length > 0} />
      </Stats>
      <section className={panel}>
        <h3 className="font-semibold text-white mb-3">감리 영역별 조치 중 지적</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">{a.byArea.map((x) => <div key={x.area} className="bg-slate-900 rounded-xl p-3"><p className="text-xs text-slate-400">{x.area}</p><p className="text-xl text-white mt-1">{x.open}<span className="text-sm text-slate-500"> / {x.total}</span></p></div>)}</div>
      </section>
      <section className={panel}>
        <Head title="감리 지적사항 시정조치" note="NIA 「감리법인을 위한 정보시스템 감리 수행 가이드」(2022) 용어. 필수 지적은 사업 검사 전 조치확인을 마쳐야 합니다.">
          <button className={btn} onClick={() => set({ audits: [...g.audits, { id: uid("A"), round: "", stage: "설계", area: "사업관리", viewpoint: "산출물", title: "새 지적사항", recClass: "협의", term: "단기", plan: "", owner: "", due: null, status: "조치중", confirmed: false, requirementIds: [], deliverableIds: [], evidence: "감리 수행결과보고서" }] })}>지적 추가</button>
        </Head>
        <Table min={1400} head={["회차", "감리시점", "영역", "관점", "지적사항", "개선권고", "개선시점", "조치계획", "담당", "기한", "조치현황", "조치확인", "관련 요구사항", "조치 지시"]}>
          {g.audits.map((x) => (
            <tr key={x.id} className={overdue.has(x.id) ? "bg-rose-500/5" : ""}>
              <td className={`${td} w-24`}><Field label="회차" value={x.round} onChange={(v) => upd(x.id, { round: v })} /></td>
              <td className={`${td} w-24`}><Select label="감리시점" value={x.stage} options={AUDIT_STAGE} onChange={(v) => upd(x.id, { stage: v })} /></td>
              <td className={`${td} w-28`}><Select label="영역" value={x.area} options={AUDIT_AREAS} onChange={(v) => upd(x.id, { area: v })} /></td>
              <td className={`${td} w-20`}><Select label="관점" value={x.viewpoint} options={AUDIT_VIEW} onChange={(v) => upd(x.id, { viewpoint: v })} /></td>
              <td className={td}><Field label="지적사항" value={x.title} onChange={(v) => upd(x.id, { title: v })} />{overdue.has(x.id) && <span className="text-[11px] text-rose-300">조치 기한 경과</span>}</td>
              <td className={`${td} w-20`}><Select label="개선권고" value={x.recClass} options={AUDIT_CLASS} onChange={(v) => upd(x.id, { recClass: v })} /></td>
              <td className={`${td} w-20`}><Select label="개선시점" value={x.term} options={AUDIT_TERM} onChange={(v) => upd(x.id, { term: v })} /></td>
              <td className={`${td} w-40`}><Field label="조치계획" value={x.plan} onChange={(v) => upd(x.id, { plan: v })} /></td>
              <td className={`${td} w-28`}><Field label="담당" value={x.owner} onChange={(v) => upd(x.id, { owner: v })} /></td>
              <td className={`${td} w-36`}><Field label="기한" type="date" value={x.due ?? ""} onChange={(v) => upd(x.id, { due: v || null })} /></td>
              <td className={`${td} w-24`}><Select label="조치현황" value={x.status} options={AUDIT_STATUS} onChange={(v) => upd(x.id, { status: v })} /></td>
              <td className={`${td} w-16 text-center`}><input aria-label="조치확인" type="checkbox" checked={x.confirmed} disabled={x.status === "조치중"} onChange={(e) => upd(x.id, { confirmed: e.target.checked })} /></td>
              <td className={`${td} w-28`}><Field label="관련 요구사항" value={x.requirementIds.join(", ")} onChange={(v) => upd(x.id, { requirementIds: list(v) })} /></td>
              <td className={`${td} w-24`}><ActBtn project={project} g={g} set={set} kind="audit" refId={x.id} basis={`감리 ${x.round} ${x.recClass} 개선권고: ${x.title}`} task={x.plan || `${x.title} 시정조치`} owner={x.owner} /></td>
            </tr>
          ))}
        </Table>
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
      <Head title={`${template.reportCadence} PMO 보고 초안`} note="별표 5 집행단계 12개 관리항목 순서로, 항목마다 미이행 조치 지시 건수를 붙여 자동으로 만듭니다. 모든 항목에 근거가 붙습니다.">
        <button className={btn} onClick={async () => { try { await navigator.clipboard.writeText(text); setNotice("복사했습니다."); } catch { setNotice("본문을 선택해 복사하세요."); } }}>복사</button>
        <button className="bg-teal-400 text-slate-950 px-3 py-1.5 rounded-lg text-sm font-semibold" onClick={download}>내려받기(.md)</button>
      </Head>
      {notice && <p role="status" className="text-xs text-teal-200 mb-2">{notice}</p>}
      <pre className="whitespace-pre-wrap text-sm leading-7 bg-slate-950 rounded-xl p-5 border border-slate-800">{text}</pre>
    </section>
  );
}

function Ask({ project, template }: { project: ClientProject; template: MethodTemplate }) {
  const [q, setQ] = useState("");
  const [result, setResult] = useState<ReturnType<typeof answer> | null>(null);
  const run = (question: string) => { setQ(question); setResult(answer(project, question, template)); };
  return (
    <section className={panel}>
      <h3 className="text-lg font-semibold text-white">프로젝트에 질문하기</h3>
      <p className="text-xs text-slate-400 mt-1">발주기관 질의에 대장 기록으로 바로 답합니다. 현재는 규칙 기반 응답이며, 미소 플랫폼의 NL2SQL·온톨로지와 연결하면 자유 질의로 확장됩니다.</p>
      <form className="flex gap-2 mt-4" onSubmit={(e) => { e.preventDefault(); if (q.trim()) run(q); }}>
        <input aria-label="질문" className={input} value={q} placeholder="예: 기한이 지난 조치 지시는?" onChange={(e) => setQ(e.target.value)} />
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

// U11. 템플릿 계층: 기본 = 별표 5의 50개 세부업무. 그 위에 회사 템플릿(IT-PMO 교재, 감리 점검표)을 덮어쓴다.
function Template({ project, template, onTemplate }: { project: ClientProject; template: MethodTemplate; onTemplate: (t: MethodTemplate) => void }) {
  const set = (patch: Partial<MethodTemplate>) => onTemplate({ ...template, ...patch });
  const phasesText = template.phases.map((p) => `${p.name}: ${p.requiredDeliverables.join(", ")}`).join("\n");
  const checklistText = template.checklist.map((c) => `${c.area} | ${c.item}`).join("\n");
  const [phases, setPhases] = useState(phasesText);
  const [checklist, setChecklist] = useState(checklistText);
  const gaps = requiredDeliverableGaps(project, template);
  const excluded = new Set(template.excludedTasks);
  const tasks = tasksFor(project.domain);
  return (
    <>
      <section className={panel}>
        <Head title="방법론 템플릿 · 화이트라벨 설정" note="기본 계층은 관리 기준 세부업무(공공 별표 5 · 금융 M/M 기준)이고, 그 위에 회사 방법론(단계별 산출물·점검표)을 덮어씁니다. 저장하면 모든 프로젝트에 적용됩니다." />
        <div className="grid md:grid-cols-4 gap-4">
          <label className="text-sm">제품 표시 이름<input className={`${input} mt-2`} maxLength={60} value={template.brand} onChange={(e) => set({ brand: e.target.value })} /></label>
          <label className="text-sm">방법론 출처<input className={`${input} mt-2`} maxLength={120} value={template.owner} onChange={(e) => set({ owner: e.target.value })} /></label>
          <label className="text-sm">PMO 유형<div className="mt-2"><Select label="PMO 유형" value={template.pmoType} options={PMO_TYPES} onChange={(v) => set({ pmoType: v })} /></div></label>
          <label className="text-sm">보고 주기<div className="mt-2"><Select label="보고 주기" value={template.reportCadence} options={["주간", "격주", "월간"] as const} onChange={(v) => set({ reportCadence: v })} /></div></label>
          <label className="text-sm">발주사 구분 낱말(쉼표)<input className={`${input} mt-2`} defaultValue={template.clientKeywords.join(", ")} onBlur={(e) => set({ clientKeywords: list(e.target.value).slice(0, 50) })} /></label>
          <label className="text-sm">응답 지연 기준(일)<input type="number" min={1} max={60} className={`${input} mt-2`} value={template.responseDays} onChange={(e) => set({ responseDays: Math.min(60, Math.max(1, Math.round(Number(e.target.value) || 1))) })} /></label>
          <label className="text-sm">하도급 점검 한도(%)<input type="number" min={0} max={100} className={`${input} mt-2`} value={template.subcontractLimit} onChange={(e) => set({ subcontractLimit: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })} /></label>
        </div>
        <fieldset className="mt-5"><legend className="text-sm mb-2">사용 모듈</legend>
          <div className="flex flex-wrap gap-4">{(Object.keys(MODULES) as ModuleId[]).map((k) => <label key={k} className="text-sm flex items-center gap-2"><input type="checkbox" checked={template.modules[k]} onChange={(e) => set({ modules: { ...template.modules, [k]: e.target.checked } })} />{MODULES[k]}</label>)}</div>
          <p className="text-xs text-slate-500 mt-2">지원형 PMO는 정기보고·질의 위주, 통제형은 추적·조치 지시·감리까지, 지시형은 전 모듈 사용을 권장합니다.</p>
        </fieldset>
      </section>
      <section className={panel}>
        <Head title={`1계층 · ${project.domain === "finance" ? "금융 관리 기준" : "별표 5"} 세부업무 테일러링`} note={`${standardFor(project.domain)}. ${project.domain === "finance" ? "기관 내규에 맞게" : "제14조제2항에 따라 발주기관이"} 조정한 결과를 반영합니다. 체크를 끄면 그 업무는 「제외」로 표시되고 수행률 계산에서 빠집니다. 선택한 사업의 영역 기준을 보여줍니다.`}>
          <span className="text-sm text-slate-400">적용 {tasks.filter((t) => !excluded.has(t.id)).length}/{tasks.length}</span>
        </Head>
        <div className="grid md:grid-cols-3 gap-4">{STAGES.map((stage) => (
          <div key={stage}>
            <p className="text-sm text-white mb-2">{stage}</p>
            <ul className="space-y-1">{tasks.filter((t) => t.stage === stage).map((t) => (
              <li key={t.id}><label className="text-xs flex gap-2 items-start"><input type="checkbox" className="mt-0.5" checked={!excluded.has(t.id)} onChange={(e) => set({ excludedTasks: e.target.checked ? template.excludedTasks.filter((x) => x !== t.id) : [...template.excludedTasks, t.id] })} /><span><span className="font-mono text-slate-500">{t.id}</span> {t.area} · {t.title}</span></label></li>
            ))}</ul>
          </div>
        ))}</div>
      </section>
      <div className="grid xl:grid-cols-2 gap-6">
        <section className={panel}>
          <h3 className="font-semibold text-white">2계층 · 단계별 필수 산출물</h3>
          <p className="text-xs text-slate-400 mt-1 mb-3">한 줄에 한 단계, 「단계: 산출물, 산출물」 형식</p>
          <textarea aria-label="단계별 필수 산출물" className={input} rows={8} value={phases} onChange={(e) => setPhases(e.target.value)} onBlur={() => set({ phases: phases.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [name, rest = ""] = l.split(":"); return { name: name.trim(), requiredDeliverables: list(rest) }; }) })} />
          <ul className="mt-4 text-xs space-y-1">{gaps.map((x) => <li key={x.phase}>{x.phase}: 등록 {x.total - x.missing.length}/{x.total}{x.missing.length ? <span className="text-amber-200"> · 미등록 {x.missing.join(", ")}</span> : ""}</li>)}</ul>
        </section>
        <section className={panel}>
          <h3 className="font-semibold text-white">2계층 · PMO 점검표</h3>
          <p className="text-xs text-slate-400 mt-1 mb-3">한 줄에 한 항목, 「관리항목 | 점검 항목」 형식. 회사의 IT-PMO 교재·감리 점검표로 바꿔 넣으세요. 교훈 화면에서 환류한 항목도 여기에 붙습니다.</p>
          <textarea key={template.checklist.length} aria-label="점검표" className={input} rows={8} defaultValue={checklistText} onChange={(e) => setChecklist(e.target.value)} onBlur={() => set({ checklist: checklist.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [area, ...rest] = l.split("|"); return { area: area.trim(), item: rest.join("|").trim() || area.trim() }; }) })} />
        </section>
      </div>
    </>
  );
}
