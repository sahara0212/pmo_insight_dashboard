import { useState } from "react";
import type { PortfolioProject, PortfolioSnapshot } from "./portfolio";

const panel = "rounded-2xl border border-slate-800 bg-[#101720] p-5 md:p-6";
const active = (p: PortfolioProject) => !["지원 자산", "보류"].includes(p.stage);
const responds = (p: PortfolioProject) => !!p.service?.status && p.service.status >= 200 && p.service.status < 400;
const urgent = (p: PortfolioProject) => p.actions.some(a => a.priority === "P1");
export default function PortfolioVisuals({ snapshot, onSelect }: { snapshot: PortfolioSnapshot; onSelect: (p: PortfolioProject) => void }) {
  const [focus, setFocus] = useState<string | null>(null);
  const projects = snapshot.projects.filter(p => p.stage !== "지원 자산");
  const groups = ["GitHub 관리", "로컬 개발", "보류"].map((name, i) => ({ name, color: ["#2dd4bf", "#818cf8", "#94a3b8"][i], items: projects.filter(p => p.stage === name) }));
  const signals = [
    {name: "HTTP 응답 확인", color: "#2dd4bf", items: projects.filter(responds)},
    {name: "접속 응답 점검 필요", color: "#fbbf24", items: projects.filter(p => p.service && !responds(p))},
    {name: "접속 주소 미등록", color: "#64748b", items: projects.filter(p => !p.service)},
  ];
  const decisions = [
    {name: "우선 복구·조치 검토", note: "P1 있음 · HTTP 응답 미확인", items: projects.filter(p => active(p) && urgent(p) && !responds(p))},
    {name: "접속 후 핵심 기능 검증", note: "P1 있음 · HTTP 응답 확인", items: projects.filter(p => active(p) && urgent(p) && responds(p))},
    {name: "시연 시나리오 점검", note: "P1 없음 · HTTP 응답 확인", items: projects.filter(p => active(p) && !urgent(p) && responds(p))},
    {name: "실행 준비·자료 보완", note: "P1 없음 · HTTP 응답 미확인", items: projects.filter(p => active(p) && !urgent(p) && !responds(p))},
  ];
  const selected = [...groups, ...signals, ...decisions].find(g => g.name === focus);
  return <section aria-label="제품·사업 의사결정 시각화" className="space-y-4">
    <div><h3 className="text-xl font-semibold text-white">제품·사업 의사결정 지도</h3><p className="text-xs text-slate-400 mt-2">막대나 판단 영역을 누르면 해당 프로젝트를 확인할 수 있습니다. 조사 스냅샷 기준이며 사업성 점수·완료율은 추정하지 않습니다.</p></div>
    <div className="grid xl:grid-cols-2 gap-4">
      <section className={panel}><h4 className="font-semibold text-white">개발·관리 분포</h4><p className="text-xs text-slate-400 mt-2">관리 프로젝트 {projects.length}개 · 지원 자산 제외</p>
        <div className="mt-5 space-y-4">{groups.map(g => <button key={g.name} onClick={() => setFocus(g.name)} aria-pressed={focus === g.name} className="block w-full text-left rounded-lg p-2 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-300">
          <span className="flex justify-between text-sm"><span>{g.name}</span><span>{g.items.length}개 · {projects.length ? Math.round(g.items.length / projects.length * 100) : 0}%</span></span>
          <span className="block h-3 bg-slate-800 rounded-full mt-2 overflow-hidden"><span className="block h-full rounded-full" style={{width: `${projects.length ? g.items.length/projects.length*100 : 0}%`, background: g.color}} /></span>
        </button>)}</div><p className="text-xs text-slate-500 mt-3">저장 위치·관리 구분입니다. 사업화 단계나 검증 완료를 뜻하지 않습니다.</p>
      </section>
      <section className={panel}><h4 className="font-semibold text-white">접속 준비 현황</h4><p className="text-xs text-slate-400 mt-2">HTTP 2xx·3xx 응답을 연결 신호로 표시</p>
        <div className="flex h-8 rounded-lg overflow-hidden mt-6 bg-slate-800" aria-hidden="true">{signals.map(g => <span key={g.name} style={{width: `${projects.length ? g.items.length/projects.length*100 : 0}%`,background: g.color}} />)}</div>
        <div className="mt-4 space-y-2">{signals.map(g => <button key={g.name} onClick={() => setFocus(g.name)} aria-pressed={focus===g.name} className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-slate-800 text-sm text-left"><span className="w-3 h-3 rounded-full shrink-0" style={{background:g.color}} /><span className="flex-1">{g.name}</span><strong>{g.items.length}개</strong></button>)}</div><p className="text-xs text-slate-500 mt-3">로그인·데이터 처리·핵심 기능과 시연 가능 여부는 별도 검증이 필요합니다.</p>
      </section>
    </div>
    <section className={panel}><div className="flex flex-wrap justify-between gap-2"><h4 className="font-semibold text-white">다음 행동을 고르는 판단표</h4><span className="text-xs text-slate-400">활성 관리 {projects.filter(active).length}개 · 보류 제외</span></div>
      <div className="grid sm:grid-cols-2 gap-3 mt-4">{decisions.map((g,i) => <button key={g.name} onClick={() => setFocus(g.name)} aria-pressed={focus===g.name} className={`text-left rounded-xl border p-4 hover:bg-slate-800 ${i<2 ? "border-amber-800/70 bg-amber-950/10" : "border-teal-900 bg-teal-950/10"}`}><span className="flex justify-between gap-3"><strong className="text-sm text-white">{g.name}</strong><strong className={i<2 ? "text-amber-300" : "text-teal-300"}>{g.items.length}개</strong></span><span className="block text-xs text-slate-400 mt-2">{g.note}</span></button>)}</div>
      <p className="text-xs text-slate-500 mt-3">P1은 프로젝트 수 기준으로 중복 없이 집계합니다. P1이 없다는 것만으로 위험이 없거나 사업화 준비가 끝났다고 판단하지 않습니다.</p>
    </section>
    {selected && <section className={panel} aria-live="polite"><div className="flex justify-between gap-3"><h4 className="font-semibold text-white">{selected.name} · {selected.items.length}개</h4><button onClick={() => setFocus(null)} className="text-xs text-slate-400">선택 닫기</button></div><div className="grid md:grid-cols-2 xl:grid-cols-3 gap-2 mt-4 max-h-64 overflow-y-auto">{selected.items.map(p => <button key={p.id} onClick={() => onSelect(p)} className="text-left rounded-lg p-3 bg-slate-900 hover:bg-slate-800"><span className="text-sm text-teal-200">{p.name} ↗</span><span className="block text-xs text-slate-400 mt-2 line-clamp-2">{[...p.actions].sort((a,b)=>a.priority.localeCompare(b.priority))[0]?.title || "등록한 대응 안건 없음 · 상세 근거 확인"}</span></button>)}</div>{!selected.items.length && <p className="text-sm text-slate-400 mt-3">해당 프로젝트가 없습니다.</p>}</section>}
  </section>;
}
