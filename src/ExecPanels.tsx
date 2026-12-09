// 임원 요약·주간 추이·사용자 권한 화면.
import { useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ClientProject } from "./clientPMO";
import { DOMAINS } from "./byeolpyo5";
import { actionStatus, type MethodTemplate } from "./governance";
import { VIEWS, perspectives } from "./perspectives";
import { earlyWarnings, health, trendPoint, weekOf, withCurrent, type TrendPoint } from "./trend";
import { ROLES, ROLE_IDS, validMember, type Member, type Role } from "./access";
import { TrendSpark } from "./TabVisuals";
import { Stack, STATUS } from "./viz";
import { Empty, Head, Stat, Stats, Table, btn, input, linkBtn, panel, td } from "./govUi";

const ragColor = { 적색: "bg-rose-500", 황색: "bg-amber-400", 녹색: "bg-emerald-400" } as const;
const ragText = { 적색: "text-rose-200", 황색: "text-amber-200", 녹색: "text-emerald-200" } as const;
const today = () => new Date().toISOString().slice(0, 10);
const ageDays = (d: string | null) => (d ? Math.round((Date.parse(today()) - Date.parse(d)) / 86400000) : null);
const badge = { client: "실제", sample: "시연", reference: "참고" } as const;

// 임원이 처음 여는 한 장: 사업별 신호등, 관점별 과부족 건수, 이번 주 볼 것.
export function ExecSummary({ projects, template, onOpen }: { projects: ClientProject[]; template: MethodTemplate; onOpen: (id: string, tab: "views" | "trend") => void }) {
  if (!projects.length) return <section className={panel}><Empty>표시할 사업이 없습니다. 「공공 시연 샘플」·「금융 시연 샘플」로 먼저 둘러보거나 새 고객 프로젝트를 등록하세요.</Empty></section>;
  const rows = projects.map((p) => {
    const v = perspectives(p, template);
    const h = health(p, template);
    const ac = actionStatus(p);
    const w = earlyWarnings(withCurrent(p, template));
    const vendor = v.wbs.byParty.find((x) => x.party === "수행사");
    return { p, v, h, ac, w, vendorSpi: vendor?.spi ?? null };
  });
  const real = rows.filter((r) => r.p.classification === "client");
  const count = (rag: string) => rows.filter((r) => r.h.rag === rag).length;
  // 사업마다 조기경보 먼저, 그다음 높음 판정. 한 사업이 목록을 독차지하지 않도록 사업당 3건까지.
  const top = rows
    .flatMap((r) =>
      [
        ...r.w.filter((x) => x.level === "경보").map((x) => ({ id: x.id, view: "steerco" as const, title: `[조기경보] ${x.title}`, metric: x.detail, task: "추이 확인 후 원인과 만회 계획 보고 요청" })),
        ...r.v.findings.filter((f) => f.severity === "높음"),
      ]
        .slice(0, 3)
        .map((f) => ({ ...f, project: r.p })),
    )
    .slice(0, 12);
  return (
    <>
      <Stats>
        <Stat label="관리 사업" value={`${rows.length}개`} note={`실제 ${real.length} · 시연·참고 ${rows.length - real.length} (시연·참고는 실적에 합산하지 않음)`} />
        <Stat label="신호등" value={`적 ${count("적색")} · 황 ${count("황색")} · 녹 ${count("녹색")}`} note="높음 판정·조기경보가 있으면 적색" warn={count("적색") > 0} />
        <Stat label="기한 경과 조치 지시" value={`${rows.reduce((n, r) => n + r.ac.overdue.length, 0)}건`} note={`미이행 전체 ${rows.reduce((n, r) => n + r.ac.open.length, 0)}건`} warn={rows.some((r) => r.ac.overdue.length)} />
        <Stat label="조기경보" value={`${rows.reduce((n, r) => n + r.w.length, 0)}건`} note="주간 추이에서 연속 악화된 지표" warn={rows.some((r) => r.w.some((x) => x.level === "경보"))} />
      </Stats>
      <section className={panel}>
        <Head title="사업별 신호등" note="같은 PMS 데이터를 발주사·수행사·스티어링커미티 관점으로 판정한 결과입니다. 사업을 누르면 관점별 과부족으로 이동합니다." />
        <Table head={["", "사업", "영역", "자료 기준일", "발주사", "수행사", "위원회", "수행사 SPI(추이)", "기한 경과 지시", "주요 사유", ""]} min={1100}>
          {rows.map(({ p, v, h, ac, vendorSpi, w }) => {
            const age = ageDays(p.asOf);
            return (
              <tr key={p.id}>
                <td className={td}><span title={h.rag} className={`inline-block w-3 h-3 rounded-full ${ragColor[h.rag]}`} /></td>
                <td className={td}><button className="text-left text-white hover:text-teal-200" onClick={() => onOpen(p.id, "views")}>{p.name}</button><p className="text-[11px] text-slate-500">{p.client} · {badge[p.classification]}</p></td>
                <td className={`${td} whitespace-nowrap`}>{DOMAINS[p.domain ?? "public"]}</td>
                <td className={`${td} whitespace-nowrap`}>{p.asOf ?? "—"}{age !== null && age > 14 && p.classification === "client" && <p className="text-[11px] text-amber-300">{age}일 전 자료</p>}</td>
                {v.views.map((x) => <td key={x.view} className={`${td} whitespace-nowrap w-28`}><span className={x.high ? "text-rose-200" : x.findings.length ? "text-amber-200" : "text-slate-400"}>{x.findings.length}건</span>{x.high > 0 && <span className="text-[11px] text-rose-300"> (높음 {x.high})</span>}<div className="mt-1 w-24"><Stack legend={false} height={5} label="판정" total={12} segments={[{ label: "높음", value: x.high, color: STATUS.critical }, { label: "중간·낮음", value: x.findings.length - x.high, color: STATUS.serious }]} /></div></td>)}
                <td className={`${td} whitespace-nowrap`}><span className={vendorSpi !== null && vendorSpi < 0.9 ? "text-rose-200" : ""}>{vendorSpi ?? "—"}</span> <TrendSpark label={`${p.name} 수행사 SPI`} values={[...(p.trend ?? []).filter((x) => !p.asOf || x.week !== weekOf(p.asOf)).map((x) => x.vendorSpi), vendorSpi]} /></td>
                <td className={td}>{ac.overdue.length} / {ac.open.length}</td>
                <td className={`${td} text-xs ${ragText[h.rag]}`}>{h.reasons.join(", ")}</td>
                <td className={td}>{(p.trend?.length ?? 0) > 1 && <button className={linkBtn} onClick={() => onOpen(p.id, "trend")}>추이{w.length ? ` · 경보 ${w.length}` : ""}</button>}</td>
              </tr>
            );
          })}
        </Table>
      </section>
      <section className={panel}>
        <Head title="이번 주 임원이 볼 것" note="심각도 높음 판정과 조기경보만 모았습니다. 각 항목의 권고 조치는 PMO가 조치 지시로 관리합니다." />
        {top.length ? (
          <ul className="space-y-2">
            {top.map((f, i) => (
              <li key={`${f.project.id}-${f.id}-${i}`} className="rounded-xl bg-slate-900/70 border border-slate-800 p-3">
                <div className="flex flex-wrap justify-between gap-2"><p className="text-sm text-white">{f.title}</p><span className="text-[11px] text-slate-400">{f.project.name} · {VIEWS[f.view].label}</span></div>
                <p className="text-xs text-slate-300 mt-1">{f.metric}</p>
                <p className="text-xs text-slate-500 mt-1">권고: {f.task}</p>
              </li>
            ))}
          </ul>
        ) : <Empty>심각도 높음 판정이나 조기경보가 없습니다.</Empty>}
      </section>
    </>
  );
}

