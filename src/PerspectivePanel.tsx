// 관점별 과부족 뷰: 발주사·수행사·스티어링커미티 세 관점과 운영 리듬.
// 입력 화면이 아니다. PMS에서 가져온 데이터와 관리 대장으로 계산하고, PMO는 판단(조치 지시)만 남긴다.
import { ViewsVisual } from "./TabVisuals";
import type { ClientProject } from "./clientPMO";
import { newAction, type MethodTemplate } from "./governance";
import { VIEWS, perspectives, type Finding, type View } from "./perspectives";
import { Head, Stat, Stats, panel, linkBtn, type Sub } from "./govUi";

const sevColor = { 높음: "bg-rose-500/20 text-rose-200 border-rose-400/40", 중간: "bg-amber-400/15 text-amber-200 border-amber-400/40", 낮음: "bg-slate-800 text-slate-300 border-slate-700" };
const viewTarget: Record<View, string> = { client: "발주기관", vendor: "수행사", steerco: "운영위원회" };

export function Perspectives({ project, g, set, template }: Sub & { template: MethodTemplate }) {
  const r = perspectives(project, template);
  const issued = (f: Finding) => g.actions.some((a) => a.source.kind === f.source && a.basis.startsWith(`[${VIEWS[f.view].label}]`) && a.basis.includes(f.title));
  const issue = (f: Finding) =>
    set({ actions: [{ ...newAction(project, f.source, null, `[${VIEWS[f.view].label}] ${f.title}: ${f.metric}`, f.task), target: viewTarget[f.view], evidence: f.evidence }, ...g.actions] });
  const noData = !g.wbs.length && !g.tickets.length && !g.docs.length;
  return (
    <>
      <Stats>
        {r.views.map((v) => (
          <Stat key={v.view} label={`${VIEWS[v.view].label} 과부족`} value={`부족 ${v.short} · 과다 ${v.over}`} note={`높음 ${v.high}건 · ${VIEWS[v.view].note}`} warn={v.high > 0} />
        ))}
        <Stat label="연동 데이터" value={`${g.wbs.length + g.tickets.length + g.docs.length}행`} note={r.cadence.sources.map((s) => `${s.name} ${s.importedOn ?? "미상"}`).join(" · ") || "PMS 연동 탭에서 가져오세요"} warn={r.cadence.stale.length > 0} />
      </Stats>
      <ViewsVisual project={project} template={template} />
      {noData && <section className={panel}><p className="text-sm text-amber-200">WBS·티켓·보고서 데이터가 없어 일부 판정을 하지 못했습니다. 「PMS 연동」 탭에서 Jira·WBS·Confluence 내보내기 파일을 가져오면 PMO가 따로 입력하지 않아도 판정합니다.</p></section>}
      <div className="grid xl:grid-cols-3 gap-6">
        {r.views.map((v) => (
          <section key={v.view} className={panel}>
            <Head title={VIEWS[v.view].label} note={VIEWS[v.view].note} />
            <div className="space-y-3">
              {v.findings.map((f) => (
                <article key={f.id} className="rounded-xl bg-slate-900/70 p-3 border border-slate-800">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm text-white font-medium">{f.title}</p>
                    <div className="flex gap-1 shrink-0">
                      <span className={`text-[11px] border rounded px-1.5 ${f.type === "과다" ? "border-sky-400/40 text-sky-200" : "border-slate-600 text-slate-300"}`}>{f.type}</span>
                      <span className={`text-[11px] border rounded px-1.5 ${sevColor[f.severity]}`}>{f.severity}</span>
                    </div>
                  </div>
                  <p className="text-sm text-slate-200 mt-1">{f.metric}</p>
                  <p className="text-xs text-slate-500 mt-1">근거: {f.evidence}</p>
                  <div className="flex justify-between items-center mt-2 gap-2">
                    <p className="text-xs text-slate-400">권고: {f.task}</p>
                    {issued(f) ? <span className="text-[11px] text-teal-300 whitespace-nowrap">지시함</span> : <button className={linkBtn} onClick={() => issue(f)}>+ 조치 지시</button>}
                  </div>
                </article>
              ))}
              {!v.findings.length && <p className="text-sm text-teal-300">자료 기준일 기준으로 과부족이 발견되지 않았습니다.</p>}
            </div>
          </section>
        ))}
      </div>
      <div className="grid xl:grid-cols-2 gap-6">
        <section className={panel}>
          <Head title="WBS 계획 대비 진척(당사자별)" note={`SPI = 실제 진척 합 ÷ 자료 기준일(${project.asOf ?? "미확인"})까지의 계획 진척 합. 1 미만이면 계획보다 늦습니다.`} />
          <div className="space-y-3">{r.wbs.byParty.filter((x) => x.total).map((x) => (
            <div key={x.party}>
              <div className="flex justify-between text-sm"><span className="text-white">{x.party}</span><span className={x.spi !== null && x.spi < 0.9 ? "text-rose-300" : "text-slate-300"}>SPI {x.spi ?? "—"} · 지연 {x.late.length}/{x.total}건 · 기준선 대비 재조정 {x.slipped.length}건</span></div>
              <div className="h-2 bg-slate-800 rounded mt-1"><div className={`h-2 rounded ${x.spi !== null && x.spi < 0.9 ? "bg-rose-400" : "bg-teal-400"}`} style={{ width: `${Math.min(100, (x.spi ?? 0) * 100)}%` }} /></div>
            </div>
          ))}</div>
          {!r.wbs.total && <p className="text-sm text-slate-400">WBS를 가져오면 발주사·수행사 각각의 진척을 비교합니다.</p>}
        </section>
        <section className={panel}>
          <Head title="운영 리듬" note={`${template.reportCadence} 보고·회의록·위원회 보고가 평소대로 나오는지 봅니다(최근 8회).`} />
          <div className="flex gap-1.5 flex-wrap">{r.cadence.slots.map((s) => (
            <div key={s.end} title={`${s.start}~${s.end}: ${s.docs.map((d) => d.title).join(", ") || "보고 없음"}`} className={`w-14 rounded-lg p-2 text-center text-[11px] ${s.docs.length ? "bg-teal-400/20 text-teal-100" : "bg-rose-500/20 text-rose-200"}`}>
              {s.end.slice(5)}<br />{s.docs.length ? "제출" : "누락"}
            </div>
          ))}</div>
          <ul className="text-sm mt-4 space-y-1 text-slate-300">
            <li>마지막 위원회 보고: {r.cadence.lastSteerco ?? "기록 없음"}</li>
            <li>마지막 회의록: {r.cadence.lastMinutes ?? "기록 없음"} · 회의록 없는 결정 {r.cadence.decisionsNoMinutes.length}건</li>
            <li>질의 평균 응답(발주사): {r.tickets.lead("발주사", "질의") ?? "—"}일 · 응답 지연 기준 {template.responseDays}일</li>
            <li className={r.cadence.stale.length ? "text-amber-200" : ""}>갱신 7일 넘은 연동 원천: {r.cadence.stale.map((s) => s.name).join(", ") || "없음"}</li>
          </ul>
        </section>
      </div>
    </>
  );
}

