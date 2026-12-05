import { useRef, useState } from "react";
import {
  parsePortfolio,
  portfolioMetrics,
  type PortfolioSnapshot,
} from "./portfolio";
export default function PortfolioConnect({
  canSave,
  onSave,
}: {
  canSave: boolean;
  onSave: (snapshot: PortfolioSnapshot) => Promise<void>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [snapshot, setSnapshot] = useState<PortfolioSnapshot | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const load = async (file?: File) => {
    setError("");
    setSnapshot(null);
    setSaved(false);
    if (!file) return;
    try {
      if (file.size > 800000)
        throw new Error("조사 파일은 800KB 이내로 준비하세요.");
      const data = parsePortfolio(JSON.parse(await file.text()));
      setSnapshot(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "파일을 읽을 수 없습니다.");
    }
  };
  const save = async () => {
    if (!snapshot || !canSave || saving) return;
    setSaving(true);
    setError("");
    try {
      await onSave(snapshot);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };
  const metrics = snapshot ? portfolioMetrics(snapshot) : null;
  return (
    <section className="border border-slate-800 rounded-2xl p-6 md:p-8 bg-[#101720] space-y-5">
      <h2 className="text-2xl text-white font-bold">실제 프로젝트 자료 연결</h2>
      <p className="text-sm text-slate-400 leading-7">
        Mac·GitHub 조사 JSON을 검토한 뒤 로그인한 계정에 저장합니다. 프로젝트
        이름·출처·문서 위치·이슈·점검 결과를 연결하며, 고객 원문이나 운영 DB를
        올리는 기능이 아닙니다.
      </p>
      <p className="text-xs text-slate-500">
        자동 실시간 동기화가 아닌 조사 스냅샷입니다. 재조사한 JSON을 연결하면
        최신 현황으로 갱신됩니다.
      </p>
      <input
        ref={input}
        aria-label="프로젝트 조사 JSON 파일"
        type="file"
        accept="application/json,.json"
        onChange={(e) => void load(e.target.files?.[0])}
        className="block w-full text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-800 file:px-4 file:py-3 file:text-white"
      />
      {!canSave && (
        <p className="text-amber-300 text-sm">
          저장하려면 로그인하고 데모를 종료하세요.
        </p>
      )}
      {snapshot && metrics && (
        <div className="border border-teal-900 bg-teal-950/20 p-5 rounded-xl">
          <h3 className="text-teal-200 font-semibold">연결 전 미리보기</h3>
          <p className="mt-3 text-sm">
            프로젝트 {metrics.projects}개 · 지원 자산 {metrics.assets}개 ·
            저장소 {metrics.repos}개 · 원본 자료 {metrics.documents}개
          </p>
          <p className="text-xs text-slate-400 mt-3">{snapshot.scope}</p>
          <p className="text-xs text-slate-500 mt-3">
            계정 소유자만 읽을 수 있는 분석 기록으로 저장됩니다. 공개
            코드·데모에 포함하지 않습니다.
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-red-300 text-sm">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-teal-300 text-sm">
          프로젝트 자료를 저장했습니다. 운영 현황에서 실제 분석 결과를
          확인하세요.
        </p>
      )}
      <button
        disabled={!snapshot || !canSave || saving}
        onClick={() => void save()}
        className="rounded-lg bg-teal-400 text-slate-950 font-semibold px-5 py-3 disabled:opacity-40"
      >
        {saving ? "저장 중…" : "내 계정에 연결하고 분석 반영"}
      </button>
    </section>
  );
}
