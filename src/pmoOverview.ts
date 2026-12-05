import type { AnalysisData } from './types';
const order = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
export function overview(data: AnalysisData | null) {
  const latest = data?.dashboard.monthlyTimeline.at(-1);
  return {
    latest,
    gap: latest ? latest.actual - latest.planned : null,
    urgent: data ? data.steerCo.filter(x => x.priority !== 'MEDIUM').length : null,
    shortage: data ? data.resourceSimulation.bottlenecks.reduce((n, x) => n + Math.max(0, x.requiredCount - x.currentCount), 0) : null,
    agendas: [...(data?.steerCo ?? [])].sort((a,b) => order[a.priority] - order[b.priority] || b.riskWeight - a.riskWeight),
  };
}
