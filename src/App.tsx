/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
// PMO Insight 앱 셸: 로그인, 사업별 저장, 역할별 화면 그룹.
// 예전의 브라우저 직접 AI 호출(현장 사진 분석)은 API 키가 화면 코드에 노출되고 폐쇄망에서 쓸 수 없어 제거했다.
// AI 질의·분석은 온프레미스 LLM(미소 플랫폼) 서버 연동으로 옮길 예정이다.
import { useEffect, useRef, useState } from "react";
import { Activity, AlertTriangle, X } from "lucide-react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { addDoc, collection, onSnapshot, query, where } from "firebase/firestore";
import ClientWorkspace from "./ClientWorkspace";
import { parseClients, type ClientSnapshot } from "./clientPMO";
import { auth, db, logout, signInWithGoogle } from "./firebase";
import { assemble, diff, sizeOf, DOC_LIMIT, type StoredRecord } from "./store";
import { NAV, ROLES, ROLE_IDS, canSee, groupOf, groupsFor, type Role } from "./access";
import type { PMOTab } from "./types";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [clientData, setClientData] = useState<ClientSnapshot | null>(null);
  const saved = useRef<ClientSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<PMOTab>("exec");
  const [role, setRole] = useState<Role>("pmo");
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        setClientData(null);
        saved.current = null;
      }),
    [],
  );

  // 본인 저장 기록을 모두 읽어 시간순으로 겹친다(사업별 최신본 + 예전 전체 스냅샷 호환)
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "analysis_results"), where("uid", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => {
        const records: StoredRecord[] = snap.docs.flatMap((d) => {
          try {
            return [{ createdAt: String(d.data().createdAt), value: JSON.parse(d.data().data) }];
          } catch {
            return [];
          }
        });
        const value = assemble(records);
        saved.current = value;
        setClientData(value);
      },
      (err) => {
        console.error("Load error", err);
        setError("저장된 사업을 가져오지 못했습니다.");
      },
    );
  }, [user]);

  // 바뀐 사업만 사업별 기록으로 추가한다. 문서 한 개 한도는 사업 하나에만 걸린다.
  const saveClients = async (snapshot: ClientSnapshot) => {
    if (!user) throw new Error("로그인 후 저장하세요.");
    const value = parseClients(snapshot);
    const writes = diff(saved.current, value);
    const big = writes.find((w) => sizeOf(w) > DOC_LIMIT);
    if (big) throw new Error(`${"project" in big ? big.project.name : "템플릿"} 자료가 800KB를 넘습니다. 사진 미리보기를 줄이세요.`);
    const base = Date.now();
    for (const [i, w] of writes.entries())
      await addDoc(collection(db, "analysis_results"), { data: JSON.stringify(w), uid: user.uid, createdAt: new Date(base + i).toISOString() });
    saved.current = value;
    setClientData(value);
  };

  const changeRole = (r: Role) => {
    setRole(r);
    if (!canSee(r, activeTab)) setActiveTab("exec");
  };
  const group = groupOf(activeTab);
  const groups = groupsFor(role);

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0A0B] text-slate-300">
      <header className="border-b border-slate-800 bg-[#0A0A0B]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap gap-3 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-900/20">
              <Activity className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">{clientData?.template?.brand || "PMO Insight"}</h1>
              <p className="text-[10px] font-mono text-indigo-400 uppercase tracking-widest">PMS 위 분석·보고 계층 · 공공(별표 5) · 금융(M/M)</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-slate-400">
              역할별 보기
              <select aria-label="역할별 보기" className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-sm text-white" value={role} onChange={(e) => changeRole(e.target.value as Role)}>
                {ROLE_IDS.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
              </select>
            </label>
            {user ? (
              <div className="flex items-center gap-3">
                <div className="hidden md:flex flex-col items-end">
                  <span className="text-[10px] font-bold text-white">{user.displayName || user.email}</span>
                  <button onClick={logout} className="text-[10px] text-slate-500 hover:text-white">로그아웃</button>
                </div>
                {user.photoURL && <img src={user.photoURL} alt="" className="w-8 h-8 rounded-full border border-slate-700" referrerPolicy="no-referrer" />}
              </div>
            ) : (
              <button
                onClick={async () => {
                  try {
                    await signInWithGoogle();
                  } catch (err) {
                    setError("로그인에 실패했습니다: " + (err instanceof Error ? err.message : "알 수 없는 오류"));
                  }
                }}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-lg"
              >
                로그인
              </button>
            )}
          </div>
        </div>
      </header>

      <nav aria-label="PMO 업무 그룹" className="border-b border-slate-800 bg-slate-950/60">
        <div className="max-w-7xl mx-auto flex overflow-x-auto px-4 gap-1">
          {groups.map((g) => (
            <button
              key={g.id}
              aria-current={group.id === g.id ? "page" : undefined}
              onClick={() => setActiveTab(g.tabs[0].id)}
              className={`shrink-0 px-5 py-3.5 text-sm font-medium border-b-2 ${group.id === g.id ? "text-teal-300 border-teal-400" : "border-transparent hover:text-white"}`}
            >
              {g.label}
            </button>
          ))}
        </div>
        <div className="border-t border-slate-800/60 bg-[#0d1218]">
          <div className="max-w-7xl mx-auto flex overflow-x-auto px-4 gap-1" role="tablist" aria-label={`${group.label} 화면`}>
            {(NAV.find((g) => g.id === group.id)?.tabs ?? []).map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={activeTab === t.id}
                onClick={() => setActiveTab(t.id)}
                className={`shrink-0 px-3 py-2 my-1.5 text-xs rounded-md ${activeTab === t.id ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl mx-auto w-full p-4 md:p-8 space-y-6">
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-red-400 text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>{error}</span>
            </div>
            <button aria-label="오류 닫기" onClick={() => setError(null)} className="text-red-400 hover:text-red-300">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <ClientWorkspace
          key={user?.uid || "signed-out-clients"}
          snapshot={clientData}
          mode={activeTab}
          canSave={!!user}
          onSave={saveClients}
          role={role}
          onNavigate={setActiveTab}
        />
      </main>

      <footer className="p-6 border-t border-slate-800 bg-[#0A0A0B]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-[10px] font-mono text-slate-600">
          <p>PMO Insight · 판정은 자료 기준일과 근거 데이터 기준이며 담당자 검토 후 확정합니다.</p>
          <p>연동 데이터(PMS)는 읽기 전용 · PMO는 판단만 기록</p>
        </div>
      </footer>
    </div>
  );
}