const lines: { key: keyof TrendPoint; label: string; color: string }[] = [
  { key: "spi", label: "전체 SPI", color: "#5eead4" },
  { key: "vendorSpi", label: "수행사 SPI", color: "#fbbf24" },
  { key: "clientSpi", label: "발주사 SPI", color: "#93c5fd" },
];
const counts: { key: keyof TrendPoint; label: string; color: string }[] = [
  { key: "clientWaiting", label: "발주사 응답 대기", color: "#93c5fd" },
  { key: "vendorWaiting", label: "수행사 처리 대기", color: "#fbbf24" },
  { key: "overdueActions", label: "기한 경과 지시", color: "#fb7185" },
  { key: "high", label: "높음 판정", color: "#c4b5fd" },
];

// 주간 추이: 저장할 때마다 그 주의 값이 쌓인다. 연속 악화는 조기경보로 띄운다.
export function TrendPanel({ project, template }: { project: ClientProject; template: MethodTemplate }) {
  const saved = [...(project.trend ?? [])].sort((a, b) => a.week.localeCompare(b.week));
  const now = trendPoint(project, template);
  const points = now && !saved.some((x) => x.week === now.week) ? [...saved, now] : saved.map((x) => (now && x.week === now.week ? now : x));
  const warnings = earlyWarnings(points);
  const synthetic = points.some((x) => x.synthetic);
  return (
    <>
      <section className={panel}>
        <Head title="조기경보" note="최근 주간 지표가 연속으로 나빠진 항목입니다. 한 번의 나쁜 값보다 방향을 봅니다." />
        {warnings.length ? (
          <ul className="space-y-2">{warnings.map((w) => (
            <li key={w.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-900/70 border border-slate-800 p-3">
              <span className={`text-[11px] border rounded px-1.5 ${w.level === "경보" ? "border-rose-400/40 text-rose-200 bg-rose-500/20" : "border-amber-400/40 text-amber-200 bg-amber-400/15"}`}>{w.level}</span>
              <span className="text-sm text-white">{w.title}</span><span className="text-xs text-slate-400">{w.detail}</span>
            </li>
          ))}</ul>
        ) : <Empty>{points.length < 2 ? "추이를 보려면 2주 이상 저장 기록이 필요합니다. 매주 PMS 자료를 연동하고 「현황 저장」을 누르면 쌓입니다." : "연속 악화된 지표가 없습니다."}</Empty>}
        {synthetic && <p className="text-xs text-amber-200 mt-3">시연 샘플의 과거 주간 값은 기능 시연용으로 미리 넣은 값입니다.</p>}
      </section>
      {points.length > 0 && (
        <div className="grid xl:grid-cols-2 gap-6">
          <section className={panel}>
            <Head title="계획 대비 진척(SPI)" note="1 미만이면 계획보다 늦습니다." />
            <div className="h-64"><ResponsiveContainer><LineChart data={points}>
              <CartesianGrid stroke="#1e293b" /><XAxis dataKey="week" stroke="#64748b" fontSize={11} /><YAxis domain={[0.4, 1.2]} stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155" }} /><Legend wrapperStyle={{ fontSize: 12 }} />
              {lines.map((l) => <Line key={l.key} dataKey={l.key} name={l.label} stroke={l.color} dot={{ r: 3 }} connectNulls isAnimationActive={false} />)}
            </LineChart></ResponsiveContainer></div>
          </section>
          <section className={panel}>
            <Head title="대기·지연 건수" note="응답 대기는 템플릿의 기준 일수를 넘긴 건만 셉니다." />
            <div className="h-64"><ResponsiveContainer><LineChart data={points}>
              <CartesianGrid stroke="#1e293b" /><XAxis dataKey="week" stroke="#64748b" fontSize={11} /><YAxis allowDecimals={false} stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155" }} /><Legend wrapperStyle={{ fontSize: 12 }} />
              {counts.map((l) => <Line key={l.key} dataKey={l.key} name={l.label} stroke={l.color} dot={{ r: 3 }} isAnimationActive={false} />)}
            </LineChart></ResponsiveContainer></div>
          </section>
        </div>
      )}
      <section className={panel}>
        <Head title="주간 기록" note="같은 주에 여러 번 저장하면 마지막 값만 남습니다. 마지막 행은 저장 전 현재 값일 수 있습니다." />
        {points.length ? (
          <Table head={["주(월요일)", "자료 기준일", "SPI", "발주사 SPI", "수행사 SPI", "발주사 대기", "수행사 대기", "미이행 지시", "기한 경과", "발주사·수행사·위원회 판정", "높음"]} min={1000}>
            {[...points].reverse().map((x) => (
              <tr key={x.week}><td className={td}>{x.week}{x.synthetic && <span className="text-[11px] text-amber-300"> 시연</span>}</td><td className={td}>{x.asOf}</td><td className={td}>{x.spi ?? "—"}</td><td className={td}>{x.clientSpi ?? "—"}</td><td className={td}>{x.vendorSpi ?? "—"}</td><td className={td}>{x.clientWaiting}</td><td className={td}>{x.vendorWaiting}</td><td className={td}>{x.openActions}</td><td className={td}>{x.overdueActions}</td><td className={td}>{x.client} · {x.vendor} · {x.steerco}</td><td className={td}>{x.high}</td></tr>
            ))}
          </Table>
        ) : <Empty>자료 기준일이 없어 지표를 계산하지 못했습니다.</Empty>}
      </section>
    </>
  );
}

// 사업별 사용자·권한 명단. PMO만 편집한다.
export function Members({ project, onChange }: { project: ClientProject; onChange: (p: ClientProject) => void }) {
  const members = project.members ?? [];
  const [draft, setDraft] = useState<Member>({ email: "", name: "", role: "client" });
  const [error, setError] = useState("");
  const set = (next: Member[]) => onChange({ ...project, members: next });
  const add = () => {
    const m = { ...draft, email: draft.email.trim(), name: draft.name.trim() };
    if (!validMember(m)) return setError("이메일 형식과 역할을 확인하세요.");
    if (members.some((x) => x.email.toLowerCase() === m.email.toLowerCase())) return setError("이미 등록된 이메일입니다.");
    set([...members, m]);
    setDraft({ email: "", name: "", role: draft.role });
    setError("");
  };
  return (
    <>
      <section className={panel}>
        <Head title="역할별로 보는 범위" note="편집은 PMO만 합니다. 다른 역할은 읽기 전용이며 필요한 화면만 보입니다." />
        <div className="grid md:grid-cols-4 gap-3">{ROLE_IDS.map((r) => (
          <div key={r} className="rounded-xl bg-slate-900/70 border border-slate-800 p-3"><p className="text-sm text-white">{ROLES[r].label}</p><p className="text-xs text-slate-400 mt-1">{ROLES[r].note}</p></div>
        ))}</div>
        <p className="text-xs text-amber-200 mt-4">현재는 명단과 화면 범위만 관리합니다. 등록한 사람이 자기 계정으로 이 사업을 열게 하려면 Firestore 보안 규칙을 함께 배포해야 합니다(저장소의 docs/sharing.md). 그 전까지는 상단 「역할별 보기」로 각 역할이 보게 될 화면을 미리 확인할 수 있습니다.</p>
      </section>
      <section className={panel}>
        <Head title={`${project.name} 사용자`} note="발주사·수행사·위원회 담당자를 등록합니다." />
        <form className="grid md:grid-cols-4 gap-3 mb-4" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input aria-label="이메일" className={input} placeholder="이메일" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
          <input aria-label="이름·소속" className={input} placeholder="이름·소속" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <select aria-label="역할" className={input} value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as Role })}>{ROLE_IDS.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}</select>
          <button className={btn} type="submit">추가</button>
        </form>
        {error && <p role="alert" className="text-xs text-rose-300 mb-3">{error}</p>}
        {members.length ? (
          <Table head={["이메일", "이름·소속", "역할", ""]} min={600}>
            {members.map((m, i) => (
              <tr key={m.email}>
                <td className={td}>{m.email}</td><td className={td}>{m.name}</td>
                <td className={td}><select aria-label={`${m.email} 역할`} className={input} value={m.role} onChange={(e) => set(members.map((x, j) => (j === i ? { ...x, role: e.target.value as Role } : x)))}>{ROLE_IDS.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}</select></td>
                <td className={td}><button className={linkBtn} onClick={() => set(members.filter((_, j) => j !== i))}>삭제</button></td>
              </tr>
            ))}
          </Table>
        ) : <Empty>등록된 사용자가 없습니다. 사업 소유자(현재 계정)는 PMO 권한을 가집니다.</Empty>}
      </section>
    </>
  );
}
