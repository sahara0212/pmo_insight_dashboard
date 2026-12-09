// 주간 추이와 조기경보. 저장할 때마다 그 주(자료 기준일이 속한 주)의 지표 한 점을 사업에 남기고,
// 최근 몇 주의 방향으로 "나빠지고 있는가"를 판정한다. 한 시점 판정(perspectives)을 보완한다.
import { actionStatus, type GovProject, type MethodTemplate } from "./governance";
import { perspectives } from "./perspectives";

export type TrendPoint = {
  week: string; // 그 주 월요일(YYYY-MM-DD)
  asOf: string;
  spi: number | null; // 전체(발주사+수행사+공동) 계획 대비 진척
  clientSpi: number | null;
  vendorSpi: number | null;
  clientWaiting: number; // 발주사가 답해야 하는데 기준 일수를 넘긴 질의·요청
  vendorWaiting: number;
  openActions: number;
  overdueActions: number;
  client: number; // 관점별 판정 건수
  vendor: number;
  steerco: number;
  high: number; // 심각도 높음 판정 건수
  synthetic?: boolean; // 시연 샘플에 미리 넣은 과거 점
};
const DAY = 86400000;
export function weekOf(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // 월=0
  return new Date(d.getTime() - dow * DAY).toISOString().slice(0, 10);
}

export function trendPoint(p: GovProject, t: MethodTemplate): TrendPoint | null {
  if (!p.asOf) return null;
  const v = perspectives(p, t);
  const ac = actionStatus(p);
  const party = (name: string) => v.wbs.byParty.find((x) => x.party === name)?.spi ?? null;
  const all = v.wbs.byParty.filter((x) => x.spi !== null);
  const weight = all.reduce((n, x) => n + x.total, 0);
  const spi = weight ? Math.round((all.reduce((n, x) => n + (x.spi as number) * x.total, 0) / weight) * 100) / 100 : null;
  const count = (view: string) => v.findings.filter((f) => f.view === view).length;
  return {
    week: weekOf(p.asOf),
    asOf: p.asOf,
    spi,
    clientSpi: party("발주사"),
    vendorSpi: party("수행사"),
    clientWaiting: v.tickets.waiting("발주사", ["질의", "요청"]).length,
    vendorWaiting: v.tickets.waiting("수행사").length,
    openActions: ac.open.length,
    overdueActions: ac.overdue.length,
    client: count("client"),
    vendor: count("vendor"),
    steerco: count("steerco"),
    high: v.findings.filter((f) => f.severity === "높음").length,
  };
}

// 같은 주는 덮어쓰고(마지막 저장이 그 주의 값), 최근 52주만 남긴다.
export function recordTrend<P extends GovProject & { trend?: TrendPoint[] }>(p: P, t: MethodTemplate): P {
  const point = trendPoint(p, t);
  if (!point) return p;
  const rest = (p.trend ?? []).filter((x) => x.week !== point.week);
  return { ...p, trend: [...rest, point].sort((a, b) => a.week.localeCompare(b.week)).slice(-52) };
}

// 저장된 추이 + 지금 화면의 현재 값(같은 주면 현재 값으로 바꿈). 저장 전에도 최신 판정이 추이에 반영된다.
export function withCurrent(p: GovProject & { trend?: TrendPoint[] }, t: MethodTemplate): TrendPoint[] {
  const saved = [...(p.trend ?? [])].sort((a, b) => a.week.localeCompare(b.week));
  const now = trendPoint(p, t);
  if (!now) return saved;
  return [...saved.filter((x) => x.week !== now.week), now].sort((a, b) => a.week.localeCompare(b.week));
}

export type Warning = { id: string; level: "경보" | "주의"; title: string; detail: string };
// 연속 악화 판정: 마지막 n+1개 점이 계속 나빠졌는가(같으면 악화로 보지 않음)
const worsening = (xs: (number | null)[], n: number, up: boolean) => {
  const v = xs.slice(-(n + 1));
  if (v.length < n + 1 || v.some((x) => x === null)) return false;
  return v.every((x, i) => i === 0 || (up ? (x as number) > (v[i - 1] as number) : (x as number) < (v[i - 1] as number)));
};
export function earlyWarnings(trend: TrendPoint[] | undefined): Warning[] {
  const tr = [...(trend ?? [])].sort((a, b) => a.week.localeCompare(b.week));
  if (tr.length < 2) return [];
  const out: Warning[] = [];
  const last = tr[tr.length - 1];
  const prev = tr[tr.length - 2];
  const col = <K extends keyof TrendPoint>(k: K) => tr.map((x) => x[k] as number | null);
  const add = (level: Warning["level"], title: string, detail: string) => out.push({ id: `w${out.length + 1}`, level, title, detail });
  const fmt = (k: keyof TrendPoint, n: number) => col(k).slice(-(n + 1)).map((x) => x ?? "—").join(" → ");

  if (worsening(col("vendorSpi"), 2, false)) add(last.vendorSpi !== null && last.vendorSpi < 0.9 ? "경보" : "주의", "수행사 진척(SPI) 연속 하락", `최근 3주 ${fmt("vendorSpi", 2)}`);
  else if (last.vendorSpi !== null && prev.vendorSpi !== null && last.vendorSpi < 0.85 && last.vendorSpi < prev.vendorSpi) add("경보", "수행사 진척(SPI) 0.85 미만으로 하락", `${prev.vendorSpi} → ${last.vendorSpi}`);
  if (worsening(col("clientSpi"), 2, false)) add("주의", "발주사 담당 작업 진척 연속 하락", `최근 3주 ${fmt("clientSpi", 2)}`);
  if (worsening(col("clientWaiting"), 2, true)) add("주의", "발주사 응답 대기 연속 증가", `최근 3주 ${fmt("clientWaiting", 2)}건`);
  if (worsening(col("vendorWaiting"), 2, true)) add("주의", "수행사 처리 대기 연속 증가", `최근 3주 ${fmt("vendorWaiting", 2)}건`);
  if (worsening(col("overdueActions"), 1, true) && last.overdueActions >= 3) add("경보", "기한 경과 조치 지시 누적", `최근 2주 ${fmt("overdueActions", 1)}건`);
  else if (worsening(col("overdueActions"), 2, true)) add("주의", "기한 경과 조치 지시 연속 증가", `최근 3주 ${fmt("overdueActions", 2)}건`);
  if (worsening(col("high"), 1, true)) add(last.high >= 3 ? "경보" : "주의", "심각도 높음 판정 증가", `최근 2주 ${fmt("high", 1)}건`);
  return out;
}

export type Health = { rag: "적색" | "황색" | "녹색"; reasons: string[] };
// 임원 요약용 신호등. 기준은 단순하게: 높음 판정·경보가 있으면 적색, 판정이 남아 있으면 황색.
export function health(p: GovProject & { trend?: TrendPoint[] }, t: MethodTemplate): Health {
  const v = perspectives(p, t);
  const w = earlyWarnings(withCurrent(p, t));
  const high = v.findings.filter((f) => f.severity === "높음");
  const reasons = [...w.filter((x) => x.level === "경보").map((x) => x.title), ...high.map((f) => f.title)];
  if (reasons.length) return { rag: "적색", reasons: [...new Set(reasons)].slice(0, 3) };
  const mid = [...w.map((x) => x.title), ...v.findings.filter((f) => f.severity === "중간").map((f) => f.title)];
  if (mid.length) return { rag: "황색", reasons: [...new Set(mid)].slice(0, 3) };
  return { rag: "녹색", reasons: p.asOf ? ["판정된 과부족 없음"] : ["자료 기준일 없음"] };
}
