import { useEffect, useState } from "react";
import type { PMOTab } from "./types";
import {
  clientMetrics,
  clientReport,
  parseClients,
  type ClientProject,
  type ClientMaterial,
  type ClientSnapshot,
} from "./clientPMO";
import GovernancePanel, { GovernanceSummary, type GovMode } from "./GovernancePanel";
import { defaultTemplate, type MethodTemplate } from "./governance";
import { sampleFinanceProject, sampleGovernanceProject } from "./sampleProject";
import { DOMAINS, standardFor, type Domain } from "./byeolpyo5";
import { canEdit, ROLES, type Role } from "./access";
import { recordTrend } from "./trend";
import { HomeVisual } from "./TabVisuals";
import { ExecSummary, Members, TrendPanel } from "./ExecPanels";
const PANEL_MODES: string[] = ["exec", "trend", "members"];
const GOV_MODES: string[] = ["views", "legal", "actions", "trace", "risks", "audit", "fp", "staffing", "security", "stakeholders", "lessons", "report", "ask", "template", "apms"];
const panel = "rounded-2xl border border-slate-800 bg-[#101720] p-5 md:p-6";
const input =
  "bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm w-full";
const badge = {
  client: "실제 고객 프로젝트",
  sample: "시연 샘플",
  reference: "현장 참고자료",
};
export default function ClientWorkspace({
  snapshot,
  mode,
  canSave,
  onSave,
  role,
  onNavigate,
}: {
  snapshot: ClientSnapshot | null;
  mode: PMOTab;
  canSave: boolean;
  onSave: (s: ClientSnapshot) => Promise<void>;
  role: Role;
  onNavigate: (tab: PMOTab) => void;
}) {
  // 저장된 사업이 없으면(처음 방문·로그인 전) 공공·금융 시연 샘플을 바로 띄운다. 저장하지 않으면 계정에 남지 않는다.
  const [draft, setDraft] = useState<ClientSnapshot>(() =>
    snapshot?.projects.length
      ? snapshot
      : {
          kind: "client-pmo-v1",
          checkedAt: new Date().toISOString(),
          projects: [sampleGovernanceProject(), sampleFinanceProject()],
          ...(snapshot?.template ? { template: snapshot.template } : {}),
        },
  );
  const [selected, setSelected] = useState(draft.projects[0]?.id ?? "");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(
    snapshot?.projects.length
      ? ""
      : "시연 샘플(공공·금융) 2개를 띄워 두었습니다. 둘러보기용이며 실제 실적에 합산하지 않고, 「현황 저장」을 누르지 않으면 계정에 남지 않습니다.",
  );
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [client, setClient] = useState("");
  const [domain, setDomain] = useState<Domain>("public");
  // 상단 영역 토글: 전체·공공·금융. 프로젝트 목록과 합계를 영역별로 나눠 본다.
  const [domainFilter, setDomainFilter] = useState<Domain | "all">("all");
  const [preview, setPreview] = useState<ClientMaterial | null>(null);
  const [materialPage, setMaterialPage] = useState(0);
  const [copied, setCopied] = useState("");
  useEffect(() => {
    if (snapshot && snapshot.projects.length && !dirty) {
      setDraft(snapshot);
      setNotice("");
      setSelected((previous) =>
        snapshot.projects.some((p) => p.id === previous)
          ? previous
          : snapshot.projects[0]?.id || "",
      );
    }
  }, [snapshot?.checkedAt]);
  const visible = draft.projects.filter((p) => domainFilter === "all" || (p.domain ?? "public") === domainFilter);
  const project = visible.find((p) => p.id === selected) ?? visible[0];
  const template: MethodTemplate = draft.template ?? defaultTemplate();
  const isGov = GOV_MODES.includes(mode);
  const isPanel = PANEL_MODES.includes(mode);
  const editable = canEdit(role);
  // 읽기 전용 역할은 입력·버튼을 모두 막는다(질의 화면은 조회라서 허용)
  const readOnly = !editable && mode !== "ask";
  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = (id: string) => {
    setDraft((s) => ({ ...s, projects: s.projects.filter((p) => p.id !== id) }));
    setSelected("");
    setDirty(true);
    setConfirmDelete(false);
    setNotice("사업을 목록에서 뺐습니다. 「현황 저장」을 눌러야 반영됩니다.");
  };
  const setTemplate = (t: MethodTemplate) => {
    setDraft((s) => ({ ...s, template: t }));
    setDirty(true);
    setNotice("");
  };
  const addSample = (d: Domain) => {
    const p = d === "finance" ? sampleFinanceProject() : sampleGovernanceProject();
    setDomainFilter((f) => (f === "all" || f === d ? f : d));
    setDraft((s) => ({ ...s, projects: [...s.projects, p] }));
    setSelected(p.id);
    setDirty(true);
    setNotice("시연 샘플 사업을 추가했습니다. 실제 고객 실적과 합산하지 않습니다.");
  };
  const metrics = project ? clientMetrics(project) : null;
  const change = (next: ClientProject) => {
    setDraft((s) => ({
      ...s,
      projects: s.projects.map((p) => (p.id === next.id ? next : p)),
    }));
    setDirty(true);
    setNotice("");
  };
  const save = async (next = draft) => {
    if (!canSave || busy) return;
    setBusy(true);
    setNotice("");
    try {
      // 저장할 때마다 사업별로 그 주의 지표를 추이에 남긴다
      const value = parseClients({
        ...next,
        projects: next.projects.map((p) => recordTrend(p, next.template ?? defaultTemplate())),
        checkedAt: new Date().toISOString(),
      });
      await onSave(value);
      setDraft(value);
      setDirty(false);
      setNotice("계정 전용으로 저장했습니다.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "저장하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  };
  const load = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 800000) throw new Error("파일은 800KB 이내여야 합니다.");
      const value = parseClients(JSON.parse(await file.text()));
      setDraft(value);
      setSelected(value.projects[0]?.id ?? "");
      setDirty(true);
      setNotice(
        "고객 자료를 불러왔습니다. 검토 후 현황 저장을 눌러 계정에 반영하세요.",
      );
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "가져오지 못했습니다.");
    }
  };
  const create = () => {
    if (!name.trim() || !client.trim()) return;
    const p: ClientProject = {
      id: crypto.randomUUID(),
      name: name.trim(),
      client: client.trim(),
      classification: "client",
      domain,
      phase: "준비",
      asOf: null,
      summary:
        "신규 고객 프로젝트입니다. 계획 기준일과 관리 항목을 등록하세요.",
      materials: [],
      milestones: [],
      issues: [],
      tests: [],
      goLiveCriteria: [
        "기능 완성도",
        "품질 정합성",
        "이행 준비도",
        "성능 달성도",
        "운영 안정성",
      ].map((name) => ({
        name,
        status: "미평가" as const,
        evidence: "운영자가 근거를 확인한 뒤 평가하세요.",
      })),
      deliverables: [],
    };
    setDraft((s) => ({ ...s, projects: [...s.projects, p] }));
    setSelected(p.id);
    setDirty(true);
    setCreating(false);
    setName("");
    setClient("");
  };
  const copy = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      setCopied("원본 경로를 복사했습니다. Mac에서 열 수 있습니다.");
    } catch {
      setCopied("표시된 원본 경로를 선택해 복사하세요.");
    }
  };
  const download = () => {
    if (!project) return;
    const url = URL.createObjectURL(
      new Blob([clientReport(project)], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "client-pmo-report.txt";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const addIssue = () => {
    if (!project) return;
    change({
      ...project,
      issues: [
        ...project.issues,
        {
          id: crypto.randomUUID(),
          title: "새 이슈",
          priority: "P2",
          owner: "",
          due: null,
          status: "대기",
          evidence: "운영자 직접 등록",
        },
      ],
    });
  };
  return (
    <div className="space-y-6">
      <section className="flex flex-wrap justify-between items-end gap-4">
        <div>
          <p className="text-xs text-teal-300 tracking-widest mb-3">
            CLIENT PMO
          </p>
          <h2 className="text-3xl text-white font-bold">
            고객 PMO 사업 관리
          </h2>
          <p className="mt-3 text-sm text-slate-400">
            공공·금융 PMO 사업의 일정·품질·이슈·요구사항·지시 이행·감리 대응을 사업별로 관리합니다.
          </p>
        </div>
        {!editable && <p className="text-sm text-amber-200">{ROLES[role].label} 역할로 보는 중 · 읽기 전용</p>}
        {editable && <div className="flex flex-wrap gap-3">
          <button
            onClick={() => addSample("public")}
            className="border border-slate-700 px-4 py-2 rounded-lg text-sm"
          >
            공공 시연 샘플
          </button>
          <button
            onClick={() => addSample("finance")}
            className="border border-slate-700 px-4 py-2 rounded-lg text-sm"
          >
            금융 시연 샘플
          </button>
          <button
            onClick={() => setCreating(!creating)}
            className="border border-slate-700 px-4 py-2 rounded-lg text-sm"
          >
            새 고객 프로젝트
          </button>
          <button
            disabled={!dirty || !canSave || busy}
            onClick={() => void save()}
            className="bg-teal-400 text-slate-950 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-40"
          >
            {busy ? "저장 중…" : "현황 저장"}
          </button>
        </div>}
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="관리 영역" className="inline-flex rounded-lg border border-slate-700 p-0.5">
          {(["all", "public", "finance"] as const).map((d) => (
            <button
              key={d}
              aria-pressed={domainFilter === d}
              onClick={() => setDomainFilter(d)}
              className={`px-3 py-1.5 text-sm rounded-md ${domainFilter === d ? "bg-teal-400 text-slate-950 font-semibold" : "text-slate-300 hover:bg-slate-800"}`}
            >
              {d === "all" ? "전체" : `${DOMAINS[d]} PMO`}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          공공은 별표 5·기능점수(FP), 금융은 투입공수(M/M)·금융 감독 기준으로 관리합니다.
        </p>
      </div>
      <p className="text-xs text-slate-400">
        {domainFilter !== "all" && `${DOMAINS[domainFilter]} 영역 ${visible.length}개 중 `}
        실제 고객{" "}
        {visible.filter((p) => p.classification === "client").length}개 ·
        시연 샘플{" "}
        {visible.filter((p) => p.classification === "sample").length}개 ·
        참고자료{" "}
        {visible.filter((p) => p.classification === "reference").length}
        개 {dirty ? "· 저장하지 않은 변경 있음" : ""}
      </p>
      {creating && (
        <form
          className={`${panel} grid md:grid-cols-4 gap-3`}
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <label className="text-sm">
            프로젝트명
            <input
              required
              className={`${input} mt-2`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={150}
            />
          </label>
          <label className="text-sm">
            고객사·관리 범위
            <input
              required
              className={`${input} mt-2`}
              value={client}
              onChange={(e) => setClient(e.target.value)}
              maxLength={150}
            />
          </label>
          <label className="text-sm">
            관리 영역
            <select
              className={`${input} mt-2`}
              value={domain}
              onChange={(e) => setDomain(e.target.value as Domain)}
            >
              <option value="public">공공 (별표 5 · FP)</option>
              <option value="finance">금융 (M/M · 금융 감독 기준)</option>
            </select>
          </label>
          <button
            className="self-end bg-slate-700 px-4 py-2 rounded-lg"
            type="submit"
          >
            프로젝트 추가
          </button>
        </form>
      )}
      {notice && (
        <p role="status" className="text-sm text-teal-200">
          {notice}
        </p>
      )}
      {editable && (mode === "connect" || (!project && !isGov && !isPanel)) && (
        <section className={panel}>
          <h3 className="font-semibold text-white text-lg">
            고객 PMO 자료 연결
          </h3>
          <p className="text-sm text-slate-400 leading-7 my-4">
            고객 PMO 조사 JSON을 검토해 저장하거나 새 고객 프로젝트를
            등록하세요. 처음이라면 「시연 샘플 추가」로 기능을 먼저 둘러볼 수 있습니다.
          </p>
          <input
            aria-label="고객 PMO 조사 JSON 파일"
            type="file"
            accept=".json,application/json"
            onChange={(e) => void load(e.target.files?.[0])}
            className="block text-sm w-full"
          />
          <p className="mt-4 text-xs text-slate-500">
            실제·시연·참고자료 구분을 보존합니다. 민감한 원본은 공개 저장소에
            포함하지 않습니다.
          </p>
        </section>
      )}
      {visible.length > 0 && project && mode !== "exec" && (
        <div className="flex flex-wrap items-end gap-4">
          <label className="block text-sm text-slate-400 flex-1 min-w-[18rem] max-w-xl">
            관리 프로젝트 선택
            <select
              aria-label="고객 프로젝트 선택"
              className={`${input} mt-2`}
              value={project.id}
              onChange={(e) => {
                setSelected(e.target.value);
                setMaterialPage(0);
              }}
            >
              {visible.map((p) => (
                <option key={p.id} value={p.id}>
                  [{DOMAINS[p.domain ?? "public"]}] {p.name} · {badge[p.classification]}
                </option>
              ))}
            </select>
          </label>
          <label className={`block text-sm text-slate-400 w-48 ${editable ? "" : "hidden"}`}>
            이 사업의 관리 영역
            <select
              aria-label="이 사업의 관리 영역"
              className={`${input} mt-2`}
              value={project.domain ?? "public"}
              onChange={(e) => change({ ...project, domain: e.target.value as Domain })}
            >
              <option value="public">공공 (별표 5 · FP)</option>
              <option value="finance">금융 (M/M)</option>
            </select>
          </label>
          <p className="text-xs text-slate-500 pb-2">관리 기준: {standardFor(project.domain)}</p>
        </div>
      )}
      {draft.projects.length > 0 && !visible.length && (
        <section className={panel}>
          <p className="text-sm text-slate-400">
            {domainFilter !== "all" && DOMAINS[domainFilter]} 영역 사업이 없습니다. 위의 영역 토글을 「전체」로 바꾸거나 시연 샘플을 추가하세요.
          </p>
        </section>
      )}
      {preview && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => setPreview(null)}
          className="max-w-[95vw] max-h-[95vh] bg-slate-950 text-white rounded-xl p-4 border border-slate-700 backdrop:bg-black/80"
        >
          <div className="flex justify-between items-center gap-5 mb-3">
            <p className="text-sm">{preview.name} · 계정 전용 미리보기</p>
            <button
              autoFocus
              aria-label="사진 확대 닫기"
              onClick={() => setPreview(null)}
              className="px-3 py-2 bg-slate-800 rounded-lg"
            >
              닫기
            </button>
          </div>
          <img
            src={preview.preview}
            alt={preview.name}
            className="max-h-[80vh] object-contain"
          />
          <p className="text-xs text-slate-400 mt-3">{preview.sourceNote}</p>
        </dialog>
      )}
      <fieldset disabled={readOnly} className="space-y-6 min-w-0">
      {mode === "exec" && (
        <ExecSummary
          projects={visible}
          template={template}
          onOpen={(id, tab) => {
            setSelected(id);
            onNavigate(tab);
          }}
        />
      )}
      {(mode === "trend" || mode === "members") && !project && (
        <section className={panel}>
          <p className="text-sm text-slate-400">관리할 프로젝트가 없습니다.</p>
        </section>
      )}
      {mode === "trend" && project && <TrendPanel project={project} template={template} />}
      {mode === "members" && project && <Members project={project} onChange={change} />}
      {isGov && !project && (
        <section className={panel}>
          <p className="text-sm text-slate-400">
            관리할 프로젝트가 없습니다. 「새 고객 프로젝트」 또는 「시연 샘플 추가」로 시작하세요.
          </p>
        </section>
      )}
      {isGov && project && (
        <GovernancePanel
          project={project}
          template={template}
          mode={mode as GovMode}
          onChange={change}
          onTemplate={setTemplate}
        />
      )}
      {project && metrics && !isGov && !isPanel && (
        <>
          <details className={panel}>
            <summary className="cursor-pointer text-sm text-white font-semibold">
              프로젝트 기본 정보 편집
            </summary>
            <div className="grid md:grid-cols-3 gap-4 mt-4">
              <label className="text-xs text-slate-400">
                프로젝트명
                <input
                  className={`${input} mt-2`}
                  value={project.name}
                  onChange={(e) => change({ ...project, name: e.target.value })}
                />
              </label>
              <label className="text-xs text-slate-400">
                고객사·범위
                <input
                  className={`${input} mt-2`}
                  value={project.client}
                  onChange={(e) =>
                    change({ ...project, client: e.target.value })
                  }
                />
              </label>
              <label className="text-xs text-slate-400">
                자료 기준일
                <input
                  className={`${input} mt-2`}
                  type="date"
                  value={project.asOf || ""}
                  onChange={(e) =>
                    change({ ...project, asOf: e.target.value || null })
                  }
                />
              </label>
              <label className="text-xs text-slate-400">
                현재 관리 단계
                <input
                  className={`${input} mt-2`}
                  value={project.phase}
                  onChange={(e) =>
                    change({ ...project, phase: e.target.value })
                  }
                />
              </label>
              <label className="md:col-span-2 text-xs text-slate-400">
                현황 요약
                <textarea
                  className={`${input} mt-2`}
                  value={project.summary}
                  onChange={(e) =>
                    change({ ...project, summary: e.target.value })
                  }
                />
              </label>
            </div>
            <p className="text-xs text-slate-500 mt-3">
              구분: {badge[project.classification]} · 시연·참고자료를 실제
              실적으로 전환하지 않습니다.
            </p>
            <div className="mt-4 flex items-center gap-3 text-xs">
              {confirmDelete ? (
                <>
                  <span className="text-rose-200">이 사업을 목록에서 뺄까요? 이전 저장 기록은 남습니다.</span>
                  <button className="text-rose-300" onClick={() => remove(project.id)}>빼기</button>
                  <button className="text-slate-400" onClick={() => setConfirmDelete(false)}>취소</button>
                </>
              ) : (
                <button className="text-slate-400 hover:text-rose-300" onClick={() => setConfirmDelete(true)}>
                  이 사업 목록에서 빼기
                </button>
              )}
            </div>
          </details>
          <div className="rounded-xl border border-amber-900/50 bg-amber-950/15 px-5 py-4">
            <span className="text-amber-200 text-sm font-semibold">
              {badge[project.classification]} · 자료 기준{" "}
              {project.asOf || "미확인"} · {project.phase}
            </span>
            <p className="text-xs text-slate-400 mt-2 leading-6">
              {project.summary}
            </p>
            {project.classification !== "client" && (
              <p className="text-xs text-amber-200 mt-2">
                현재 고객사의 운영 실적이나 현재 지연으로 집계하지 않습니다.
              </p>
            )}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: "테스트 성공률",
                value: metrics.passRate === null ? "—" : `${metrics.passRate}%`,
                note: `성공 ${metrics.passed} / 전체 ${metrics.total}`,
              },
              {
                label: "테스트 실패",
                value: project.tests.length ? `${metrics.failed}건` : "—",
                note: "원본 행을 합산한 기준일 수량",
              },
              {
                label: "미완료 관리 안건",
                value: `${metrics.openIssues}건`,
                note: "미확인·대기·진행 상태 포함",
              },
              {
                label: "산출물 승인",
                value: `${metrics.approved} / ${project.deliverables.length}`,
                note: "승인 상태의 산출물만 집계",
              },
            ].map((m) => (
              <section className={panel} key={m.label}>
                <h3 className="text-sm text-slate-400">{m.label}</h3>
                <p className="text-3xl font-bold text-white mt-4">{m.value}</p>
                <p className="text-xs text-slate-500 mt-3">{m.note}</p>
              </section>
            ))}
          </div>
          {(mode === "home" || mode === "resources" || mode === "steerco") && <HomeVisual project={project} template={template} />}
          {mode === "home" && <GovernanceSummary project={project} template={template} />}
          {(mode === "home" || mode === "steerco") &&
            !!project.goLiveCriteria?.length && (
              <section className={panel}>
                <h3 className="text-lg font-semibold text-white">
                  오픈 의사결정 · 5대 판단 기준
                </h3>
                <p className="text-xs text-slate-500 mt-3 mb-4">
                  과거 LOS 자료의 관리 틀을 재사용합니다. 실제 판정은 현재
                  프로젝트의 증빙을 확인해 기록하세요.
                </p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {project.goLiveCriteria.map((criterion, i) => (
                    <label
                      key={i}
                      className="bg-slate-900 rounded-xl p-4 text-sm text-white"
                    >
                      {criterion.name}
                      <select
                        aria-label={`${criterion.name} 판정`}
                        className={`${input} mt-3`}
                        value={criterion.status}
                        onChange={(e) =>
                          change({
                            ...project,
                            goLiveCriteria: project.goLiveCriteria!.map(
                              (c, j) =>
                                j === i
                                  ? {
                                      ...c,
                                      status: e.target.value as typeof c.status,
                                    }
                                  : c,
                            ),
                          })
                        }
                      >
                        {["미평가", "확인필요", "충족"].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                      <p className="text-xs text-slate-500 mt-3 leading-5">
                        {criterion.evidence}
                      </p>
                    </label>
                  ))}
                </div>
              </section>
            )}
          {(mode === "home" || mode === "resources") && (
            <>
              <section className={panel}>
                <div className="flex justify-between items-center">
                  <h3 className="text-lg text-white font-semibold">
                    마일스톤·이행 일정
                  </h3>
                  <button
                    className="text-teal-300 text-sm"
                    onClick={() =>
                      change({
                        ...project,
                        milestones: [
                          ...project.milestones,
                          {
                            id: crypto.randomUUID(),
                            name: "새 마일스톤",
                            start: null,
                            finish: null,
                            owner: "",
                            status: "예정",
                            evidence: "운영자 직접 등록",
                          },
                        ],
                      })
                    }
                  >
                    일정 추가
                  </button>
                </div>
                <div className="overflow-x-auto mt-4">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr>
                        {["일정", "시작", "종료", "담당", "상태"].map((h) => (
                          <th key={h} className="p-2 text-slate-500">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {project.milestones.map((m) => (
                        <tr key={m.id}>
                          <td className="p-2">
                            <input
                              aria-label={`${m.name} 일정명`}
                              value={m.name}
                              className={input}
                              onChange={(e) =>
                                change({
                                  ...project,
                                  milestones: project.milestones.map((x) =>
                                    x.id === m.id
                                      ? { ...x, name: e.target.value }
                                      : x,
                                  ),
                                })
                              }
                            />
                          </td>
                          {(["start", "finish"] as const).map((field) => (
                            <td className="p-2" key={field}>
                              <input
                                aria-label={`${m.name} ${field === "start" ? "시작일" : "종료일"}`}
                                className={input}
                                type="date"
                                value={m[field] || ""}
                                onChange={(e) =>
                                  change({
                                    ...project,
                                    milestones: project.milestones.map((x) =>
                                      x.id === m.id
                                        ? {
                                            ...x,
                                            [field]: e.target.value || null,
                                          }
                                        : x,
                                    ),
                                  })
                                }
                              />
                            </td>
                          ))}
                          <td className="p-2">
                            <input
                              aria-label={`${m.name} 담당`}
                              className={input}
                              value={m.owner}
                              placeholder="미지정"
                              onChange={(e) =>
                                change({
                                  ...project,
                                  milestones: project.milestones.map((x) =>
                                    x.id === m.id
                                      ? { ...x, owner: e.target.value }
                                      : x,
                                  ),
                                })
                              }
                            />
                          </td>
                          <td className="p-2">
                            <select
                              aria-label={`${m.name} 상태`}
                              className={input}
                              value={m.status}
                              onChange={(e) =>
                                change({
                                  ...project,
                                  milestones: project.milestones.map((x) =>
                                    x.id === m.id
                                      ? {
                                          ...x,
                                          status: e.target
                                            .value as typeof x.status,
                                        }
                                      : x,
                                  ),
                                })
                              }
                            >
                              {["미확인", "예정", "진행", "완료"].map((s) => (
                                <option key={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!project.milestones.length && (
                    <p className="text-slate-500 py-4">
                      등록한 일정이 없습니다.
                    </p>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-3">
                  과거 일정은 기준일 기록입니다. 날짜만으로 지연·완료를 자동
                  판정하지 않습니다.
                </p>
              </section>
              <section className={panel}>
                <h3 className="text-lg font-semibold text-white">
                  영역별 통합테스트
                </h3>
                <div className="overflow-x-auto mt-4">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr>
                        {["업무 영역", "전체", "성공", "실패", "담당"].map(
                          (h) => (
                            <th className="p-3 text-slate-500" key={h}>
                              {h}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {project.tests.map((t, i) => (
                        <tr className="border-t border-slate-800" key={i}>
                          <td className="p-3">{t.area}</td>
                          <td>{t.total}</td>
                          <td>{t.passed}</td>
                          <td className="text-amber-200">{t.failed}</td>
                          <td>{t.owner || "미지정"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!project.tests.length && (
                    <p className="text-sm text-slate-500 py-4">
                      수량 근거가 있는 테스트 자료를 연결하면 집계합니다.
                    </p>
                  )}
                </div>
              </section>
            </>
          )}
          {(mode === "home" || mode === "steerco") && (
            <section className={panel}>
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold text-white">
                  이슈·의사결정 관리
                </h3>
                <button className="text-sm text-teal-300" onClick={addIssue}>
                  안건 추가
                </button>
              </div>
              <div className="space-y-4 mt-5">
                {project.issues.map((i) => (
                  <article key={i.id} className="p-4 bg-slate-900 rounded-xl">
                    <div className="flex gap-3">
                      <select
                        aria-label={`${i.title} 우선순위`}
                        className={`${input} max-w-20`}
                        value={i.priority}
                        onChange={(e) =>
                          change({
                            ...project,
                            issues: project.issues.map((x) =>
                              x.id === i.id
                                ? {
                                    ...x,
                                    priority: e.target
                                      .value as typeof x.priority,
                                  }
                                : x,
                            ),
                          })
                        }
                      >
                        {["P1", "P2", "P3"].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                      <input
                        aria-label={`${i.title} 안건명`}
                        className={input}
                        value={i.title}
                        onChange={(e) =>
                          change({
                            ...project,
                            issues: project.issues.map((x) =>
                              x.id === i.id
                                ? { ...x, title: e.target.value }
                                : x,
                            ),
                          })
                        }
                      />
                    </div>
                    <p className="text-xs text-slate-500 leading-6 my-3">
                      근거: {i.evidence}
                    </p>
                    <div className="grid sm:grid-cols-3 gap-3">
                      <label className="text-xs text-slate-400">
                        담당
                        <input
                          className={`${input} mt-2`}
                          value={i.owner}
                          placeholder="미지정"
                          onChange={(e) =>
                            change({
                              ...project,
                              issues: project.issues.map((x) =>
                                x.id === i.id
                                  ? { ...x, owner: e.target.value }
                                  : x,
                              ),
                            })
                          }
                        />
                      </label>
                      <label className="text-xs text-slate-400">
                        조치 기한
                        <input
                          className={`${input} mt-2`}
                          type="date"
                          value={i.due || ""}
                          onChange={(e) =>
                            change({
                              ...project,
                              issues: project.issues.map((x) =>
                                x.id === i.id
                                  ? { ...x, due: e.target.value || null }
                                  : x,
                              ),
                            })
                          }
                        />
                      </label>
                      <label className="text-xs text-slate-400">
                        처리 상태
                        <select
                          className={`${input} mt-2`}
                          value={i.status}
                          onChange={(e) =>
                            change({
                              ...project,
                              issues: project.issues.map((x) =>
                                x.id === i.id
                                  ? {
                                      ...x,
                                      status: e.target.value as typeof x.status,
                                    }
                                  : x,
                              ),
                            })
                          }
                        >
                          {["미확인", "대기", "진행", "완료"].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
          {(mode === "home" || mode === "ceoreport") && (
            <section className={panel}>
              <div className="flex justify-between gap-4 items-center">
                <h3 className="text-lg font-semibold text-white">
                  산출물·검수
                </h3>
                <button
                  className="text-sm text-teal-300"
                  onClick={() =>
                    change({
                      ...project,
                      deliverables: [
                        ...project.deliverables,
                        {
                          id: crypto.randomUUID(),
                          name: "새 산출물",
                          status: "작성중",
                          evidence: "운영자 직접 등록",
                        },
                      ],
                    })
                  }
                >
                  산출물 추가
                </button>
              </div>
              <div className="space-y-3 mt-4">
                {project.deliverables.map((d) => (
                  <div className="flex gap-3" key={d.id}>
                    <input
                      aria-label={`${d.name} 산출물명`}
                      className={input}
                      value={d.name}
                      onChange={(e) =>
                        change({
                          ...project,
                          deliverables: project.deliverables.map((x) =>
                            x.id === d.id ? { ...x, name: e.target.value } : x,
                          ),
                        })
                      }
                    />
                    <select
                      aria-label={`${d.name} 검수 상태`}
                      className={`${input} max-w-32`}
                      value={d.status}
                      onChange={(e) =>
                        change({
                          ...project,
                          deliverables: project.deliverables.map((x) =>
                            x.id === d.id
                              ? {
                                  ...x,
                                  status: e.target.value as typeof x.status,
                                }
                              : x,
                          ),
                        })
                      }
                    >
                      {["미확인", "작성중", "검토중", "승인"].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <button onClick={download} className="text-teal-300 text-sm mt-6">
                고객 프로젝트 현황 보고서 다운로드
              </button>
              {mode === "ceoreport" && (
                <pre className="text-sm font-sans text-slate-400 whitespace-pre-wrap leading-7 mt-5">
                  {clientReport(project)}
                </pre>
              )}
            </section>
          )}
          {(mode === "home" || mode === "upload" || mode === "connect") && (
            <section className={panel}>
              <h3 className="text-lg font-semibold text-white">
                연결 자료·현장 사진
              </h3>
              <p className="text-xs text-slate-500 mt-3 mb-5">
                원본 위치와 자료 구분을 보존합니다. 미리보기가 없는 자료는 로컬
                원본 경로로 연결되며 원문이 서버에 업로드된 것은 아닙니다.
              </p>
              <div className="grid md:grid-cols-2 gap-3">
                {project.materials
                  .slice(materialPage * 12, (materialPage + 1) * 12)
                  .map((m) => (
                    <article
                      key={m.id}
                      className="border border-slate-800 p-4 rounded-xl"
                    >
                      {m.preview && (
                        <button
                          className="w-full"
                          aria-label={`${m.name} 사진 확대`}
                          onClick={() => setPreview(m)}
                        >
                          <img
                            src={m.preview}
                            alt={m.name}
                            className="max-h-56 w-full object-contain mb-3 rounded"
                          />
                          <span className="text-xs text-teal-300">
                            사진 확대 보기
                          </span>
                        </button>
                      )}
                      <p className="text-xs text-teal-300">{m.kind}</p>
                      <h4 className="text-sm text-white mt-2">{m.name}</h4>
                      <p className="text-xs text-slate-500 leading-6 mt-2">
                        {m.sourceNote}
                      </p>
                      <p className="text-xs text-slate-500 break-all mt-2">
                        {m.path}
                      </p>
                      <button
                        className="text-xs text-teal-300 mt-3"
                        onClick={() => void copy(m.path)}
                      >
                        원본 경로 복사
                      </button>
                      {m.url && (
                        <a
                          className="text-xs text-teal-300 ml-4"
                          href={m.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          원문 열기 ↗
                        </a>
                      )}
                    </article>
                  ))}
              </div>
              <div className="flex gap-4 items-center justify-end mt-5 text-sm">
                <button
                  disabled={materialPage === 0}
                  onClick={() => setMaterialPage((p) => p - 1)}
                  className="disabled:opacity-30"
                >
                  이전 자료
                </button>
                <span>
                  {materialPage + 1} /{" "}
                  {Math.max(1, Math.ceil(project.materials.length / 12))}
                </span>
                <button
                  disabled={(materialPage + 1) * 12 >= project.materials.length}
                  onClick={() => setMaterialPage((p) => p + 1)}
                  className="disabled:opacity-30"
                >
                  다음 자료
                </button>
              </div>
              <p role="status" className="text-xs text-teal-300 mt-3">
                {copied}
              </p>
            </section>
          )}
        </>
      )}
      </fieldset>
    </div>
  );
}
