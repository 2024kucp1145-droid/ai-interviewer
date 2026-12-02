export interface JobRecord {
  id: string;
  org_id: string;
  title: string;
  jd_text: string;
  skills: string;
  qualifications?: string;
  level: string;
  max_minutes: number;
  max_questions: number;
  interview_type: string;
  question_mode: string;
  custom_questions?: string;
  terminal_required?: number;
  word_editor_required?: number;
  resume_required?: number;
  purpose?: string;
  experience_required?: string;
  assessment_rules?: string;
  leetcode_problem?: string;
  compiler_languages?: string;
  category?: string;
  show_timer?: number;
  selected_threshold?: number;
  borderline_threshold?: number;
  total_candidates?: number;
  completed_candidates?: number;
  selected_candidates?: number;
  borderline_candidates?: number;
  rejected_candidates?: number;
  pending_candidates?: number;
  avg_score?: number | null;
  created_at?: string;
}

export interface EnrichedInterviewRow {
  interview_id: string;
  job_id: string;
  job_title?: string;
  job_skills?: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string;
  candidate_phone?: string;
  state: string;
  score: number | null;
  verdict: string | null;
  category: 'selected' | 'borderline' | 'rejected' | 'pending';
  manual_decision: string | null;
  reviewed_by?: string | null;
  reviewer_note?: string | null;
  proctor_warnings?: number;
  disqualified_reason?: string | null;
  duration_seconds?: number | null;
  summary?: string;
  dsa_result?: {
    problemTitle?: string;
    lang?: string;
    verdict?: string;
    passedCount?: number;
    totalCount?: number;
  } | null;
  started_at?: string | null;
  ended_at?: string | null;
}

export interface LeetCodeSummary {
  id: string;
  frontend_id?: number;
  title: string;
  difficulty: string;
  topics?: string | string[];
  description?: string;
}
