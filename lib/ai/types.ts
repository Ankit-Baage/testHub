export const aiPriorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export const aiTestTypes = ["MANUAL", "AUTOMATED"] as const;
export const aiDraftStatuses = ["GENERATED", "EDITED", "APPROVED", "REJECTED"] as const;

export type AiPriority = (typeof aiPriorities)[number];
export type AiTestType = (typeof aiTestTypes)[number];
export type AiDraftStatus = (typeof aiDraftStatuses)[number];

export type VerifiedModule = {
  id: number;
  name: string;
  code: string;
  description: string;
};

export type VerifiedCaseStep = {
  action: string;
  expectedResult: string;
};

export type VerifiedCase = {
  id: number;
  title: string;
  moduleName: string;
  description: string;
  preconditions: string;
  expectedResult: string;
  priority: string;
  status: string;
  steps: VerifiedCaseStep[];
};

/** Snapshot of real Task Management Center records shown to the model as verified facts. */
export type AiProjectContext = {
  generatedAt: string;
  project: {
    id: number;
    name: string;
    code: string;
    description: string;
  };
  modules: VerifiedModule[];
  existingCases: VerifiedCase[];
  truncated: boolean;
};

export type AiDraftSuggestion = {
  title: string;
  description: string;
  preconditions: string;
  expectedResult: string;
  priority: AiPriority;
  severity: AiPriority;
  testType: AiTestType;
  steps: VerifiedCaseStep[];
};

