import type { ReactNode } from "react";
import type { ClientProject } from "./clientPMO";
import { actionsFor, newAction, type ActionSourceKind, type Governance } from "./governance";

export const panel = "rounded-2xl border border-slate-800 bg-[#101720] p-5 md:p-6";
export const input = "bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-sm w-full";
export const th = "text-left text-xs font-medium text-slate-400 py-2 pr-3 whitespace-nowrap";
export const td = "py-2 pr-3 align-top";
export const btn = "border border-slate-700 hover:bg-slate-800 px-3 py-1.5 rounded-lg text-sm whitespace-nowrap";
export const linkBtn = "text-teal-300 hover:text-teal-200 text-xs whitespace-nowrap";
export const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
export const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
export type Sub = { project: ClientProject; g: Governance; set: (p: Partial<Governance>) => void };

export function Stat({ label, value, note, warn }: { label: string; value: string; note?: string; warn?: boolean }) {
  return (
    <section className={panel}>
      <h3 className="text-sm text-slate-400">{label}</h3>
      <p className={`text-3xl font-bold mt-3 ${warn ? "text-amber-300" : "text-white"}`}>{value}</p>
      {note && <p className="text-xs text-slate-500 mt-2">{note}</p>}
    </section>
  );
}
export function Stats({ children }: { children: ReactNode }) {
  return <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">{children}</div>;
}
export function Select<T extends string>({ value, options, onChange, label }: { value: T; options: readonly T[]; onChange: (v: T) => void; label: string }) {
  return (
    <select aria-label={label} className={input} value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
}
export function Field({ value, onChange, label, type = "text" }: { value: string; onChange: (v: string) => void; label: string; type?: string }) {
  return <input aria-label={label} type={type} className={input} value={value} onChange={(e) => onChange(e.target.value)} />;
}
export function NumField({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return <input aria-label={label} type="number" step="any" className={input} value={String(value)} onChange={(e) => onChange(Number(e.target.value) || 0)} />;
}
export function Head({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-3 items-center mb-4">
      <div><h3 className="text-lg font-semibold text-white">{title}</h3>{note && <p className="text-xs text-slate-400 mt-1">{note}</p>}</div>
      {children && <div className="flex gap-2 flex-wrap">{children}</div>}
    </div>
  );
}
export function Table({ head, min = 900, children }: { head: string[]; min?: number; children: ReactNode }) {
  return (
    <div className="overflow-x-auto"><table className="w-full text-sm" style={{ minWidth: min }}>
      <thead><tr>{head.map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-slate-800">{children}</tbody>
    </table></div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-slate-400 py-6 text-center">{children}</p>;
}
export function Legal({ ids }: { ids: string }) {
  return <span className="text-[11px] font-mono text-teal-300/80 border border-teal-400/30 rounded px-1.5 py-0.5">별표 5 {ids}</span>;
}

// 출처 객체(위험·감리·인력 등)에서 바로 조치 지시를 내리는 버튼. 연결된 지시 건수를 함께 보여준다.
export function ActBtn({ project, g, set, kind, refId, basis, task, owner = "" }: Sub & { kind: ActionSourceKind; refId: string; basis: string; task: string; owner?: string }) {
  const linked = actionsFor(project, kind, refId);
  const open = linked.filter((a) => a.status === "미착수" || a.status === "진행").length;
  return (
    <div className="flex flex-col gap-1">
      <button className={linkBtn} onClick={() => set({ actions: [newAction(project, kind, refId, basis, task, owner), ...g.actions] })}>+ 조치 지시</button>
      {linked.length > 0 && <span className={`text-[11px] ${open ? "text-amber-300" : "text-slate-500"}`}>지시 {linked.length}건{open ? ` · 미이행 ${open}` : ""}</span>}
    </div>
  );
}

