// 공통 시각화 부품. 어두운 화면(#101720) 기준으로 검증한 색만 쓴다.
//  - 범주(정체성): 파랑·주황·청록·노랑 순서 고정(검증 통과, 4개까지)
//  - 상태(좋음·주의·심각·위험): 의미가 있을 때만, 항상 글자와 함께
//  - 크기(순서): 파랑 한 가지 색의 밝기 단계
// 막대는 얇게, 칸 사이 2px 간격, 값은 글자색으로, 마우스를 올리면 설명이 뜬다.
import type { ReactNode } from "react";

export const SERIES = ["#338ced", "#e76624", "#00a888", "#d28e05"] as const;
export const STATUS = { good: "#0aac23", warning: "#fbb315", serious: "#f18a59", critical: "#dc3c3d", none: "#475569" } as const;
export type Tone = keyof typeof STATUS;
// 파랑 순서 단계(어두운 배경에서 가장 어두운 단계도 구분되도록 600까지만)
export const RAMP = ["#1757ac", "#1b64be", "#2370cd", "#257de0", "#338ced", "#519ced", "#6aabf1", "#84b9f3"] as const;
export const TRACK = "#1e293b";

// 마우스를 올리면 뜨는 설명. 표시 대상보다 넓은 영역에서 반응한다.
export function Tip({ tip, children, className = "" }: { tip: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`relative group ${className}`}>
      {children}
      <div role="tooltip" className="pointer-events-none absolute z-30 left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block w-max max-w-[18rem] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] leading-5 text-slate-200 shadow-xl">
        {tip}
      </div>
    </div>
  );
}

export function Swatch({ color, label, value }: { color: string; label: string; value?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-300 whitespace-nowrap">
      <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: color }} />
      {label}
      {value !== undefined && <span className="text-slate-400 tabular-nums">{value}</span>}
    </span>
  );
}

export type Segment = { label: string; value: number; color: string; note?: string };
// 구성비 막대(부분-전체). 칸 폭은 값 비율, 범례에 건수를 붙여 색만으로 읽지 않게 한다.
export function Stack({ segments, height = 10, legend = true, total, label }: { segments: Segment[]; height?: number; legend?: boolean; total?: number; label?: string }) {
  const sum = total ?? segments.reduce((n, s) => n + s.value, 0);
  const shown = segments.filter((s) => s.value > 0);
  return (
    <div>
      <div role="img" aria-label={`${label ?? ""} ${segments.map((s) => `${s.label} ${s.value}`).join(", ")}`} className="flex w-full gap-[2px]" style={{ height }}>
        {sum === 0 || !shown.length ? (
          <div className="flex-1 rounded" style={{ background: TRACK }} />
        ) : (
          shown.map((s, i) => (
            <div key={s.label} className="relative group h-full" style={{ flex: `${s.value} 1 0` }}>
              <div className={`h-full ${i === 0 ? "rounded-l" : ""} ${i === shown.length - 1 ? "rounded-r" : ""}`} style={{ background: s.color }} />
              <div role="tooltip" className="pointer-events-none absolute z-30 left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block w-max max-w-[18rem] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] leading-5 text-slate-200 shadow-xl">
                <b>{s.label}</b> {s.value} ({Math.round((s.value / sum) * 100)}%){s.note ? <><br />{s.note}</> : null}
              </div>
            </div>
          ))
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
          {segments.map((s) => <Swatch key={s.label} color={s.color} label={s.label} value={s.value} />)}
        </div>
      )}
    </div>
  );
}

