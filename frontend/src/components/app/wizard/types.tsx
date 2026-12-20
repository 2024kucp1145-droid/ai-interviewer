import type { JobRecord } from '@/types/app';

export interface RoleWizardModalProps {
  showCreatedSummary?: boolean;
  open: boolean;
  editingJob?: JobRecord | null;
  initialPreset?: { title: string; category: string } | null;
  onClose: () => void;
  onSaved: (job: JobRecord) => void;
}

export interface CatalogBankQ {
  id: string;
  domain?: string;
  category?: string;
  company?: string;
  skill?: string;
  question: string;
}

export type QuestionSource = 'ai_dynamic' | 'custom_bank' | 'top_companies' | 'leetcode';

export interface SelectedQuestionItem {
  uid: string;
  source: QuestionSource;
  sourceLabel: string;
  text: string;
  meta?: string;
  problemId?: string;
}
