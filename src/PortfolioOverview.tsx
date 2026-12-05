import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  FileText,
  X,
  Search,
  Copy,
  CircleAlert,
} from "lucide-react";
import {
  portfolioMetrics,
  safeWebUrl,
  type PortfolioProject,
  type PortfolioSnapshot,
} from "./portfolio";
const panel = "rounded-2xl border border-slate-800 bg-[#101720] p-5 md:p-6";
const link =
  "text-teal-300 hover:text-teal-100 inline-flex items-center gap-1 text-sm";
const date = (value: string) =>
  new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
export default function PortfolioOverview({
  snapshot,
  onConnect,
}: {
  snapshot: PortfolioSnapshot;
  onConnect: () => void;
}) {
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("전체");
  const [selected, setSelected] = useState<PortfolioProject | null>(null);
  const [copied, setCopied] = useState("");
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!selected) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !dialog) return;
      const items = [
        ...dialog.querySelectorAll<HTMLElement>(
          'button, a[href], input, select, [tabindex="0"]',
        ),
      ].filter((el) => !el.hasAttribute("disabled"));
      const first = items[0],
        last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    dialog?.addEventListener("keydown", trap);
    return () => {
      dialog?.removeEventListener("keydown", trap);
      previous?.focus();
    };
  }, [selected]);
  const metrics = portfolioMetrics(snapshot);
  const filtered = useMemo(
    () =>
      snapshot.projects.filter(
        (p) =>
          (stage === "전체" || p.stage === stage) &&
          `${p.name} ${p.category} ${p.sources.map((s) => s.location).join(" ")}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [snapshot, stage, search],
  );
  const priorities = snapshot.projects
    .filter((p) => !["보류", "지원 자산"].includes(p.stage))
    .flatMap((p) => p.actions.map((action) => ({ project: p, action })))
    .sort((a, b) => a.action.priority.localeCompare(b.action.priority))
    .slice(0, 5);
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
    } catch {
      setCopied("복사할 수 없습니다. 표시된 경로를 선택해 복사하세요.");
    }
  };
  return (
    <div className="space-y-6">
      <section className="flex flex-wrap justify-between items-end gap-4">
        <div>
          <p className="text-xs tracking-widest text-teal-300 mb-3">
            ACTUAL PROJECT PORTFOLIO
          </p>
          <h2 className="text-3xl font-bold text-white">
            실제 프로젝트 운영 현황
          </h2>
          <p className="text-sm text-slate-400 mt-3">
            로컬 작업본과 GitHub를 프로젝트별로 묶어 다음 대응을 정리했습니다.
          </p>
        </div>
        <button className={link} onClick={onConnect}>
          자료 연결·갱신 <ArrowUpRight size={16} />
        </button>
      </section>
      <div className="rounded-xl border border-teal-900 bg-teal-950/20 p-4 text-sm text-slate-300">
        <strong className="text-teal-200">실제 자료 기반 · 계정 전용</strong>
        <p className="mt-2 text-xs leading-6 text-slate-400">
          조사 기준 {date(snapshot.checkedAt)} · {snapshot.scope}
          <br />
          스냅샷 분석입니다. HTTP 응답·배포 성공과 실제 업무 기능 검증을
          구분하며, 근거가 없는 진척률·담당·마감일은 만들지 않습니다.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "관리 프로젝트",
            value: `${metrics.projects}개`,
            note: `지원 자산 ${metrics.assets}개 별도`,
          },
          {
            label: "연결한 실제 자료",
            value: `${metrics.documents}개`,
            note: `GitHub ${metrics.repos}개 · 로컬 위치 ${metrics.local}곳`,
          },
          {
            label: "서비스 HTTP 응답",
            value: `${metrics.responding}개`,
            note: "조사 당시 2xx·3xx · 기능 정상 보장 아님",
          },
          {
            label: "우선 대응 안건",
            value: `${metrics.p1}건`,
            note: "P1 기준 · 보류 및 지원 자산 제외",
          },
        ].map((m) => (
          <section key={m.label} className={panel}>
            <h3 className="text-sm text-slate-400">{m.label}</h3>
            <p className="text-3xl font-bold text-white mt-4">{m.value}</p>
            <p className="text-xs text-slate-400 mt-3">{m.note}</p>
          </section>
        ))}
      </div>
      <div className="grid lg:grid-cols-[1.5fr_1fr] gap-6">
        <section className={panel}>
          <h3 className="text-lg font-semibold text-white flex gap-2 items-center">
            <CircleAlert size={20} className="text-amber-300" /> 먼저 검토할
            안건
          </h3>
          <div className="divide-y divide-slate-800 mt-3">
            {priorities.map(({ project, action }, i) => (
              <button
                key={`${project.id}-${i}`}
                className="w-full text-left py-4 hover:bg-slate-800/30 rounded px-2"
                onClick={() => setSelected(project)}
              >
                <div className="flex gap-3">
                  <span className="text-xs text-amber-300 shrink-0">
                    {action.priority}
                  </span>
                  <div>
                    <p className="text-sm text-white line-clamp-2">
                      {action.title}
                    </p>
                    <p className="text-xs text-slate-400 mt-2">
                      {project.name} · 근거와 대응 확인 →
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
        <section className={panel}>
          <h3 className="text-lg font-semibold text-white">운영 판단</h3>
          <ul className="text-sm leading-7 text-slate-300 space-y-3 mt-5">
            <li>
              GitHub 이슈와 로컬 README·로드맵·인계 문서를 기준으로 대응 안건을
              연결했습니다.
            </li>
            <li>
              최근 커밋은 작업 이력입니다. 프로젝트 완료율이나 업무 정상 여부로
              환산하지 않습니다.
            </li>
            <li>
              완도는 기존 요청대로 보류합니다. 문서의 오래된 상태는 작성 시점의
              기록으로 구분합니다.
            </li>
          </ul>
          <p className="mt-5 text-xs text-slate-500">
            고객 원문·운영 DB·비밀키는 포함하지 않습니다. 자료를 갱신하면 새
            스냅샷으로 저장됩니다.
          </p>
        </section>
      </div>
      <section className={panel}>
        <div className="flex flex-wrap gap-4 justify-between items-center">
          <h3 className="text-lg font-semibold text-white">
            프로젝트 목록{" "}
            <span className="text-sm text-slate-500">
              {filtered.length}개 표시
            </span>
          </h3>
          <div className="flex flex-wrap gap-3">
            <label className="flex items-center gap-2 border border-slate-700 rounded-lg px-3 py-2">
              <Search size={16} />
              <input
                aria-label="프로젝트 검색"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="프로젝트·경로 검색"
                className="bg-transparent text-sm outline-none w-44"
              />
            </label>
            <select
              aria-label="프로젝트 분류"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg p-2 text-sm"
            >
              {["전체", "GitHub 관리", "로컬 개발", "보류", "지원 자산"].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
          </div>
        </div>
        <div className="overflow-x-auto mt-5">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-400 border-b border-slate-700">
              <tr>
                {[
                  "프로젝트",
                  "관리 구분",
                  "자료 출처",
                  "다음 대응",
                  "확인",
                ].map((h) => (
                  <th key={h} className="p-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/20">
                  <td className="p-3 min-w-48">
                    <button
                      onClick={() => setSelected(p)}
                      className="text-white font-semibold text-left hover:text-teal-300"
                    >
                      {p.name}
                    </button>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                      {p.category}
                    </p>
                  </td>
                  <td className="p-3 whitespace-nowrap text-xs">{p.stage}</td>
                  <td className="p-3 text-xs whitespace-nowrap">
                    {p.sources.filter((s) => s.kind === "github").length
                      ? "GitHub"
                      : ""}
                    {p.sources.some((s) => s.kind === "local")
                      ? ` · 로컬 ${p.sources.filter((s) => s.kind === "local").length}`
                      : ""}
                  </td>
                  <td className="p-3 max-w-64">
                    <p className="line-clamp-2 text-xs text-slate-400">
                      {p.actions[0]?.title || "추가 대응 안건 없음"}
                    </p>
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => setSelected(p)}
                      className={link}
                      aria-label={`${p.name} 상세`}
                    >
                      상세
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <p className="text-center py-8 text-slate-400">
              검색 결과가 없습니다.
            </p>
          )}
        </div>
      </section>
      {selected && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 p-3 md:p-8 flex justify-center items-center"
          onClick={() => setSelected(null)}
        >
          <section
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-detail-title"
            onKeyDown={(e) => {
              if (e.key === "Escape") setSelected(null);
            }}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#101720] border border-slate-700 rounded-2xl w-full max-w-3xl max-h-full overflow-y-auto p-6"
          >
            <div className="flex justify-between items-start gap-4">
              <div>
                <p className="text-xs text-teal-300 mb-2">{selected.stage}</p>
                <h2
                  id="project-detail-title"
                  className="text-2xl text-white font-bold"
                >
                  {selected.name}
                </h2>
              </div>
              <button
                autoFocus
                aria-label="상세 닫기"
                onClick={() => setSelected(null)}
                className="p-2 rounded-lg bg-slate-800"
              >
                <X size={20} />
              </button>
            </div>
            <p className="text-sm text-slate-300 mt-4 leading-7">
              {selected.summary}
            </p>
            {selected.service && (
              <div className="mt-5 p-4 bg-slate-900 rounded-xl">
                <a
                  href={selected.service.url}
                  target="_blank"
                  rel="noreferrer"
                  className={link}
                >
                  서비스 화면 열기 <ArrowUpRight size={16} />
                </a>
                <p className="text-xs text-slate-400 mt-2">
                  HTTP {selected.service.status ?? "응답 미확인"} ·{" "}
                  {date(selected.service.checkedAt)}
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  {selected.service.note}
                </p>
              </div>
            )}
            <h3 className="text-white font-semibold mt-7 mb-3">
              대응 안건과 근거
            </h3>
            <div className="space-y-3">
              {selected.actions.map((a, i) => (
                <article key={i} className="p-4 bg-slate-900 rounded-xl">
                  <p className="text-sm text-white">
                    <span className="text-amber-300 mr-2">{a.priority}</span>
                    {a.title}
                  </p>
                  <p className="text-xs text-slate-400 mt-3 leading-6">
                    {a.basis}
                  </p>
                  {a.url && (
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      className={`${link} mt-3`}
                    >
                      근거 이슈 열기 <ArrowUpRight size={14} />
                    </a>
                  )}
                  <p className="text-xs text-slate-500 mt-2">
                    담당·기한 미지정 · 완료 여부는 별도 확인 필요
                  </p>
                </article>
              ))}
            </div>
            <h3 className="text-white font-semibold mt-7 mb-3">
              연결한 원본 위치
            </h3>
            <div className="space-y-4">
              {selected.sources.map((s, i) => (
                <article
                  className="p-4 border border-slate-800 rounded-xl"
                  key={i}
                >
                  <p className="text-xs text-teal-300 mb-2">
                    {s.kind === "github" ? "GitHub 저장소" : "Mac 로컬 작업본"}{" "}
                    · {s.verified ? "위치 확인" : "위치 미확인"}
                  </p>
                  {s.kind === "github" && safeWebUrl(s.location) ? (
                    <a
                      href={s.location}
                      target="_blank"
                      rel="noreferrer"
                      className={link}
                    >
                      {s.location} <ArrowUpRight size={14} />
                    </a>
                  ) : (
                    <div className="flex gap-2 items-start">
                      <code className="text-xs break-all text-slate-400">
                        {s.location}
                      </code>
                      <button
                        className="shrink-0"
                        onClick={() => copy(s.location)}
                        aria-label="로컬 경로 복사"
                      >
                        <Copy size={15} />
                      </button>
                    </div>
                  )}
                  {s.branch && (
                    <p className="text-xs text-slate-500 mt-2">
                      브랜치 {s.branch} · {s.commit || "커밋 미확인"}
                    </p>
                  )}
                  <ul className="space-y-2 mt-3">
                    {s.documents.map((d, j) => (
                      <li key={j} className="text-xs flex gap-2 items-center">
                        <FileText
                          size={13}
                          className="shrink-0 text-slate-500"
                        />
                        {s.kind === "github" && safeWebUrl(d.location) ? (
                          <a
                            className="text-teal-300"
                            href={d.location}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {d.label}
                          </a>
                        ) : (
                          <button
                            className="text-left text-slate-300 hover:text-teal-300"
                            title={d.location}
                            onClick={() => copy(d.location)}
                          >
                            {d.label} · 경로 복사
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
            <p role="status" className="text-xs text-teal-300 mt-3">
              {copied
                ? copied.startsWith("/")
                  ? "경로를 복사했습니다. Mac에서 원본을 열 수 있습니다."
                  : copied
                : ""}
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