export type BarItem = { label: string; value: number; color?: string; note?: string; suffix?: string };
// 순위 막대(크기 비교). 한 계열은 한 색, 값은 막대 끝에 글자로.
export function Bars({ items, max, color = SERIES[0], suffix = "", empty = "자료가 없습니다." }: { items: BarItem[]; max?: number; color?: string; suffix?: string; empty?: string }) {
  if (!items.length) return <p className="text-xs text-slate-500">{empty}</p>;
  const m = max ?? Math.max(1, ...items.map((x) => x.value));
  return (
    <ul className="space-y-2">
      {items.map((x) => (
        <li key={x.label} className="relative group grid grid-cols-[minmax(6rem,9rem)_minmax(0,1fr)_3.5rem] items-center gap-2 text-xs">
          <span className="text-slate-300 truncate" title={x.label}>{x.label}</span>
          <div className="h-2 rounded" style={{ background: TRACK }}>
            <div className="h-2 rounded" style={{ width: `${Math.min(100, (x.value / m) * 100)}%`, background: x.color ?? color }} />
          </div>
          <span className="text-slate-200 tabular-nums text-right">{x.value}{x.suffix ?? suffix}</span>
          {x.note && <div role="tooltip" className="pointer-events-none absolute z-30 left-1/3 bottom-full mb-1 hidden group-hover:block w-max max-w-[20rem] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] leading-5 text-slate-200 shadow-xl">{x.note}</div>}
        </li>
      ))}
    </ul>
  );
}

export type PlanItem = { label: string; plan: number; actual: number; unit?: string; note?: string; cap?: boolean }; // cap: 계획값이 상한(한도)이면 미달이 정상
// 계획 대비 실적(불릿 막대): 회색 막대=계획, 채운 막대=실적, 세로선=100%. 초과는 위험색.
export function PlanActual({ items, overAt = 110, unit = "", legend = true }: { items: PlanItem[]; overAt?: number; unit?: string; legend?: boolean }) {
  if (!items.length) return <p className="text-xs text-slate-500">자료가 없습니다.</p>;
  const m = Math.max(1, ...items.map((x) => Math.max(x.plan, x.actual)));
  return (
    <ul className="space-y-2.5">
      {items.map((x) => {
        const rate = x.plan ? Math.round((x.actual / x.plan) * 1000) / 10 : null;
        const tone = rate === null ? STATUS.none : rate > (x.cap ? 100 : overAt) ? STATUS.critical : rate < 90 && !x.cap ? STATUS.warning : STATUS.good;
        return (
          <li key={x.label} className="relative group text-xs">
            <div className="flex justify-between gap-2 mb-1">
              <span className="text-slate-300 truncate" title={x.label}>{x.label}</span>
              <span className="text-slate-200 tabular-nums whitespace-nowrap">{x.actual}/{x.plan}{x.unit ?? unit} <span className={rate !== null && rate > overAt ? "text-rose-300" : "text-slate-400"}>{rate ?? "—"}%</span></span>
            </div>
            <div className="relative h-3">
              <div className="absolute inset-y-0 left-0 rounded" style={{ width: `${(x.plan / m) * 100}%`, background: TRACK }} />
              <div className="absolute top-[3px] h-1.5 left-0 rounded" style={{ width: `${(x.actual / m) * 100}%`, background: tone }} />
              <div className="absolute -top-0.5 -bottom-0.5 w-[2px] bg-slate-400" style={{ left: `calc(${(x.plan / m) * 100}% - 1px)` }} />
            </div>
            <div role="tooltip" className="pointer-events-none absolute z-30 left-1/3 bottom-full mb-1 hidden group-hover:block w-max max-w-[20rem] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] leading-5 text-slate-200 shadow-xl">
              <b>{x.label}</b> 계획 {x.plan}{x.unit ?? unit} · 실적 {x.actual}{x.unit ?? unit} ({rate ?? "—"}%){x.note ? <><br />{x.note}</> : null}
            </div>
          </li>
        );
      })}
      {legend && <li className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px] text-slate-400 [&>span]:whitespace-nowrap">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block w-4 h-2 rounded" style={{ background: TRACK }} />계획</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block w-[2px] h-3 bg-slate-400" />100%</span>
        <Swatch color={STATUS.good} label="정상" /><Swatch color={STATUS.warning} label="90% 미만" /><Swatch color={STATUS.critical} label={`${overAt}% 초과`} />
      </li>}
    </ul>
  );
}

