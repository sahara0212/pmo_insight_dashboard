// 역할과 화면 구성. 같은 사업을 PMO·발주사·수행사·스티어링커미티가 각자 필요한 만큼만 본다.
// 편집은 PMO만 한다. 다른 계정과 실제로 공유하려면 Firestore 규칙 배포가 필요하다(docs/sharing.md).
import type { PMOTab } from "./types";

export const ROLES = {
  pmo: { label: "PMO", note: "모든 화면을 보고 편집합니다." },
  client: { label: "발주사", note: "현황·조치·보고를 읽기 전용으로 봅니다." },
  vendor: { label: "수행사", note: "현황·조치·보고를 읽기 전용으로 봅니다." },
  steerco: { label: "스티어링커미티", note: "현황과 보고만 읽기 전용으로 봅니다." },
} as const;
export type Role = keyof typeof ROLES;
export const ROLE_IDS = Object.keys(ROLES) as Role[];

export type Member = { email: string; name: string; role: Role };

export type NavGroup = { id: string; label: string; roles: Role[]; tabs: { id: PMOTab; label: string }[] };
export const NAV: NavGroup[] = [
  {
    id: "overview",
    label: "현황",
    roles: ["pmo", "client", "vendor", "steerco"],
    tabs: [
      { id: "exec", label: "임원 요약" },
      { id: "views", label: "관점별 과부족" },
      { id: "trend", label: "추이·조기경보" },
      { id: "home", label: "사업 상세" },
    ],
  },
  {
    id: "standard",
    label: "관리 기준",
    roles: ["pmo"],
    tabs: [
      { id: "legal", label: "관리 기준 현황" },
      { id: "trace", label: "요구사항 추적" },
      { id: "risks", label: "위험·변경" },
      { id: "audit", label: "감리 대응" },
      { id: "fp", label: "FP·M/M·성과" },
      { id: "staffing", label: "인력·조달" },
      { id: "security", label: "보안·개인정보" },
      { id: "stakeholders", label: "이해관계자·변화" },
      { id: "lessons", label: "교훈" },
    ],
  },
  {
    id: "action",
    label: "조치·의사결정",
    roles: ["pmo", "client", "vendor"],
    tabs: [
      { id: "actions", label: "조치 지시" },
      { id: "steerco", label: "오픈 의사결정" },
      { id: "resources", label: "일정·테스트" },
    ],
  },
  {
    id: "report",
    label: "보고",
    roles: ["pmo", "client", "vendor", "steerco"],
    tabs: [
      { id: "report", label: "정기보고" },
      { id: "ceoreport", label: "경영 보고" },
      { id: "ask", label: "질의" },
    ],
  },
  {
    id: "setup",
    label: "연동·설정",
    roles: ["pmo"],
    tabs: [
      { id: "apms", label: "PMS 연동" },
      { id: "connect", label: "자료 가져오기" },
      { id: "upload", label: "연결 자료" },
      { id: "template", label: "방법론 템플릿" },
      { id: "members", label: "사용자·권한" },
    ],
  },
];

export const groupsFor = (role: Role) => NAV.filter((g) => g.roles.includes(role));
export const groupOf = (tab: PMOTab) => NAV.find((g) => g.tabs.some((t) => t.id === tab)) ?? NAV[0];
export const canSee = (role: Role, tab: PMOTab) => groupsFor(role).some((g) => g.tabs.some((t) => t.id === tab));
export const canEdit = (role: Role) => role === "pmo";

// 계정의 역할: 사업 소유자(PMO)는 pmo, 구성원 명단에 있으면 그 역할, 없으면 null(접근 불가)
export function roleOf(members: Member[] | undefined, email: string | null | undefined, isOwner: boolean): Role | null {
  if (isOwner) return "pmo";
  const m = (members ?? []).find((x) => email && x.email.toLowerCase() === email.toLowerCase());
  return m ? m.role : null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function validMember(m: unknown): m is Member {
  const x = m as Member;
  return !!x && typeof x.email === "string" && EMAIL.test(x.email) && x.email.length <= 200 && typeof x.name === "string" && x.name.length <= 100 && ROLE_IDS.includes(x.role);
}