export function PmsData({ project }: { project: ClientProject }) {
  const g = project.governance;
  if (!g || (!g.wbs.length && !g.tickets.length && !g.docs.length)) return null;
  const cell = "py-1.5 pr-3 text-xs align-top";
  return (
    <section className={panel}>
      <Head title="가져온 PMS 데이터(읽기 전용)" note="원장은 PMS입니다. 고칠 내용은 PMS에서 고친 뒤 다시 가져오세요. PMO Insight에서는 판정과 조치 지시만 남깁니다." />
      <div className="grid xl:grid-cols-3 gap-4">
        <div className="overflow-x-auto"><p className="text-sm text-white mb-2">WBS {g.wbs.length}건</p><table className="w-full"><tbody className="divide-y divide-slate-800">{g.wbs.map((w) => <tr key={w.id}><td className={cell}>{w.party}</td><td className={cell}>{w.name}<br /><span className="text-slate-500">{w.kind} · ~{w.planFinish ?? "?"} · {w.progress}%</span></td></tr>)}</tbody></table></div>
        <div className="overflow-x-auto"><p className="text-sm text-white mb-2">티켓 {g.tickets.length}건</p><table className="w-full"><tbody className="divide-y divide-slate-800">{g.tickets.map((t) => <tr key={t.id}><td className={cell}>{t.id}</td><td className={cell}>{t.title}<br /><span className="text-slate-500">{t.type} · {t.raisedBy}→{t.assignedTo} · {t.status}</span></td></tr>)}</tbody></table></div>
        <div className="overflow-x-auto"><p className="text-sm text-white mb-2">보고서·회의록 {g.docs.length}건</p><table className="w-full"><tbody className="divide-y divide-slate-800">{g.docs.map((d) => <tr key={d.id}><td className={cell}>{d.date ?? "—"}</td><td className={cell}>{d.title}<br /><span className="text-slate-500">{d.kind} · {d.author}</span></td></tr>)}</tbody></table></div>
      </div>
    </section>
  );
}
