// 탭별 한눈 요약 시각화. 각 탭 맨 위(지표 카드 아래)에 붙어, 표를 읽기 전에 분포·편차·추세를 먼저 보여준다.
// 데이터 계산은 기존 판정 함수를 그대로 쓰고, 여기서는 그리기만 한다.
import type { ClientProject } from "./clientPMO";
import { AREAS, STAGES } from "./byeolpyo5";
import {
  ACTION_SOURCES, ACTION_STATUS, AUDIT_AREAS, AUDIT_CLASS, AUDIT_STATUS, CHANGE_STATUS, REQ_STATUS, RISK_STRATEGY, SEC_STATUS,
  actionStatus, auditSummary, defaultTemplate, emptyGovernance, riskLevel, riskSummary, scopeDrift, traceability, type MethodTemplate,
} from "./governance";
import { fpReview, kpiReview, legalCoverage, lessonsReview, mmReview, securityReview, stakeholderReview, staffingReview, subcontractReview } from "./compliance";
import { VIEWS, days, perspectives } from "./perspectives";
import { Bars, Grid, Meter, PlanActual, RAMP, SERIES, STATUS, Spark, Stack, TRACK, Tip, VizCard, VizRow, type Segment } from "./viz";

type P = { project: ClientProject; template?: MethodTemplate };
const gov = (p: ClientProject) => p.governance ?? emptyGovernance();
const count = <T,>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length;
const statusSeg = (pairs: [string, number, keyof typeof STATUS][]): Segment[] => pairs.map(([label, value, tone]) => ({ label, value, color: STATUS[tone] }));

