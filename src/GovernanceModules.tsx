// 신규 관리 항목 화면: N1 기능점수·M/M·성과, N2·N3 인력·하도급, N4 보안·개인정보, N5 교훈, N6 이해관계자·변화, N7 APMS 연동.
import { useState } from "react";
import type { ClientProject } from "./clientPMO";
import { STAGES } from "./byeolpyo5";
import {
  APPROVAL, CHANGE_ACT_KINDS, CHANGE_ACT_STATUS, FP_POINTS, GRADES, LESSON_KINDS, OPINION_STATUS, SEC_CATEGORY, SEC_STATUS,
  STAFF_STATUS, STANCES, SUB_STATUS, type MethodTemplate,
} from "./governance";
import { fpReview, kpiReview, lessonsReview, lessonsToTemplate, mmReview, securityReview, stakeholderReview, staffingReview, subcontractReview } from "./compliance";
import { APMS_ENTITIES, PMS_SOURCES, guessMapping, importApms, isImported, parseCsv, type ApmsEntity, type ApmsMapping, type PmsSource } from "./apms";
import { PmsData } from "./PerspectivePanel";
import { ActBtn, Empty, Field, Head, Legal, NumField, Select, Stat, Stats, Table, btn, input, panel, td, uid, type Sub } from "./govUi";

const fin = (p: ClientProject) => p.domain === "finance";
const scores = ["1", "2", "3", "4", "5"] as const;