// 행×열 격자. 칸 값에 따라 한 색(파랑)의 밝기 또는 상태색. 칸 안 숫자는 0이 아닐 때만.
export function Grid<R extends string, C extends string>({ rows, cols, value, tone, tip, rowLabel = (r) => r, colLabel = (c) => c }: {
  rows: readonly R[]; cols: readonly C[]; value: (r: R, c: C) => number; tone?: (r: R, c: C, v: number) => string; tip?: (r: R, c: C, v: number) => ReactNode; rowLabel?: (r: R) => ReactNode; colLabel?: (c: C) => ReactNode;
}) {
  const max = Math.max(1, ...rows.flatMap((r) => cols.map((c) => value(r, c))));
  const seq = (v: number) => (v === 0 ? TRACK : RAMP[Math.min(RAMP.length - 1, Math.floor((v / max) * (RAMP.length - 1)))]);
  return (
    <div className="overflow-x-auto">
      <table className="text-xs border-separate" style={{ borderSpacing: 2 }}>
        <thead><tr><th />{cols.map((c) => <th key={c} className="px-1 pb-1 font-normal text-slate-400 whitespace-nowrap">{colLabel(c)}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th className="pr-2 text-left font-normal text-slate-300 whitespace-nowrap">{rowLabel(r)}</th>
              {cols.map((c) => {
                const v = value(r, c);
                return (
                  <td key={c} className="p-0">
                    <div className="relative group">
                      <div className="min-w-[2.75rem] h-8 rounded flex items-center justify-center tabular-nums" style={{ background: tone ? tone(r, c, v) : seq(v), color: v ? "#f8fafc" : "transparent" }}>{v}</div>
                      {tip && <div role="tooltip" className="pointer-events-none absolute z-30 left-1/2 -translate-x-1/2 bottom-full mb-1 hidden group-hover:block w-max max-w-[18rem] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] leading-5 text-slate-200 shadow-xl">{tip(r, c, v)}</div>}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// 작은 추이선. 마지막 점만 강조하고 값을 붙인다.
export function Spark({ values, width = 96, height = 26, color = SERIES[0], digits = 2, label }: { values: (number | null)[]; width?: number; height?: number; color?: string; digits?: number; label?: string }) {
  const pts = values.map((v, i) => ({ v, i })).filter((p): p is { v: number; i: number } => p.v !== null);
  if (pts.length < 2) return <span className="text-xs text-slate-500">—</span>;
  const lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v));
  const x = (i: number) => 3 + (i / (values.length - 1)) * (width - 6);
  const y = (v: number) => (hi === lo ? height / 2 : 3 + (1 - (v - lo) / (hi - lo)) * (height - 6));
  const last = pts[pts.length - 1];
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg width={width} height={height} role="img" aria-label={`${label ?? "추이"}: ${pts.map((p) => p.v).join(" → ")}`}>
        <title>{pts.map((p) => p.v.toFixed(digits)).join(" → ")}</title>
        <polyline fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" points={pts.map((p) => `${x(p.i)},${y(p.v)}`).join(" ")} />
        <circle cx={x(last.i)} cy={y(last.v)} r={3} fill={color} stroke="#101720" strokeWidth={2} />
      </svg>
    </span>
  );
}

// 단일 비율(달성률 등): 숫자가 주인공이고 아래 얇은 막대로 보조.
export function Meter({ value, label, note, tone }: { value: number | null; label: string; note?: string; tone?: Tone }) {
  const t = tone ?? (value === null ? "none" : value >= 90 ? "good" : value >= 70 ? "warning" : "critical");
  return (
    <div>
      <div className="flex items-baseline justify-between"><span className="text-xs text-slate-400">{label}</span><span className="text-lg text-white tabular-nums">{value === null ? "—" : `${value}%`}</span></div>
      <div className="h-1.5 rounded mt-1.5" style={{ background: TRACK }}><div className="h-1.5 rounded" style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%`, background: STATUS[t] }} /></div>
      {note && <p className="text-[11px] text-slate-500 mt-1">{note}</p>}
    </div>
  );
}

// 시각화 묶음 패널(제목 + 2~3열 카드)
export function VizRow({ children, cols = 3 }: { children: ReactNode; cols?: 2 | 3 }) {
  return <div className={`grid gap-4 ${cols === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>{children}</div>;
}
export function VizCard({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-[#101720] p-5">
      <h4 className="text-sm font-semibold text-white">{title}</h4>
      {note && <p className="text-[11px] text-slate-500 mt-1 mb-3 leading-5">{note}</p>}
      <div className={note ? "" : "mt-3"}>{children}</div>
    </section>
  );
}