// ── 현황 > 사업 상세(일정·테스트·의사결정 포함)
export function HomeVisual({ project }: P) {
  const asOf = project.asOf;
  const ms = project.milestones.filter((m) => m.finish);
  const dates = ms.flatMap((m) => [m.start, m.finish]).filter((d): d is string => !!d).concat(asOf ? [asOf] : []).sort();
  const lo = dates[0], hi = dates[dates.length - 1];
  const span = lo && hi ? Math.max(1, days(lo, hi)) : 1;
  const pos = (d: string) => (lo ? (days(lo, d) / span) * 100 : 0);
  const msTone = (m: (typeof ms)[number]) => (m.status === "완료" ? STATUS.good : asOf && m.finish! < asOf ? STATUS.critical : m.status === "진행" ? SERIES[0] : STATUS.none);
  const tests = project.tests;
  const issues = project.issues;
  return (
    <>
      <VizCard title="마일스톤 일정" note={asOf ? `세로선은 자료 기준일 ${asOf}. 기준일이 지났는데 완료되지 않은 일정은 위험색입니다.` : "자료 기준일이 없어 지연을 판정하지 않습니다."}>
        {ms.length && lo && hi ? (
          <div className="relative">
            <ul className="space-y-2">
              {ms.map((m) => {
                const s = m.start ?? m.finish!;
                return (
                  <li key={m.id} className="grid grid-cols-[minmax(7rem,12rem)_minmax(0,1fr)] gap-3 items-center text-xs">
                    <span className="text-slate-300 truncate" title={m.name}>{m.name}</span>
                    <Tip tip={<><b>{m.name}</b><br />{m.start ?? "?"} ~ {m.finish} · {m.status} · {m.owner || "담당 미기재"}</>}>
                      <div className="relative h-4 rounded" style={{ background: "#0b1118" }}>
                        <div className="absolute top-1 h-2 rounded" style={{ left: `${pos(s)}%`, width: `${Math.max(1.5, pos(m.finish!) - pos(s))}%`, background: msTone(m) }} />
                      </div>
                    </Tip>
                  </li>
                );
              })}
            </ul>
            {asOf && <div className="absolute top-0 bottom-0 w-[2px] bg-teal-300/80 pointer-events-none" style={{ left: `calc(min(12rem, 30%) + 0.75rem + (100% - min(12rem, 30%) - 0.75rem) * ${pos(asOf) / 100})` }} />}
            <div className="flex justify-between text-[11px] text-slate-500 mt-2 pl-[calc(min(12rem,30%)+0.75rem)]"><span>{lo}</span><span>{hi}</span></div>
            <div className="flex flex-wrap gap-4 mt-2 text-[11px] text-slate-400">
              {[["완료", STATUS.good], ["진행", SERIES[0]], ["예정·미확인", STATUS.none], ["기준일 경과 미완료", STATUS.critical]].map(([l, c]) => <span key={l} className="inline-flex items-center gap-1.5"><span className="inline-block w-3 h-2 rounded" style={{ background: c }} />{l}</span>)}
            </div>
          </div>
        ) : <p className="text-xs text-slate-500">종료일이 있는 마일스톤이 없습니다.</p>}
      </VizCard>
      <VizRow>
        <VizCard title="시험 영역별 통과율" note="영역마다 통과·실패·미수행 비율. 실패가 큰 영역부터 봅니다.">
          {tests.length ? (
            <ul className="space-y-3">{[...tests].sort((a, b) => b.failed / Math.max(1, b.total) - a.failed / Math.max(1, a.total)).map((t) => (
              <li key={t.area}><div className="flex justify-between text-xs mb-1"><span className="text-slate-300">{t.area}</span><span className="text-slate-400 tabular-nums">{t.total ? Math.round((t.passed / t.total) * 1000) / 10 : "—"}%</span></div>
                <Stack legend={false} height={8} label={t.area} segments={statusSeg([["통과", t.passed, "good"], ["실패", t.failed, "critical"], ["미수행", t.total - t.passed - t.failed, "none"]])} /></li>
            ))}</ul>
          ) : <p className="text-xs text-slate-500">시험 기록이 없습니다.</p>}
          {tests.length > 0 && <div className="flex gap-4 mt-3 text-[11px] text-slate-400">{([["통과", "good"], ["실패", "critical"], ["미수행", "none"]] as const).map(([l, t]) => <span key={l} className="inline-flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: STATUS[t] }} />{l}</span>)}</div>}
        </VizCard>
        <VizCard title="관리 안건(이슈) 우선순위 × 상태" note="P1이 진행·대기에 쌓여 있으면 의사결정 안건으로 올립니다.">
          <Grid rows={["P1", "P2", "P3"] as const} cols={["미확인", "대기", "진행", "완료"] as const} value={(r, c) => count(issues, (i) => i.priority === r && i.status === c)}
            tone={(r, c, v) => (v === 0 ? TRACK : c === "완료" ? "#14532d" : r === "P1" ? "#9f1239" : r === "P2" ? "#92400e" : "#334155")}
            tip={(r, c, v) => `${r} · ${c} ${v}건`} />
        </VizCard>
        <VizCard title="산출물 승인 진행" note="승인된 산출물만 완료로 셉니다.">
          <Stack label="산출물" segments={statusSeg([["승인", count(project.deliverables, (d) => d.status === "승인"), "good"], ["검토중", count(project.deliverables, (d) => d.status === "검토중"), "warning"], ["작성중", count(project.deliverables, (d) => d.status === "작성중"), "serious"], ["미확인", count(project.deliverables, (d) => d.status === "미확인"), "none"]])} />
          {!!project.goLiveCriteria?.length && (
            <div className="mt-5">
              <p className="text-xs text-slate-400 mb-2">오픈 판단 기준 {project.goLiveCriteria.length}개</p>
              <div className="flex flex-wrap gap-1.5">{project.goLiveCriteria.map((c) => (
                <span key={c.name} title={c.evidence} className="text-[11px] rounded px-2 py-0.5 border" style={{ borderColor: c.status === "충족" ? STATUS.good : c.status === "확인필요" ? STATUS.warning : STATUS.none, color: "#e2e8f0" }}>{c.status === "충족" ? "✓" : c.status === "확인필요" ? "!" : "·"} {c.name}</span>
              ))}</div>
            </div>
          )}
        </VizCard>
      </VizRow>
    </>
  );
}

// ── 현황 > 관점별 과부족
export function ViewsVisual({ project, template: t }: P) {
  const template = t ?? defaultTemplate();
  const r = perspectives(project, template);
  const g = gov(project);
  const asOf = project.asOf;
  const buckets = [["0~5일", 0, 5], ["6~14일", 6, 14], ["15~30일", 15, 30], ["30일 초과", 31, 9999]] as const;
  const open = g.tickets.filter((t) => !t.resolved && t.created && asOf);
  const age = (t: (typeof open)[number]) => days(t.created!, asOf!);
  return (
    <VizRow>
      <VizCard title="관점별 판정 분포" note="관점마다 판정 건수를 심각도로 나눴습니다. 막대가 길고 붉을수록 먼저 봅니다.">
        <ul className="space-y-3">{r.views.map((v) => (
          <li key={v.view}><div className="flex justify-between text-xs mb-1"><span className="text-slate-300">{VIEWS[v.view].label}</span><span className="text-slate-400">부족 {v.short} · 과다 {v.over}</span></div>
            <Stack legend={false} height={8} label={VIEWS[v.view].label} total={Math.max(1, ...r.views.map((x) => x.findings.length))}
              segments={statusSeg([["높음", v.high, "critical"], ["중간", count(v.findings, (f) => f.severity === "중간"), "serious"], ["낮음", count(v.findings, (f) => f.severity === "낮음"), "none"]])} /></li>
        ))}</ul>
        <div className="flex gap-4 mt-3 text-[11px] text-slate-400">{([["높음", "critical"], ["중간", "serious"], ["낮음", "none"]] as const).map(([l, t]) => <span key={l} className="inline-flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: STATUS[t] }} />{l}</span>)}</div>
      </VizCard>
      <VizCard title="미해결 티켓 대기 기간(담당 주체별)" note={`자료 기준일까지 열려 있는 기간. 응답 기준은 ${template.responseDays}일입니다.`}>
        {open.length ? (
          <Grid rows={["발주사", "수행사", "공동"] as const} cols={buckets.map((b) => b[0])} value={(p, c) => { const b = buckets.find((x) => x[0] === c)!; return count(open, (t) => t.assignedTo === p && age(t) >= b[1] && age(t) <= b[2]); }}
            tip={(p, c, v) => `${p} 담당 · ${c} 대기 ${v}건`} />
        ) : <p className="text-xs text-slate-500">미해결 티켓이 없거나 연동 전입니다.</p>}
      </VizCard>
      <VizCard title="보고 리듬(최근 8회)" note={`${template.reportCadence} 보고 제출 여부. 붉은 칸이 누락입니다.`}>
        <div className="flex gap-[2px]">{r.cadence.slots.map((s) => (
          <Tip key={s.end} className="flex-1" tip={`${s.start}~${s.end}: ${s.docs.map((d) => d.title).join(", ") || "보고 없음"}`}>
            <div className="h-8 rounded-[3px]" style={{ background: s.docs.length ? STATUS.good : r.cadence.missed.includes(s) ? STATUS.critical : TRACK }} />
          </Tip>
        ))}</div>
        <div className="flex justify-between text-[11px] text-slate-500 mt-1"><span>{r.cadence.slots[0]?.end.slice(5)}</span><span>{r.cadence.slots.at(-1)?.end.slice(5)}</span></div>
        <div className="flex gap-4 mt-2 text-[11px] text-slate-400">{([["제출", STATUS.good], ["누락", STATUS.critical], ["착수 전", TRACK]] as const).map(([l, c]) => <span key={l} className="inline-flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: c }} />{l}</span>)}</div>
      </VizCard>
    </VizRow>
  );
}

// ── 관리 기준 > 관리 기준 현황
const STATE_TONE = { 수행: STATUS.good, 일부: STATUS.warning, "점검 필요": STATUS.critical, "기록 없음": STATUS.none, 제외: "#1e293b" } as const;
export function LegalVisual({ project, template: t }: P) {
  const template = t ?? defaultTemplate();
  const lc = legalCoverage(project, template);
  const states = ["수행", "일부", "점검 필요", "기록 없음", "제외"] as const;
  const areas = AREAS.filter((a) => lc.rows.some((r) => r.task.area === a));
  return (
    <VizRow cols={2}>
      <VizCard title="관리항목별 수행 상태" note="관리항목마다 세부업무를 판정 상태로 쌓았습니다. 붉은 칸(점검 필요)이 먼저 볼 곳입니다.">
        <ul className="space-y-2">{areas.map((a) => {
          const rows = lc.rows.filter((r) => r.task.area === a);
          return (
            <li key={a} className="grid grid-cols-[7rem_minmax(0,1fr)_2.5rem] gap-2 items-center text-xs">
              <span className="text-slate-300">{a}</span>
              <Stack legend={false} height={10} label={a} segments={states.map((s) => ({ label: s, value: count(rows, (r) => r.state === s), color: STATE_TONE[s], note: rows.filter((r) => r.state === s).map((r) => r.task.id).join(", ") }))} />
              <span className="text-slate-400 tabular-nums text-right">{rows.length}</span>
            </li>
          );
        })}</ul>
        <div className="flex flex-wrap gap-4 mt-3 text-[11px] text-slate-400">{states.map((s) => <span key={s} className="inline-flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm border border-slate-700" style={{ background: STATE_TONE[s] }} />{s} {lc.rows.filter((r) => r.state === s).length}</span>)}</div>
      </VizCard>
      <VizCard title="단계별 수행률" note="해당 단계에서 제외를 뺀 세부업무 중 「수행」 비율">
        <div className="space-y-4">{STAGES.map((st) => {
          const rows = lc.rows.filter((r) => r.task.stage === st && r.state !== "제외");
          const done = count(rows, (r) => r.state === "수행");
          return <Meter key={st} label={`${st} 단계 (${done}/${rows.length})`} value={rows.length ? Math.round((done / rows.length) * 100) : null} />;
        })}</div>
        <div className="mt-5"><Meter label={`전체 (${lc.done}/${lc.applicable})`} value={lc.rate} note="70% 미만 위험색, 90% 이상 정상색" /></div>
      </VizCard>
    </VizRow>
  );
}

// ── 조치·의사결정 > 조치 지시
export function ActionsVisual({ project }: P) {
  const d = actionStatus(project);
  const g = gov(project);
  const asOf = project.asOf;
  const late = (a: (typeof d.open)[number]) => (asOf && a.due ? days(a.due, asOf) : null);
  const aging = [
    { label: "기한 없음", value: count(d.open, (a) => !a.due), color: STATUS.none },
    { label: "기한 내", value: count(d.open, (a) => (late(a) ?? 1) <= 0 && !!a.due), color: SERIES[0] },
    { label: "1~7일 경과", value: count(d.open, (a) => { const l = late(a); return l !== null && l >= 1 && l <= 7; }), color: STATUS.warning },
    { label: "8~30일 경과", value: count(d.open, (a) => { const l = late(a); return l !== null && l >= 8 && l <= 30; }), color: STATUS.serious },
    { label: "30일 초과", value: count(d.open, (a) => (late(a) ?? 0) > 30), color: STATUS.critical },
  ];
  const sources = Object.entries(ACTION_SOURCES).map(([k, label]) => ({ label, value: count(g.actions, (a) => a.source.kind === k), note: `미이행 ${count(d.open, (a) => a.source.kind === k)}건` })).filter((x) => x.value).sort((a, b) => b.value - a.value);
  return (
    <VizRow>
      <VizCard title="이행 단계" note="지시 → 진행 → 이행완료(보고) → PMO 확인">
        <Stack label="조치 지시 상태" segments={ACTION_STATUS.map((s, i) => ({ label: s, value: count(g.actions, (a) => a.status === s), color: [STATUS.none, SERIES[0], STATUS.warning, STATUS.good][i] }))} />
      </VizCard>
      <VizCard title="미이행 지시의 기한 경과" note={asOf ? `자료 기준일 ${asOf} 기준. 오른쪽(붉은색)으로 갈수록 오래 밀린 지시입니다.` : "자료 기준일이 없어 경과일을 계산하지 않습니다."}>
        <Stack label="기한 경과" segments={aging} />
      </VizCard>
      <VizCard title="지시가 나온 곳" note="어느 관리 활동에서 지시가 많이 나오는지">
        <Bars items={sources} />
      </VizCard>
    </VizRow>
  );
}

// ── 관리 기준 > 요구사항 추적
export function TraceVisual({ project }: P) {
  const g = gov(project);
  const t = traceability(project);
  const flow = REQ_STATUS.filter((s) => s !== "제외");
  return (
    <VizRow cols={2}>
      <VizCard title="요구사항 진행 단계" note="식별 → 완료. 앞 단계에 몰려 있으면 일정 위험입니다(제외 건 별도).">
        <Bars items={flow.map((s, i) => ({ label: s, value: count(g.requirements, (r) => r.status === s), color: RAMP[Math.min(RAMP.length - 1, 1 + i)] }))} suffix="건" />
      </VizCard>
      <VizCard title="추적 연결 상태" note="요구사항이 시험·산출물과 이어져 있는 비율">
        <div className="space-y-4">
          <Meter label={`시험 연결 (${t.total - t.noTest.length}/${t.total})`} value={t.coverage} />
          <Meter label={`산출물 연결 (${t.total - t.noDoc.length}/${t.total})`} value={t.total ? Math.round(((t.total - t.noDoc.length) / t.total) * 100) : null} />
          <Meter label={`시험 실패 없음 (${t.total - t.withFailures.length}/${t.total})`} value={t.total ? Math.round(((t.total - t.withFailures.length) / t.total) * 100) : null} />
        </div>
      </VizCard>
    </VizRow>
  );
}

// ── 관리 기준 > 위험·변경
export function RisksVisual({ project }: P) {
  const g = gov(project);
  const r = riskSummary(project);
  const s = scopeDrift(project);
  return (
    <VizRow>
      <VizCard title="진행 중 위험의 등급·대응" note="높음 위험이 「수용」으로만 남아 있으면 재검토합니다.">
        <Grid rows={["높음", "중간", "낮음"] as const} cols={RISK_STRATEGY} value={(lv, st) => count(r.open, (x) => riskLevel(x) === lv && x.strategy === st)}
          tone={(lv, _c, v) => (v === 0 ? TRACK : lv === "높음" ? "#9f1239" : lv === "중간" ? "#92400e" : "#334155")} tip={(lv, st, v) => `${lv} 위험 · ${st} ${v}건`} />
      </VizCard>
      <VizCard title="변경 요청 처리 상태" note={`승인 누적 ${s.approvedDays}일 · ${s.approvedMM}M/M`}>
        <Stack label="변경 요청" segments={CHANGE_STATUS.map((st, i) => ({ label: st, value: count(g.changes, (c) => c.status === st), color: [STATUS.none, STATUS.warning, STATUS.good, STATUS.critical, SERIES[0]][i] }))} />
      </VizCard>
      <VizCard title="범위 변동" note="기준선 요구사항 수 대비 현재 수">
        {s.baseline ? <PlanActual unit="건" overAt={105} items={[{ label: `기준선 ${s.baseline.version}`, plan: s.baseline.scopeCount, actual: s.currentScope, note: `승인 변경 ${s.approvedDays}일 · 대기 ${s.pending.length}건` }]} /> : <p className="text-xs text-slate-500">등록된 기준선이 없습니다.</p>}
      </VizCard>
    </VizRow>
  );
}

// ── 관리 기준 > 감리 대응
export function AuditVisual({ project }: P) {
  const g = gov(project);
  const a = auditSummary(project);
  return (
    <VizRow cols={2}>
      <VizCard title="개선권고 구분 × 조치 상태" note="필수 권고가 「조치중」·「반영불가」에 있으면 위원회 보고 대상입니다.">
        <Grid rows={AUDIT_CLASS} cols={AUDIT_STATUS} value={(c, s) => count(g.audits, (x) => x.recClass === c && x.status === s)}
          tone={(c, s, v) => (v === 0 ? TRACK : s === "조치완료" ? "#14532d" : c === "필수" ? "#9f1239" : c === "협의" ? "#92400e" : "#334155")} tip={(c, s, v) => `${c} · ${s} ${v}건`} />
      </VizCard>
      <VizCard title="감리 영역별 조치 중" note={`전체 ${g.audits.length}건 중 조치 중 ${a.open.length}건`}>
        <Bars items={AUDIT_AREAS.map((ar) => ({ label: ar, value: count(a.open, (x) => x.area === ar), note: `전체 ${count(g.audits, (x) => x.area === ar)}건` }))} color={SERIES[1]} suffix="건" />
      </VizCard>
    </VizRow>
  );
}

// ── 관리 기준 > FP·M/M·성과
export function FpVisual({ project }: P) {
  const fin = project.domain === "finance";
  const f = fpReview(project);
  const m = mmReview(project);
  const k = kpiReview(project);
  return (
    <VizRow cols={2}>
      {fin ? (
        <VizCard title="역할별 M/M 계획 대비 실적" note="세로선이 계획(100%). 110%를 넘으면 위험색입니다.">
          <PlanActual unit="M/M" items={m.roles.map((r) => ({ label: r.role || "역할 미기재", plan: r.planMM, actual: r.actualMM, note: r.cost ? `실적 사업비 ${r.cost.toLocaleString()}만원` : undefined }))} />
        </VizCard>
      ) : (
        <VizCard title="시점별 기능점수(FP)" note="계약 → 설계 → 종료. 10% 넘는 변동은 승인 변경 근거가 필요합니다.">
          <Bars color={SERIES[0]} items={[["계약", f.contract], ["설계", f.design], ["종료", f.final]].filter(([, x]) => x).map(([l, x]) => ({ label: l as string, value: (x as NonNullable<typeof f.contract>).total, note: `${(x as NonNullable<typeof f.contract>).date ?? "일자 미상"} · ${(x as NonNullable<typeof f.contract>).method}` }))} empty="FP 산정 기록이 없습니다." />
          <p className="text-[11px] text-slate-400 mt-3">설계 변동 {f.designRate ?? "—"}% · 종료 변동 {f.finalRate ?? "—"}%</p>
        </VizCard>
      )}
      <VizCard title="성과지표(KPI) 달성" note="목표선 대비 실적. 낮을수록 좋은 지표는 목표 이하가 달성입니다.">
        {k.rows.length ? (
          <ul className="space-y-2">{k.rows.map(({ kpi, achieved }) => (
            <li key={kpi.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-300 truncate" title={kpi.evidence}>{kpi.name}</span>
              <span className="tabular-nums text-slate-200 whitespace-nowrap">{kpi.actual ?? "—"} / {kpi.target}{kpi.unit} <span className="ml-1" style={{ color: achieved === null ? "#94a3b8" : achieved ? STATUS.good : STATUS.critical }}>{achieved === null ? "미측정" : achieved ? "✓ 달성" : "✕ 미달"}</span></span>
            </li>
          ))}</ul>
        ) : <p className="text-xs text-slate-500">등록된 성과지표가 없습니다.</p>}
      </VizCard>
    </VizRow>
  );
}

// ── 관리 기준 > 인력·조달
export function StaffingVisual({ project, template: t }: P) {
  const template = t ?? defaultTemplate();
  const g = gov(project);
  const st = staffingReview(project);
  const sc = subcontractReview(project, template);
  return (
    <VizRow>
      <VizCard title="인력별 M/M 계획 대비 실적" note="90% 미만은 미투입, 110% 초과는 과투입으로 봅니다.">
        <PlanActual unit="" items={g.staff.filter((s) => s.status !== "예정").map((s) => ({ label: `${s.name}(${s.role})`, plan: s.planMM, actual: s.actualMM, note: `${s.grade}/${s.reqGrade} 요구 · ${s.status}` }))} />
      </VizCard>
      <VizCard title="투입 상태와 등급" note={`등급 미달 ${st.gradeShort.length}명 · 미승인 교체 ${st.unapproved.length}명`}>
        <Stack label="투입 상태" segments={(["투입", "교체", "예정", "철수"] as const).map((s, i) => ({ label: s, value: count(g.staff, (x) => x.status === s), color: [SERIES[0], STATUS.warning, STATUS.none, "#334155"][i] }))} />
        <ul className="mt-4 space-y-1.5 text-xs">
          {st.gradeShort.map((s) => <li key={s.id} className="flex justify-between"><span className="text-slate-300">{s.name}({s.role})</span><span style={{ color: STATUS.warning }}>! 투입 {s.grade} / 요구 {s.reqGrade}</span></li>)}
          {st.unapproved.map((s) => <li key={`u-${s.id}`} className="flex justify-between"><span className="text-slate-300">{s.name}({s.role})</span><span style={{ color: STATUS.critical }}>✕ 교체 미승인</span></li>)}
          {!st.gradeShort.length && !st.unapproved.length && <li className="text-slate-500">등급 미달·미승인 교체 없음</li>}
        </ul>
      </VizCard>
      <VizCard title="하도급 비율" note={`실제 합계 ${sc.actualRatio}% · 점검 한도 ${sc.limit}%`}>
        <PlanActual unit="%" overAt={100} items={[{ label: "하도급 합계(한도 대비)", plan: sc.limit, actual: sc.actualRatio, cap: true, note: `계획 ${sc.plannedRatio}% · 한도 이하면 정상` }, ...g.subcontracts.map((s) => ({ label: `${s.vendor}(계획 대비)`, plan: s.plannedRatio, actual: s.actualRatio, cap: true, note: `${s.scope} · ${s.approval}` }))]} />
      </VizCard>
    </VizRow>
  );
}

// ── 관리 기준 > 보안·개인정보
export function SecurityVisual({ project }: P) {
  const g = gov(project);
  const s = securityReview(project);
  return (
    <VizRow>
      {(["보안", "개인정보"] as const).map((c) => (
        <VizCard key={c} title={`${c} 점검 상태`} note={`${c} 항목 ${count(g.security, (x) => x.category === c)}개`}>
          <Stack label={c} segments={SEC_STATUS.map((st, i) => ({ label: st, value: count(g.security, (x) => x.category === c && x.status === st), color: [STATUS.good, STATUS.critical, STATUS.warning, "#334155"][i] }))} />
        </VizCard>
      ))}
      <VizCard title="취약점 조치" note={`미조치 ${s.openWeakness}건 · 회색 막대=발견, 채운 막대=조치`}>
        <PlanActual legend={false} unit="건" overAt={1000} items={g.scans.map((x) => ({ label: `${x.tool} ${x.date ?? ""}`, plan: x.found, actual: x.fixed, note: "계획=발견, 실적=조치" }))} />
      </VizCard>
    </VizRow>
  );
}

// ── 관리 기준 > 이해관계자·변화
export function StakeholdersVisual({ project }: P) {
  const g = gov(project);
  const sh = stakeholderReview(project);
  const lv = [5, 4, 3, 2, 1] as const;
  const stanceColor = { 지지: STATUS.good, 중립: SERIES[0], 우려: STATUS.critical } as const;
  return (
    <VizRow>
      <VizCard title="영향력 × 관심도" note="오른쪽 위(영향·관심 모두 높음)가 핵심 관리 대상. 점 색은 입장입니다.">
        <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-1 max-w-[17rem]">
          <div className="flex flex-col justify-between text-[10px] text-slate-500 py-1"><span>5</span><span>1</span></div>
          <div className="grid grid-cols-5 gap-[2px]">{lv.flatMap((inf) => [1, 2, 3, 4, 5].map((int) => {
            const xs = g.stakeholders.filter((s) => s.influence === inf && s.interest === int);
            return (
              <Tip key={`${inf}-${int}`} tip={xs.length ? xs.map((s) => `${s.name}(${s.org}) · ${s.stance}`).join(", ") : `영향 ${inf} · 관심 ${int}`}>
                <div className="aspect-square rounded flex flex-wrap items-center justify-center gap-0.5 p-0.5" style={{ background: inf >= 4 && int >= 4 ? "#172554" : "#0b1118" }}>
                  {xs.map((s) => <span key={s.id} className="w-2.5 h-2.5 rounded-full" style={{ background: stanceColor[s.stance] }} />)}
                </div>
              </Tip>
            );
          }))}</div>
        </div>
        <p className="text-[10px] text-slate-500 mt-1 max-w-[17rem] text-center">관심도 1 → 5 · 세로 영향력</p>
        <div className="flex gap-4 mt-2 text-[11px] text-slate-400">{Object.entries(stanceColor).map(([l, c]) => <span key={l} className="inline-flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: c }} />{l} {count(g.stakeholders, (s) => s.stance === l)}</span>)}</div>
      </VizCard>
      <VizCard title="의견 반영" note={`반영률 ${sh.reflectRate ?? "—"}% · 사유 없는 미반영 ${sh.rejectedNoReason.length}건`}>
        <Stack label="의견" segments={statusSeg([["반영", count(g.stakeholders.flatMap((s) => s.opinions), (o) => o.status === "반영"), "good"], ["검토중", sh.pending.length, "warning"], ["미반영", count(g.stakeholders.flatMap((s) => s.opinions), (o) => o.status === "미반영"), "critical"]])} />
      </VizCard>
      <VizCard title="변화관리 활동" note={`기한 경과 ${sh.lateActivities.length}건`}>
        <Stack label="변화관리" segments={(["완료", "진행", "계획"] as const).map((s, i) => ({ label: s, value: count(sh.activities, (a) => a.status === s), color: [STATUS.good, SERIES[0], STATUS.none][i] }))} />
      </VizCard>
    </VizRow>
  );
}

// ── 관리 기준 > 교훈
export function LessonsVisual({ project }: P) {
  const l = lessonsReview(project);
  const g = gov(project);
  const phases = [...new Set(g.lessons.map((x) => x.phase || "단계 미기재"))];
  return (
    <VizRow cols={2}>
      <VizCard title="유형별 교훈" note={`재사용 표시 ${l.reusable.length}/${l.total}건 · 재사용 건은 방법론 템플릿 점검표로 보낼 수 있습니다.`}>
        <Bars items={l.byKind.map((k, i) => ({ label: k.kind, value: k.n, color: SERIES[i], note: `재사용 ${count(l.reusable, (x) => x.kind === k.kind)}건` }))} suffix="건" />
      </VizCard>
      <VizCard title="단계별 교훈" note="교훈이 특정 단계에 몰려 있는지">
        <Bars items={phases.map((p) => ({ label: p, value: count(g.lessons, (x) => (x.phase || "단계 미기재") === p) }))} suffix="건" />
      </VizCard>
    </VizRow>
  );
}

// ── 보고 > 정기보고
export function ReportVisual({ project }: P) {
  const d = actionStatus(project);
  return (
    <VizCard title="관리항목별 미이행 조치 지시" note="정기보고 본문과 같은 12개 관리항목 순서. 붉은색은 기한 경과입니다.">
      <ul className="grid md:grid-cols-2 gap-x-8 gap-y-2">{d.byArea.map((x) => (
        <li key={x.area} className="grid grid-cols-[7rem_minmax(0,1fr)_4rem] items-center gap-2 text-xs">
          <span className="text-slate-300">{x.area}</span>
          <Stack legend={false} height={8} label={x.area} total={Math.max(1, ...d.byArea.map((y) => y.total))} segments={[{ label: "기한 경과", value: x.overdue, color: STATUS.critical }, { label: "미이행", value: x.open - x.overdue, color: STATUS.warning }, { label: "이행", value: x.total - x.open, color: STATUS.good }]} />
          <span className="text-slate-400 tabular-nums text-right">{x.open}/{x.total}</span>
        </li>
      ))}</ul>
      <div className="flex gap-4 mt-3 text-[11px] text-slate-400">{([["기한 경과", STATUS.critical], ["미이행", STATUS.warning], ["이행", STATUS.good]] as const).map(([l, c]) => <span key={l} className="inline-flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: c }} />{l}</span>)}</div>
    </VizCard>
  );
}

// ── 연동·설정 > PMS 연동
export function ApmsVisual({ project }: P) {
  const g = gov(project);
  const asOf = project.asOf;
  return (
    <VizRow cols={2}>
      <VizCard title="연동 원천별 최신성" note={asOf ? `자료 기준일 ${asOf} 대비 마지막 가져온 날. 7일이 넘으면 판정이 낡습니다.` : "자료 기준일이 없습니다."}>
        <Bars items={g.sources.map((s) => { const age = asOf && s.importedOn ? days(s.importedOn, asOf) : null; return { label: s.name, value: age ?? 0, suffix: "일", color: age === null ? STATUS.none : age > 7 ? STATUS.critical : age > 3 ? STATUS.warning : STATUS.good, note: `${s.importedOn ?? "미상"} · ${s.rows}행` }; })} max={14} empty="아직 가져온 원천이 없습니다." />
      </VizCard>
      <VizCard title="가져온 데이터 구성" note="PMO가 따로 입력하지 않아도 판정에 쓰이는 행 수">
        <Bars items={[{ label: "WBS 작업", value: g.wbs.length }, { label: "티켓(Jira 등)", value: g.tickets.length }, { label: "보고서·회의록", value: g.docs.length }]} suffix="행" />
      </VizCard>
    </VizRow>
  );
}

// 임원 요약 표에 붙는 작은 추이선
export function TrendSpark({ values, label }: { values: (number | null)[]; label: string }) {
  const last = values.filter((v): v is number => v !== null);
  const falling = last.length >= 2 && last[last.length - 1] < last[last.length - 2];
  return <Spark values={values} label={label} color={falling ? STATUS.critical : SERIES[0]} />;
}