// N1. 공공: 기능점수(FP) 적정성 / 금융: M/M 계획 대비 실적. 두 프로필 모두 성과지표를 함께 본다.
export function Fp({ project, g, set }: Sub) {
  const f = fpReview(project);
  const m = mmReview(project);
  const k = kpiReview(project);
  const updFp = (id: string, patch: Record<string, unknown>) => set({ fp: g.fp.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const updKpi = (id: string, patch: Record<string, unknown>) => set({ kpis: g.kpis.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const rate = (r: number | null) => (r === null ? "—" : `${r > 0 ? "+" : ""}${r}%`);
  return (
    <>
      {fin(project) ? (
        <>
          <Stats>
            <Stat label="M/M 실적" value={`${m.actualMM}/${m.planMM}`} note={`계획 대비 ${m.rate ?? "—"}%`} warn={m.rate !== null && m.rate > 100} />
            <Stat label="승인 변경 공수" value={`+${m.changeMM}M/M`} note="변경 요청 대장의 승인·반영완료 공수" />
            <Stat label="실적 사업비" value={m.planCost ? `${m.actualCost.toLocaleString()}만원` : "—"} note={m.planCost ? `계획 ${m.planCost.toLocaleString()}만원 · 단가 × M/M` : "인력 단가를 입력하면 계산합니다"} />
            <Stat label="110% 초과 역할" value={`${m.over.length}개`} note={m.over.map((r) => r.role).join(", ") || "없음"} warn={m.over.length > 0} />
          </Stats>
          <section className={panel}>
            <Head title="역할별 M/M 계획 대비 실적 · 금융 프로필" note="금융권 IT 사업은 사업 규모와 대가를 투입공수(M/M)로 관리합니다. 인력 등록·단가는 「인력·조달」 화면에서 입력합니다." />
            <Table min={700} head={["역할", "계획 M/M", "실적 M/M", "실적률", "실적 사업비(만원)", "판정"]}>
              {m.roles.map((r) => (
                <tr key={r.role}>
                  <td className={td}>{r.role || "역할 미기재"}</td><td className={td}>{r.planMM}</td><td className={td}>{r.actualMM}</td>
                  <td className={td}><div className="flex items-center gap-2"><div className="h-2 w-24 bg-slate-800 rounded"><div className={`h-2 rounded ${r.rate !== null && r.rate > 110 ? "bg-rose-400" : "bg-teal-400"}`} style={{ width: `${Math.min(100, r.rate ?? 0)}%` }} /></div>{r.rate ?? "—"}%</div></td>
                  <td className={td}>{r.cost ? r.cost.toLocaleString() : "단가 미입력"}</td>
                  <td className={`${td} text-xs`}>{r.rate !== null && r.rate > 110 ? <span className="text-rose-300">계획 초과, 변경 승인 확인</span> : <span className="text-slate-500">정상 범위</span>}</td>
                </tr>
              ))}
            </Table>
            {!m.roles.length && <Empty>투입인력이 없습니다. 인력·조달 화면에서 등록하세요.</Empty>}
          </section>
        </>
      ) : (
        <>
          <Stats>
            <Stat label="계약 시점 FP" value={f.contract ? String(f.contract.total) : "—"} note={f.contract ? `${f.contract.date ?? "일자 미상"} · ${f.contract.method}` : "기록 없음"} />
            <Stat label="설계 시점 FP" value={f.design ? String(f.design.total) : "—"} note={`계약 대비 ${rate(f.designRate)}`} warn={f.designRate !== null && Math.abs(f.designRate) > 10} />
            <Stat label="종료 시점 FP" value={f.final ? String(f.final.total) : "—"} note={`설계 대비 ${rate(f.finalRate)}`} warn={f.finalRate !== null && Math.abs(f.finalRate) > 10} />
            <Stat label="변동 근거(승인 변경)" value={`${f.approvedChanges.length}건`} note={f.needsBasis ? "10% 넘는 변동에 승인 변경 근거가 없습니다" : `기능 요구사항 ${f.candidates}건(FP 산정 참고)`} warn={f.needsBasis} />
          </Stats>
          <section className={panel}>
            <Head title="기능점수 적정성 검토" note="계약·설계·종료 시점 FP를 비교하고, 변동은 승인된 변경 요청으로 설명되는지 봅니다. 요구사항 수는 FP 후보 규모를 보는 참고치이며 FP 값이 아닙니다.">
              <Legal ids="E-INT-4" />
              <button className={btn} onClick={() => set({ fp: [...g.fp, { id: uid("FP"), point: "설계", date: project.asOf, total: 0, method: "정통법", evidence: "FP 산정 보고서" }] })}>FP 기록 추가</button>
            </Head>
            <Table min={700} head={["시점", "일자", "FP", "산정 방식", "근거"]}>
              {g.fp.map((x) => (
                <tr key={x.id}>
                  <td className={`${td} w-28`}><Select label="시점" value={x.point} options={FP_POINTS} onChange={(v) => updFp(x.id, { point: v })} /></td>
                  <td className={`${td} w-36`}><Field label="일자" type="date" value={x.date ?? ""} onChange={(v) => updFp(x.id, { date: v || null })} /></td>
                  <td className={`${td} w-28`}><NumField label="FP" value={x.total} onChange={(v) => updFp(x.id, { total: Math.max(0, v) })} /></td>
                  <td className={`${td} w-32`}><Field label="산정 방식" value={x.method} onChange={(v) => updFp(x.id, { method: v })} /></td>
                  <td className={td}><Field label="근거" value={x.evidence} onChange={(v) => updFp(x.id, { evidence: v })} /></td>
                </tr>
              ))}
            </Table>
            {!g.fp.length && <Empty>FP 기록이 없습니다.</Empty>}
            {f.approvedChanges.length > 0 && <p className="text-xs text-slate-400 mt-3">승인 변경: {f.approvedChanges.map((c) => `${c.id} ${c.title}`).join(", ")}</p>}
          </section>
        </>
      )}
      <section className={panel}>
        <Head title="성과지표" note="기획(목표 수립) → 집행(단계별 평가) → 사후관리(달성 평가)">
          <Legal ids={fin(project) ? "FP-PRF · FE-PRF · FA-PRF" : "P-PRF · E-PRF · A-PRF"} />
          <button className={btn} onClick={() => set({ kpis: [...g.kpis, { id: uid("K"), stage: "집행", name: "새 성과지표", unit: "%", target: 0, actual: null, higherIsBetter: true, evidence: "성과관리 계획서" }] })}>지표 추가</button>
        </Head>
        <Table min={900} head={["단계", "지표", "단위", "목표", "실적", "방향", "판정", "근거"]}>
          {k.rows.map(({ kpi: x, achieved }) => (
            <tr key={x.id}>
              <td className={`${td} w-28`}><Select label="단계" value={x.stage} options={STAGES} onChange={(v) => updKpi(x.id, { stage: v })} /></td>
              <td className={td}><Field label="지표" value={x.name} onChange={(v) => updKpi(x.id, { name: v })} /></td>
              <td className={`${td} w-16`}><Field label="단위" value={x.unit} onChange={(v) => updKpi(x.id, { unit: v })} /></td>
              <td className={`${td} w-24`}><NumField label="목표" value={x.target} onChange={(v) => updKpi(x.id, { target: v })} /></td>
              <td className={`${td} w-24`}><input aria-label="실적" type="number" step="any" className={input} value={x.actual ?? ""} placeholder="미측정" onChange={(e) => updKpi(x.id, { actual: e.target.value === "" ? null : Number(e.target.value) })} /></td>
              <td className={`${td} w-24`}><Select label="방향" value={x.higherIsBetter ? "높을수록 좋음" : "낮을수록 좋음"} options={["높을수록 좋음", "낮을수록 좋음"] as const} onChange={(v) => updKpi(x.id, { higherIsBetter: v === "높을수록 좋음" })} /></td>
              <td className={`${td} w-20 text-xs`}>{achieved === null ? <span className="text-slate-500">미측정</span> : achieved ? <span className="text-teal-300">달성</span> : <span className="text-rose-300">미달</span>}</td>
              <td className={`${td} w-40`}><Field label="근거" value={x.evidence} onChange={(v) => updKpi(x.id, { evidence: v })} /></td>
            </tr>
          ))}
        </Table>
        {!g.kpis.length && <Empty>성과지표가 없습니다.</Empty>}
      </section>
    </>
  );
}

// N2·N3. 투입인력 계획·변경, 하도급·조달(공공) / 외부주문·재위탁(금융)
export function Staffing({ project, g, set, template }: Sub & { template: MethodTemplate }) {
  const s = staffingReview(project);
  const sub = subcontractReview(project, template);
  const updStaff = (id: string, patch: Record<string, unknown>) => set({ staff: g.staff.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const updSub = (id: string, patch: Record<string, unknown>) => set({ subcontracts: g.subcontracts.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const short = new Set(s.gradeShort.map((x) => x.id));
  const under = new Set(s.underInput.map((x) => x.id));
  const f = fin(project);
  return (
    <>
      <Stats>
        <Stat label="투입 M/M" value={`${s.actualMM}/${s.planMM}`} note={`투입률 ${s.rate ?? "—"}% · 계획 90% 미만 ${s.underInput.length}명`} warn={s.underInput.length > 0} />
        <Stat label="요구 등급 미달" value={`${s.gradeShort.length}명`} note="제안·계약 등급보다 낮은 투입" warn={s.gradeShort.length > 0} />
        <Stat label="미승인 인력 교체" value={`${s.unapproved.length}건`} note={`교체 ${s.replaced.length}건 중`} warn={s.unapproved.length > 0} />
        <Stat label={f ? "외부주문 비율" : "하도급 비율"} value={`${sub.actualRatio}%`} note={`계획 ${sub.plannedRatio}% · 점검 한도 ${sub.limit}% · 미승인 ${sub.unapproved.length}건`} warn={sub.overLimit || sub.unapproved.length > 0} />
      </Stats>
      <section className={panel}>
        <Head title="투입인력 대장" note={f ? "금융 프로필: 계획·실적 M/M과 월 단가로 사업비를 계산합니다. 인력 변경은 승인 여부를 확인합니다." : "투입인력 계획의 적정성, 계획 준수, 인력변경 적정성을 점검합니다."}>
          <Legal ids={f ? "FE-RES-1~3" : "E-RES-1~3"} />
          <button className={btn} onClick={() => set({ staff: [...g.staff, { id: uid("S"), name: "새 인력", role: "", reqGrade: "중급", grade: "중급", planMM: 0, actualMM: 0, rate: 0, status: "예정", changedOn: null, replacement: "", approval: "해당없음", evidence: "인력 투입 계획서" }] })}>인력 추가</button>
        </Head>
        <Table min={1350} head={["이름", "역할", "요구 등급", "투입 등급", "계획 M/M", "실적 M/M", "단가(만원/M·M)", "상태", "변경일", "교체 인력", "승인", "판정", "조치 지시"]}>
          {g.staff.map((x) => (
            <tr key={x.id}>
              <td className={`${td} w-24`}><Field label="이름" value={x.name} onChange={(v) => updStaff(x.id, { name: v })} /></td>
              <td className={`${td} w-32`}><Field label="역할" value={x.role} onChange={(v) => updStaff(x.id, { role: v })} /></td>
              <td className={`${td} w-20`}><Select label="요구 등급" value={x.reqGrade} options={GRADES} onChange={(v) => updStaff(x.id, { reqGrade: v })} /></td>
              <td className={`${td} w-20`}><Select label="투입 등급" value={x.grade} options={GRADES} onChange={(v) => updStaff(x.id, { grade: v })} /></td>
              <td className={`${td} w-20`}><NumField label="계획 M/M" value={x.planMM} onChange={(v) => updStaff(x.id, { planMM: v })} /></td>
              <td className={`${td} w-20`}><NumField label="실적 M/M" value={x.actualMM} onChange={(v) => updStaff(x.id, { actualMM: v })} /></td>
              <td className={`${td} w-24`}><NumField label="단가" value={x.rate} onChange={(v) => updStaff(x.id, { rate: Math.max(0, v) })} /></td>
              <td className={`${td} w-20`}><Select label="상태" value={x.status} options={STAFF_STATUS} onChange={(v) => updStaff(x.id, { status: v, changedOn: v === "교체" || v === "철수" ? x.changedOn ?? project.asOf : x.changedOn })} /></td>
              <td className={`${td} w-36`}><Field label="변경일" type="date" value={x.changedOn ?? ""} onChange={(v) => updStaff(x.id, { changedOn: v || null })} /></td>
              <td className={`${td} w-28`}><Field label="교체 인력" value={x.replacement} onChange={(v) => updStaff(x.id, { replacement: v })} /></td>
              <td className={`${td} w-24`}><Select label="승인" value={x.approval} options={APPROVAL} onChange={(v) => updStaff(x.id, { approval: v })} /></td>
              <td className={`${td} w-28 text-xs`}>
                {short.has(x.id) && <p className="text-amber-300">등급 미달</p>}
                {under.has(x.id) && <p className="text-amber-300">계획 대비 미투입</p>}
                {x.status === "교체" && x.approval !== "승인" && <p className="text-rose-300">교체 미승인</p>}
                {!short.has(x.id) && !under.has(x.id) && !(x.status === "교체" && x.approval !== "승인") && <p className="text-slate-500">정상</p>}
              </td>
              <td className={`${td} w-24`}><ActBtn project={project} g={g} set={set} kind="staff" refId={x.id} basis={`투입인력 ${x.name}(${x.role}) 점검`} task={x.status === "교체" ? "인력변경 승인요청서와 교체 인력 경력 증빙 제출" : "투입 계획 준수 방안 제출"} /></td>
            </tr>
          ))}
        </Table>
        {!g.staff.length && <Empty>투입인력이 없습니다.</Empty>}
      </section>
      <section className={panel}>
        <Head title={f ? "외부주문·재위탁 대장" : "하도급·조달 대장"} note={f ? "전자금융감독규정의 외부주문 등에 대한 기준과 기관 내규로 계약·재위탁·인력 보안을 점검합니다." : `하도급 계획 대비 실제 비율·금액, 발주기관 승인 여부를 봅니다. 비율 합계는 방법론 템플릿의 점검 한도(${sub.limit}%)와 비교합니다.`}>
          <Legal ids={f ? "FE-PRC-1~2" : "E-PRC-1~2"} />
          <button className={btn} onClick={() => set({ subcontracts: [...g.subcontracts, { id: uid("SUB"), vendor: "새 업체", scope: "", plannedRatio: 0, actualRatio: 0, plannedAmount: 0, actualAmount: 0, approval: "미승인", status: "계획", evidence: "하도급 계획서" }] })}>업체 추가</button>
        </Head>
        <Table min={1150} head={["업체", "범위", "계획 비율(%)", "실제 비율(%)", "계획 금액(백만원)", "실제 금액(백만원)", "승인", "상태", "근거", "조치 지시"]}>
          {g.subcontracts.map((x) => (
            <tr key={x.id} className={sub.overPlan.some((o) => o.id === x.id) || x.approval === "미승인" ? "bg-amber-400/5" : ""}>
              <td className={`${td} w-36`}><Field label="업체" value={x.vendor} onChange={(v) => updSub(x.id, { vendor: v })} /></td>
              <td className={td}><Field label="범위" value={x.scope} onChange={(v) => updSub(x.id, { scope: v })} /></td>
              <td className={`${td} w-20`}><NumField label="계획 비율" value={x.plannedRatio} onChange={(v) => updSub(x.id, { plannedRatio: v })} /></td>
              <td className={`${td} w-20`}><NumField label="실제 비율" value={x.actualRatio} onChange={(v) => updSub(x.id, { actualRatio: v })} /></td>
              <td className={`${td} w-24`}><NumField label="계획 금액" value={x.plannedAmount} onChange={(v) => updSub(x.id, { plannedAmount: v })} /></td>
              <td className={`${td} w-24`}><NumField label="실제 금액" value={x.actualAmount} onChange={(v) => updSub(x.id, { actualAmount: v })} /></td>
              <td className={`${td} w-24`}><Select label="승인" value={x.approval} options={APPROVAL} onChange={(v) => updSub(x.id, { approval: v })} /></td>
              <td className={`${td} w-24`}><Select label="상태" value={x.status} options={SUB_STATUS} onChange={(v) => updSub(x.id, { status: v })} /></td>
              <td className={`${td} w-36`}><Field label="근거" value={x.evidence} onChange={(v) => updSub(x.id, { evidence: v })} /></td>
              <td className={`${td} w-24`}><ActBtn project={project} g={g} set={set} kind="subcontract" refId={x.id} basis={`${x.vendor} ${x.approval === "미승인" ? "미승인" : "계획 대비 초과"}`} task="하도급 승인 신청 또는 계획 변경 사유서 제출" /></td>
            </tr>
          ))}
        </Table>
        {!g.subcontracts.length && <Empty>등록된 업체가 없습니다.</Empty>}
      </section>
    </>
  );
}

// N4. 보안·개인정보 관리계획 이행 점검. GRCS와는 별개로 PMO 점검 결과만 관리한다.
export function Security({ project, g, set }: Sub) {
  const s = securityReview(project);
  const upd = (id: string, patch: Record<string, unknown>) => set({ security: g.security.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const updScan = (id: string, patch: Record<string, unknown>) => set({ scans: g.scans.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const f = fin(project);
  return (
    <>
      <Stats>
        <Stat label="관리계획 이행률" value={s.rate === null ? "—" : `${s.rate}%`} note={`이행 ${s.done}/${s.total}건`} />
        <Stat label="미흡" value={`${s.weak.length}건`} note="점검 결과 미흡 항목" warn={s.weak.length > 0} />
        <Stat label="미점검" value={`${s.unchecked.length}건`} note="점검하지 않은 항목" warn={s.unchecked.length > 0} />
        <Stat label="보안약점 미조치" value={`${s.openWeakness}건`} note={`발견 ${s.found} · 조치 ${s.fixed}`} warn={s.openWeakness > 0} />
      </Stats>
      <section className={panel}>
        <Head title="보안·개인정보 관리계획 점검표" note={f ? "금융 프로필: 정보보호 부서 보안성 검토 반영, 개인(신용)정보 보호, 취약점 점검을 봅니다." : "보안 및 개인정보보호 관리계획의 검토·조정과 이행 점검."}>
          <Legal ids={f ? "FE-SEC-1~2" : "E-SEC-1~2"} />
          <button className={btn} onClick={() => set({ security: [...g.security, { id: uid("SEC"), category: "보안", item: "새 점검 항목", status: "미점검", checkedOn: null, evidence: "보안 점검표" }] })}>항목 추가</button>
        </Head>
        <Table min={950} head={["구분", "점검 항목", "결과", "점검일", "근거", "조치 지시"]}>
          {g.security.map((x) => (
            <tr key={x.id} className={x.status === "미흡" ? "bg-rose-500/5" : ""}>
              <td className={`${td} w-24`}><Select label="구분" value={x.category} options={SEC_CATEGORY} onChange={(v) => upd(x.id, { category: v })} /></td>
              <td className={td}><Field label="점검 항목" value={x.item} onChange={(v) => upd(x.id, { item: v })} /></td>
              <td className={`${td} w-24`}><Select label="결과" value={x.status} options={SEC_STATUS} onChange={(v) => upd(x.id, { status: v })} /></td>
              <td className={`${td} w-36`}><Field label="점검일" type="date" value={x.checkedOn ?? ""} onChange={(v) => upd(x.id, { checkedOn: v || null })} /></td>
              <td className={`${td} w-40`}><Field label="근거" value={x.evidence} onChange={(v) => upd(x.id, { evidence: v })} /></td>
              <td className={`${td} w-24`}><ActBtn project={project} g={g} set={set} kind="security" refId={x.id} basis={`${x.category} 점검 ${x.status}: ${x.item}`} task={`${x.item} 보완 후 결과 보고`} /></td>
            </tr>
          ))}
        </Table>
        {!g.security.length && <Empty>점검 항목이 없습니다.</Empty>}
      </section>
      <section className={panel}>
        <Head title="보안약점 진단 결과 추적" note="진단 도구의 회차별 발견·조치 건수. 원본 결과서는 근거 열에 남깁니다.">
          <button className={btn} onClick={() => set({ scans: [...g.scans, { id: uid("SCAN"), tool: "진단 도구", date: project.asOf, found: 0, fixed: 0, evidence: "보안약점 진단 결과서" }] })}>진단 추가</button>
        </Head>
        <Table min={700} head={["도구", "진단일", "발견", "조치", "미조치", "근거"]}>
          {g.scans.map((x) => (
            <tr key={x.id}>
              <td className={td}><Field label="도구" value={x.tool} onChange={(v) => updScan(x.id, { tool: v })} /></td>
              <td className={`${td} w-36`}><Field label="진단일" type="date" value={x.date ?? ""} onChange={(v) => updScan(x.id, { date: v || null })} /></td>
              <td className={`${td} w-20`}><NumField label="발견" value={x.found} onChange={(v) => updScan(x.id, { found: Math.max(0, Math.round(v)), fixed: Math.min(x.fixed, Math.max(0, Math.round(v))) })} /></td>
              <td className={`${td} w-20`}><NumField label="조치" value={x.fixed} onChange={(v) => updScan(x.id, { fixed: Math.min(x.found, Math.max(0, Math.round(v))) })} /></td>
              <td className={`${td} w-16 ${x.found - x.fixed ? "text-amber-300" : ""}`}>{x.found - x.fixed}</td>
              <td className={`${td} w-48`}><Field label="근거" value={x.evidence} onChange={(v) => updScan(x.id, { evidence: v })} /></td>
            </tr>
          ))}
        </Table>
      </section>
    </>
  );
}

// N6. 이해관계자 영향도 맵, 의견 반영 추적, 변화관리 활동
export function Stakeholders({ project, g, set }: Sub) {
  const s = stakeholderReview(project);
  const upd = (id: string, patch: Record<string, unknown>) => set({ stakeholders: g.stakeholders.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const updOp = (sid: string, oid: string, patch: Record<string, unknown>) => set({ stakeholders: g.stakeholders.map((x) => (x.id === sid ? { ...x, opinions: x.opinions.map((o) => (o.id === oid ? { ...o, ...patch } : o)) } : x)) });
  const updAct = (id: string, patch: Record<string, unknown>) => set({ changeActivities: g.changeActivities.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const late = new Set(s.lateActivities.map((x) => x.id));
  return (
    <>
      <Stats>
        <Stat label="이해관계자" value={`${s.total}명`} note={`핵심(영향·관심 4 이상) ${s.keyPlayers.length}명`} />
        <Stat label="고영향 우려" value={`${s.concerned.length}명`} note={s.concerned.map((x) => x.name).join(", ") || "없음"} warn={s.concerned.length > 0} />
        <Stat label="의견 반영률" value={s.reflectRate === null ? "—" : `${s.reflectRate}%`} note={`검토 중 ${s.pending.length}건 · 사유 없는 미반영 ${s.rejectedNoReason.length}건`} warn={s.pending.length + s.rejectedNoReason.length > 0} />
        <Stat label="변화관리 활동 지연" value={`${s.lateActivities.length}건`} note={`전체 ${s.activities.length}건`} warn={s.lateActivities.length > 0} />
      </Stats>
      <div className="grid xl:grid-cols-[18rem_minmax(0,1fr)] gap-6">
        <section className={panel}>
          <h3 className="font-semibold text-white">영향도 맵</h3>
          <p className="text-xs text-slate-400 mb-4">세로 영향도, 가로 관심도</p>
          <div className="grid grid-cols-5 gap-1">{[5, 4, 3, 2, 1].flatMap((inf) => [1, 2, 3, 4, 5].map((int) => {
            const xs = g.stakeholders.filter((x) => x.influence === inf && x.interest === int);
            return <div key={`${inf}-${int}`} title={xs.map((x) => x.name).join(", ")} className={`aspect-square rounded flex items-center justify-center text-sm ${inf >= 4 && int >= 4 ? "bg-teal-500/20" : "bg-slate-800"} ${xs.some((x) => x.stance === "우려") ? "ring-1 ring-rose-400" : ""} ${xs.length ? "text-white font-bold" : "text-transparent"}`}>{xs.length}</div>;
          }))}</div>
          <p className="text-[11px] text-slate-500 mt-2">붉은 테두리: 우려 입장 포함</p>
        </section>
        <section className={panel}>
          <Head title="이해관계자 대장과 의견 반영" note="의견마다 반영·검토중·미반영과 사유를 남깁니다. 미반영은 사유가 있어야 합니다.">
            <Legal ids={fin(project) ? "FE-STK-1~2" : "E-STK-1~2"} />
            <button className={btn} onClick={() => set({ stakeholders: [...g.stakeholders, { id: uid("SH"), name: "새 이해관계자", org: "", influence: 3, interest: 3, stance: "중립", opinions: [], evidence: "이해관계자 등록부" }] })}>이해관계자 추가</button>
          </Head>
          <div className="space-y-4">{g.stakeholders.map((x) => (
            <div key={x.id} className="rounded-xl bg-slate-900/60 p-3">
              <div className="grid md:grid-cols-[1fr_1.4fr_4rem_4rem_6rem_auto] gap-2 items-center">
                <Field label="이름·직위" value={x.name} onChange={(v) => upd(x.id, { name: v })} />
                <Field label="소속" value={x.org} onChange={(v) => upd(x.id, { org: v })} />
                <Select label="영향도" value={String(x.influence) as (typeof scores)[number]} options={scores} onChange={(v) => upd(x.id, { influence: Number(v) })} />
                <Select label="관심도" value={String(x.interest) as (typeof scores)[number]} options={scores} onChange={(v) => upd(x.id, { interest: Number(v) })} />
                <Select label="입장" value={x.stance} options={STANCES} onChange={(v) => upd(x.id, { stance: v })} />
                <button className={btn} onClick={() => upd(x.id, { opinions: [...x.opinions, { id: uid("OP"), date: project.asOf, text: "새 의견", status: "검토중", reason: "", evidence: "회의록" }] })}>의견 추가</button>
              </div>
              {x.opinions.length > 0 && (
                <div className="mt-2 space-y-1">{x.opinions.map((o) => (
                  <div key={o.id} className="grid md:grid-cols-[8.5rem_minmax(0,1fr)_6rem_minmax(0,0.8fr)_auto] gap-2 items-start text-sm">
                    <Field label="의견일" type="date" value={o.date ?? ""} onChange={(v) => updOp(x.id, o.id, { date: v || null })} />
                    <Field label="의견" value={o.text} onChange={(v) => updOp(x.id, o.id, { text: v })} />
                    <Select label="반영" value={o.status} options={OPINION_STATUS} onChange={(v) => updOp(x.id, o.id, { status: v })} />
                    <div><Field label="사유" value={o.reason} onChange={(v) => updOp(x.id, o.id, { reason: v })} />{o.status === "미반영" && !o.reason.trim() && <span className="text-[11px] text-rose-300">미반영 사유 필요</span>}</div>
                    <ActBtn project={project} g={g} set={set} kind="stakeholder" refId={x.id} basis={`${x.name} 의견: ${o.text}`} task="의견 반영 여부 검토 후 회신" />
                  </div>
                ))}</div>
              )}
            </div>
          ))}</div>
          {!g.stakeholders.length && <Empty>이해관계자가 없습니다.</Empty>}
        </section>
      </div>
      <section className={panel}>
        <Head title="변화관리·교육·홍보 활동" note="변화관리계획의 이행 여부를 점검합니다. 자료 기준일을 넘긴 미완료 활동은 지연으로 표시합니다.">
          <Legal ids={fin(project) ? "FE-CHG-1" : "E-CHG-1~2 · A-CHG-1~2"} />
          <button className={btn} onClick={() => set({ changeActivities: [...g.changeActivities, { id: uid("CA"), stage: "집행", kind: "교육", title: "새 활동", target: "", due: null, status: "계획", evidence: "변화관리 계획서" }] })}>활동 추가</button>
        </Head>
        <Table min={950} head={["단계", "구분", "활동", "대상", "기한", "상태", "근거", "조치 지시"]}>
          {g.changeActivities.map((x) => (
            <tr key={x.id} className={late.has(x.id) ? "bg-rose-500/5" : ""}>
              <td className={`${td} w-28`}><Select label="단계" value={x.stage} options={STAGES} onChange={(v) => updAct(x.id, { stage: v })} /></td>
              <td className={`${td} w-24`}><Select label="구분" value={x.kind} options={CHANGE_ACT_KINDS} onChange={(v) => updAct(x.id, { kind: v })} /></td>
              <td className={td}><Field label="활동" value={x.title} onChange={(v) => updAct(x.id, { title: v })} />{late.has(x.id) && <span className="text-[11px] text-rose-300">지연</span>}</td>
              <td className={`${td} w-32`}><Field label="대상" value={x.target} onChange={(v) => updAct(x.id, { target: v })} /></td>
              <td className={`${td} w-36`}><Field label="기한" type="date" value={x.due ?? ""} onChange={(v) => updAct(x.id, { due: v || null })} /></td>
              <td className={`${td} w-24`}><Select label="상태" value={x.status} options={CHANGE_ACT_STATUS} onChange={(v) => updAct(x.id, { status: v })} /></td>
              <td className={`${td} w-36`}><Field label="근거" value={x.evidence} onChange={(v) => updAct(x.id, { evidence: v })} /></td>
              <td className={`${td} w-24`}><ActBtn project={project} g={g} set={set} kind="changeMgmt" refId={x.id} basis={`변화관리 활동 ${x.title}`} task={`${x.title} 이행 계획 재수립`} /></td>
            </tr>
          ))}
        </Table>
      </section>
    </>
  );
}

// N5. 교훈·지식화: 단계별 교훈, 방법론, 위험·쟁점을 기록하고 다음 사업의 점검표로 환류한다.
export function Lessons({ project, g, set, template, onTemplate }: Sub & { template: MethodTemplate; onTemplate: (t: MethodTemplate) => void }) {
  const l = lessonsReview(project);
  const [notice, setNotice] = useState("");
  const upd = (id: string, patch: Record<string, unknown>) => set({ lessons: g.lessons.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  return (
    <>
      <Stats>
        {l.byKind.map((x) => <Stat key={x.kind} label={x.kind} value={`${x.n}건`} note={x.kind === "교훈" ? "단계별 교훈 수집" : x.kind === "방법론" ? "적용 절차·방법론 지식화" : "위험·쟁점 사항 지식화"} />)}
        <Stat label="다음 사업 환류" value={`${l.reusable.length}건`} note="방법론 템플릿 점검표로 보낼 항목" />
      </Stats>
      <section className={panel}>
        <Head title="교훈·지식화 대장" note="「환류」로 표시한 교훈은 방법론 템플릿 점검표에 붙여, 다음 사업에서 같은 문제를 미리 점검하게 합니다. 미소 온톨로지와 연결하면 유사 사업 검색으로 확장됩니다.">
          <Legal ids={fin(project) ? "FE-INT-6" : "E-INT-6~8"} />
          <button className={btn} onClick={() => set({ lessons: [...g.lessons, { id: uid("L"), phase: project.phase || "", kind: "교훈", title: "새 교훈", detail: "", reusable: false, evidence: "단계 종료 회고" }] })}>교훈 추가</button>
          <button className="bg-teal-400 text-slate-950 px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap" onClick={() => { const next = lessonsToTemplate(template, g.lessons); const added = next.checklist.length - template.checklist.length; onTemplate(next); setNotice(added ? `점검표에 ${added}개 항목을 추가했습니다. 저장하면 모든 프로젝트에 적용됩니다.` : "새로 추가할 항목이 없습니다(이미 반영됨)."); }}>템플릿으로 환류</button>
        </Head>
        {notice && <p role="status" className="text-xs text-teal-200 mb-3">{notice}</p>}
        <Table min={1000} head={["단계", "구분", "교훈", "내용", "환류", "근거"]}>
          {g.lessons.map((x) => (
            <tr key={x.id}>
              <td className={`${td} w-24`}><Field label="단계" value={x.phase} onChange={(v) => upd(x.id, { phase: v })} /></td>
              <td className={`${td} w-28`}><Select label="구분" value={x.kind} options={LESSON_KINDS} onChange={(v) => upd(x.id, { kind: v })} /></td>
              <td className={`${td} w-56`}><Field label="교훈" value={x.title} onChange={(v) => upd(x.id, { title: v })} /></td>
              <td className={td}><Field label="내용" value={x.detail} onChange={(v) => upd(x.id, { detail: v })} /></td>
              <td className={`${td} w-16 text-center`}><input aria-label="환류" type="checkbox" checked={x.reusable} onChange={(e) => upd(x.id, { reusable: e.target.checked })} /></td>
              <td className={`${td} w-40`}><Field label="근거" value={x.evidence} onChange={(v) => upd(x.id, { evidence: v })} /></td>
            </tr>
          ))}
        </Table>
        {!g.lessons.length && <Empty>교훈 기록이 없습니다.</Empty>}
      </section>
    </>
  );
}

// N7. PMS 연동: Jira·WBS·Confluence·APMS를 대체하지 않고, 내보내기 자료를 읽어 분석·보고 계층에 올린다.
export function Apms({ project, onChange, template }: { project: ClientProject; onChange: (p: ClientProject) => void; template: MethodTemplate }) {
  const [source, setSource] = useState<PmsSource>("Jira");
  const [entity, setEntity] = useState<ApmsEntity>("tickets");
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [map, setMap] = useState<ApmsMapping>({});
  const [exportedOn, setExportedOn] = useState<string>(project.asOf ?? "");
  const [notice, setNotice] = useState("");
  const columns = rows[0] ? Object.keys(rows[0]) : [];
  const entities = PMS_SOURCES[source].entities as readonly ApmsEntity[];
  const pickSource = (s: PmsSource) => { setSource(s); const e = PMS_SOURCES[s].entities[0] as ApmsEntity; setEntity(e); setMap(guessMapping(e, columns)); };
  const load = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw new Error("파일은 2MB 이내여야 합니다.");
      const text = await file.text();
      const parsed = /\.json$/i.test(file.name) ? (JSON.parse(text) as unknown) : parseCsv(text);
      const list = (Array.isArray(parsed) ? parsed : []).filter((r) => r && typeof r === "object").map((r) => Object.fromEntries(Object.entries(r as object).map(([k, v]) => [k, v === null || v === undefined ? "" : String(v)])));
      if (!list.length) throw new Error("행을 찾지 못했습니다. CSV 첫 줄은 열 이름이어야 하고, JSON은 객체 배열이어야 합니다.");
      setRows(list);
      setMap(guessMapping(entity, Object.keys(list[0])));
      setNotice(`${list.length}행을 읽었습니다. 열 연결을 확인한 뒤 가져오세요.`);
    } catch (e) {
      setRows([]);
      setNotice(e instanceof Error ? e.message : "파일을 읽지 못했습니다.");
    }
  };
  const run = () => {
    const r = importApms(project, entity, rows, map, exportedOn || null, source, template);
    onChange(r.project);
    setNotice(`${PMS_SOURCES[source].label} ${APMS_ENTITIES[entity].label}: 추가 ${r.added} · 갱신 ${r.updated} · 건너뜀 ${r.skipped}(ID 없음 또는 PMO Insight에서 직접 입력한 같은 ID). 저장하면 반영됩니다.`);
  };
  const g = project.governance;
  const imported = [
    ...(g?.requirements ?? []), ...(g?.staff ?? []), ...(g?.audits ?? []), ...(g?.wbs ?? []), ...(g?.tickets ?? []), ...(g?.docs ?? []), ...project.issues, ...project.deliverables,
  ].filter((x) => isImported(x.evidence)).length;
  return (
    <>
      <section className={panel}>
        <Head title="PMS 연동 · 분석·보고 계층" note="PMO Insight는 사업에 이미 있는 PMS(Jira·Confluence·MS Project WBS·APMS)를 대체하지 않습니다. PMS가 원장이고, PMO Insight는 내보내기 자료를 읽어 관점별 과부족·관리 기준 판정·조치 지시 추적·정기보고를 얹습니다. PMO가 같은 내용을 다시 입력하지 않게 하는 것이 원칙입니다." />
        <div className="grid md:grid-cols-4 gap-3 text-sm">
          {(Object.keys(PMS_SOURCES) as PmsSource[]).map((k) => {
            const s = g?.sources.find((x) => x.name.startsWith(k));
            return (
              <button key={k} onClick={() => pickSource(k)} className={`text-left bg-slate-900 rounded-xl p-4 border ${source === k ? "border-teal-400" : "border-transparent"}`}>
                <p className="text-white">{PMS_SOURCES[k].label}</p>
                <p className="text-xs text-slate-500 mt-1">{PMS_SOURCES[k].hint}</p>
                <p className="text-xs mt-2 text-slate-400">{s ? `마지막 가져오기 ${s.importedOn ?? "일자 미상"} · ${s.rows}행` : "아직 없음"}</p>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-500 mt-3">PMS 출처 기록 {imported}건 · 같은 ID는 다시 가져오면 갱신되고, PMO Insight에서 직접 입력한 기록은 덮어쓰지 않습니다. API·DB 직접 연결은 사업별 데이터 범위 확인 후 미소 DRS 가상화로 붙입니다.</p>
      </section>
      <section className={panel}>
        <Head title={`${PMS_SOURCES[source].label} 내보내기 가져오기`} note={`담당자 이름에 「${template.clientKeywords.join("·")}」이 있으면 발주사로 구분합니다(방법론 템플릿에서 바꿀 수 있음).`} />
        <div className="grid md:grid-cols-[12rem_10rem_minmax(0,1fr)] gap-3 items-end">
          <label className="text-sm">대상<div className="mt-2"><Select label="대상" value={APMS_ENTITIES[entity].label} options={entities.map((e) => APMS_ENTITIES[e].label)} onChange={(v) => { const e = entities.find((k) => APMS_ENTITIES[k].label === v)!; setEntity(e); setMap(guessMapping(e, columns)); }} /></div></label>
          <label className="text-sm">내보낸 날짜<Field label="내보낸 날짜" type="date" value={exportedOn} onChange={setExportedOn} /></label>
          <label className="text-sm">파일(CSV·JSON)<input aria-label="PMS 내보내기 파일" type="file" accept=".csv,.json,text/csv,application/json" className="block text-sm w-full mt-2" onChange={(e) => void load(e.target.files?.[0])} /></label>
        </div>
        {notice && <p role="status" className="text-xs text-teal-200 mt-3">{notice}</p>}
        {columns.length > 0 && (
          <>
            <div className="grid sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-5">{APMS_ENTITIES[entity].fields.map((f) => (
              <label key={f} className="text-xs text-slate-400">{f}{f === "id" ? " (필수)" : ""}
                <select aria-label={`${f} 열`} className={`${input} mt-1`} value={map[f] ?? ""} onChange={(e) => setMap({ ...map, [f]: e.target.value })}><option value="">연결 안 함</option>{columns.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
            ))}</div>
            <p className="text-xs text-slate-500 mt-3">미리보기(처음 3행)</p>
            <Table min={600} head={columns.slice(0, 8)}>{rows.slice(0, 3).map((r, i) => <tr key={i}>{columns.slice(0, 8).map((c) => <td key={c} className={`${td} text-xs`}>{r[c]}</td>)}</tr>)}</Table>
            <button disabled={!map.id} className="mt-4 bg-teal-400 disabled:opacity-40 text-slate-950 px-4 py-2 rounded-lg text-sm font-semibold" onClick={run}>{APMS_ENTITIES[entity].label} {rows.length}행 가져오기</button>
          </>
        )}
      </section>
      <PmsData project={project} />
    </>
  );
}
