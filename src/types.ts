export interface AnalysisData {
  companyName: string;
  dashboard: {
    overallProgress: number;
    monthlyTimeline: { month: string; planned: number; actual: number }[];
    pdca: {
      plan: string;
      do: string;
      check: string;
      act: string;
    };
    stakeholderEngagement: {
      businessParticipation: number;
      testReadiness: number;
      feedbackLoopSpeed: 'FAST' | 'MEDIUM' | 'SLOW';
    };
  };
  resourceSimulation: {
    availablePool: { id: string; name: string; count: number; status: string; skill: string }[];
    bottlenecks: { id: string; name: string; requiredCount: number; currentCount: number; impact: string }[];
  };
  steerCo: {
    id: string;
    item: string;
    priority: 'CRITICAL' | 'HIGH' | 'MEDIUM';
    riskWeight: number;
    description: string;
    options: {
      id: string;
      label: string;
      impact: string;
      scheduleShift: number;
      resourceMove?: string;
    }[];
  }[];
  ceoReport: string;
}

export type PMOTab = "connect" | "home" | "steerco" | "resources" | "ceoreport" | "upload" | "views" | "legal" | "actions" | "trace" | "risks" | "audit" | "fp" | "staffing" | "security" | "stakeholders" | "lessons" | "report" | "ask" | "template" | "apms";
