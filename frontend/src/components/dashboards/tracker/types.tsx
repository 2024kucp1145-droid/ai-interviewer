export interface RoundOneJob {
  id: string;
  title: string;
  category?: string;
  purpose?: string;
  skills?: string;
  qualifications?: string;
  experience_required?: string;
  leetcode_problem?: string;
  terminal_required?: number | boolean;
  word_editor_required?: number | boolean;
  resume_required?: number | boolean;
  max_minutes?: number;
  max_questions?: number;
  question_mode?: string;
  is_active?: number | boolean;
  created_at?: string;
}

export interface RoundOneInterview {
  id: string;
  candidate_name?: string;
  candidate_email?: string;
  job_title?: string;
  job_id?: string;
  state?: string;
  score?: number | null;
  verdict?: string | null;
  manual_decision?: string | null;
  duration_seconds?: number | null;
  category?: string;
  summary?: string;
}

export interface WorkspaceSnapshot {
  isAuthenticated: boolean;
  token: string | null;
  user: {
    id?: string;
    email?: string;
    full_name?: string;
    fullName?: string;
    role?: string;
  } | null;
  org: {
    name?: string;
    credits?: number;
    included_interviews?: number;
  } | null;
  jobs: RoundOneJob[];
  interviews: RoundOneInterview[];
}

export type RoutePath =
  '/jobs' | `/jobs/${string}` | '/' | '/tools' | '/invite' | '/classic-jobs' | '/keys' | '/metrics';
