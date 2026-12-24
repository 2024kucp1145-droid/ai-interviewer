import type { DsaSubmissionEntry } from '@/types/app';

export interface DossierEvidenceItem {
  quote?: string;
  turn?: number;
  verified_in_transcript?: boolean;
}

export interface DossierReportSkill {
  skill?: string;
  name?: string;
  score?: number;
  max_score?: number;
  confidence?: string | number;
  evidence?: string | DossierEvidenceItem | Array<string | DossierEvidenceItem>;
  quote?: string;
  notes?: string;
  gaps?: string[];
}

export interface QuestionEvaluationItem {
  question_turn?: number;
  skill?: string;
  question?: string;
  candidate_answer?: string;
  correctness?: string;
  correctness_level?: number;
  coverage_score?: number;
  covered_points?: string[];
  missing_points?: string[];
  technical_notes?: string;
}

export interface ResumeClaimItem {
  claim?: string;
  status?: string;
}

export interface ProctorViolationItem {
  time?: string;
  reason?: string;
  warningNumber?: number;
}

export interface DossierReportData {
  overall_score?: number;
  candidate_verdict?: string;
  recommendation?: string;
  summary?: string;
  overall_summary?: string;
  hiring_clarification?: string;
  strengths?: string[];
  concerns?: string[];
  red_flags?: string[];
  disqualified?: boolean;
  disqualified_reason?: string;
  proctor_violations?: ProctorViolationItem[];
  question_evaluations?: QuestionEvaluationItem[];
  resume_claims?: ResumeClaimItem[];
  dsa_evaluation?: {
    problem_id?: string;
    problem_title?: string;
    language?: string;
    question_mode?: string;
    verdict?: string;
    passed_tests?: number;
    total_tests?: number;
    runtime_ms?: number;
    time_limit_ms?: number;
    memory_mb?: number;
    memory_limit_mb?: number;
    submissions?: Record<string, DsaSubmissionEntry>;
  } | null;
  skills?: DossierReportSkill[];
  dimensions?: Record<string, number>;
}

export interface DossierTurn {
  idx?: number;
  role: string;
  text: string;
  skill?: string;
  level?: string;
  created_at?: string;
}

export interface ProctorSnapshotItem {
  id: string;
  reason: string;
  image_data: string;
  created_at?: string;
}

export interface CodeHistoryFrame {
  t?: string | number;
  code?: string;
  lang?: string;
  pasteDelta?: number;
}

export interface DossierInterview {
  id: string;
  candidate_id?: string;
  job_title?: string;
  company_name?: string;
  candidate_name?: string;
  candidate_email?: string;
  candidate_phone?: string;
  state?: string;
  started_at?: string;
  ended_at?: string;
  proctor_logs?: Array<{
    type?: string;
    action?: string;
    reason?: string;
    reportedReason?: string;
    time?: string;
    version?: string;
    warningNumber?: number;
  }>;
  proctor_warnings?: number;
  disqualified_reason?: string | null;
  manual_decision?: string | null;
  reviewed_by?: string | null;
  reviewer_note?: string | null;
  dsa_result?: {
    problemTitle?: string;
    lang?: string;
    verdict?: string;
    passedCount?: number;
    totalCount?: number;
    runtimeMs?: number;
    timeLimitMs?: number;
    memoryMb?: number;
    memoryLimitMb?: number;
    code?: string;
    submissions?: Record<string, DsaSubmissionEntry>;
  } | null;
}

export interface CandidateDossierViewProps {
  interview: DossierInterview;
  report: DossierReportData | null;
  turns: DossierTurn[];
  snapshots?: ProctorSnapshotItem[];
  codeHistory?: CodeHistoryFrame[];
  hidePii?: boolean;
}
