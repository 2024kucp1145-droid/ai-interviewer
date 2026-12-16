import { ModalDialog } from '@/components/ModalDialog';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Popover } from 'radix-ui';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  CloudDownload,
  Code2,
  Eye,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import Stepper, { Step } from '@/components/reactbits/Stepper';
import {
  COMPILER_LANGUAGE_OPTIONS,
  EXPERIENCE_OPTIONS,
  getDefaultsForRole,
  PURPOSE_OPTIONS,
  QUALIFICATION_TAGS,
  ROLE_CATEGORIES,
  ROLE_PRESETS,
  STANDARD_ASSESSMENT_RULES,
} from '@/data/roleCatalog';
import { apiFetch } from '@/lib/api';
import type {
  JobRecord,
  LeetCodeSummary,
  OrgCustomProblem,
  PlannedQuestionItem,
} from '@/types/app';

interface RoleWizardModalProps {
  open: boolean;
  editingJob?: JobRecord | null;
  initialPreset?: { title: string; category: string } | null;
  onClose: () => void;
  onSaved: (job: JobRecord) => void;
}

const STEP_LABELS = [
  '1. Purpose',
  '2. Qualifications',
  '3. Role & Skills',
  '4. Rules',
  '5. Tools & Compiler',
  '6. Questions & DSA',
  '7. Final Questions',
  '8. Launch',
] as const;

const DURATION_PRESETS = [10, 20, 30, 40, 50, 60];

interface CatalogBankQ {
  id: string;
  domain?: string;
  category?: string;
  company?: string;
  skill?: string;
  question: string;
}

type QuestionSource = 'ai_dynamic' | 'custom_bank' | 'top_companies' | 'leetcode';

interface SelectedQuestionItem {
  uid: string;
  source: QuestionSource;
  sourceLabel: string;
  text: string;
  meta?: string;
  problemId?: string;
}

function RoleLibrary({ category, title, onSelect, onPreset }: {
  category: string;
  title: string;
  onSelect: (role: string, industry: string) => void;
  onPreset?: (key: string) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [container, setContainer] = useState<HTMLDialogElement | null>(null);
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const groups = ROLE_CATEGORIES.map(group => ({
    category: group.category,
    roles: group.roles.filter(role => (role + ' ' + group.category).toLowerCase().includes(query)),
  })).filter(group => group.roles.length).sort((a, b) =>
    Number(b.category === category) - Number(a.category === category));
  const selected = ROLE_CATEGORIES.some(group => group.category === category && group.roles.includes(title));
  const presets = onPreset ? Object.entries(ROLE_PRESETS).filter(([, preset]) =>
    (preset.label + ' ' + preset.title).toLowerCase().includes(query)) : [];

  return (
    <div className="min-w-0">
      <p className="text-sm font-medium">Role library</p>
      <Popover.Root open={Boolean(container)} onOpenChange={open => {
        // Keep the popup inside the native modal, outside the stepper's scroll area.
        setContainer(open ? trigger.current?.closest('dialog') ?? null : null);
        setSearch('');
      }}>
        <Popover.Trigger asChild>
          <button ref={trigger} type="button"
            className="mt-1.5 flex h-10 w-full items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-left text-sm hover:border-[var(--accent)] data-[state=open]:border-[var(--accent)]">
            <Search size={15} className="shrink-0 text-[var(--muted)]" />
            <span className="flex-1 truncate">{selected ? title : 'Select from library'}</span>
            <ChevronDown size={16} className="shrink-0 text-[var(--muted)]" />
          </button>
        </Popover.Trigger>
        {container && (
          <Popover.Portal container={container}>
            <Popover.Content align="start" sideOffset={5} collisionPadding={12} aria-label="Role library"
              className="z-50 flex flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-xl"
              style={{ width: 'max(var(--radix-popover-trigger-width), 340px)', maxWidth: 'var(--radix-popover-content-available-width)', maxHeight: 'min(360px, var(--radix-popover-content-available-height))' }}
              onKeyDown={event => {
                const root = event.currentTarget;
                const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-role]'));
                const index = buttons.indexOf(event.target as HTMLButtonElement);
                if (event.key === 'Enter' && index === -1) {
                  event.preventDefault();
                  buttons[0]?.click();
                }
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  event.preventDefault();
                  if (event.key === 'ArrowUp' && index === 0) root.querySelector('input')?.focus();
                  else buttons[event.key === 'ArrowDown' ? index + 1 : index < 0 ? buttons.length - 1 : index - 1]?.focus();
                }
              }}>
              <label className="flex shrink-0 items-center gap-2 border-b border-[var(--border)] px-3">
                <Search size={16} className="text-[var(--muted)]" />
                <input type="search" value={search} onChange={event => setSearch(event.target.value)}
                  aria-label="Search roles or industries" placeholder="Search roles or industries"
                  className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none" />
              </label>
              <div key={query} className="min-h-0 overflow-y-auto overscroll-contain p-1.5">
                {groups.map(group => (
                  <div key={group.category} role="group" aria-label={group.category}>
                    <p className="sticky top-0 bg-[var(--surface)] px-2.5 py-2 font-mono text-[11px] uppercase text-[var(--muted)]">{group.category}</p>
                    {group.roles.map(role => (
                      <Popover.Close key={role} asChild>
                        <button type="button" data-role="" onClick={() => onSelect(role, group.category)}
                          className="flex w-full scroll-mt-9 items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-[var(--accent-tint)] focus:bg-[var(--accent-tint)]">
                          {role}
                          {role === title && group.category === category && <Check size={15} className="text-[var(--accent)]" />}
                        </button>
                      </Popover.Close>
                    ))}
                  </div>
                ))}
                {presets.length > 0 && <p className="px-2.5 py-2 font-mono text-[11px] uppercase text-[var(--muted)]">Quick presets</p>}
                {presets.map(([key, preset]) => (
                  <Popover.Close key={key} asChild>
                    <button type="button" data-role="" onClick={() => onPreset?.(key)}
                      className="block w-full rounded-md px-2.5 py-2 text-left text-sm hover:bg-[var(--accent-tint)] focus:bg-[var(--accent-tint)]">
                      {preset.label}
                    </button>
                  </Popover.Close>
                ))}
                {!groups.length && !presets.length && (
                  <p role="status" className="p-3 text-sm text-[var(--muted)]">No matches. Try another search or enter your own role title.</p>
                )}
              </div>
            </Popover.Content>
          </Popover.Portal>
        )}
      </Popover.Root>
    </div>
  );
}

function DraftButton({ field, title, value, onChange, active }: {
  field: 'skills' | 'description';
  title: string;
  value: string;
  onChange: (text: string) => void;
  active: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [undo, setUndo] = useState<{ before: string; after: string } | null>(null);
  const request = useRef<AbortController | null>(null);
  useLayoutEffect(() => {
    setMessage('');
    setBusy(false);
    return () => request.current?.abort();
  }, [active, title, value]);
  useEffect(() => { setUndo(null); }, [title, active]);

  const write = async () => {
    if (!title.trim() || busy || !active) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setMessage('');
    try {
      const { draft } = await apiFetch<{ draft: string }>('/jobs/draft-field', {
        method: 'POST',
        body: JSON.stringify({ title: title.trim(), field }),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (!draft?.trim()) throw new Error();
      setUndo({ before: value, after: draft });
      onChange(draft);
    } catch {
      if (!controller.signal.aborted) setMessage('Couldn’t write a draft. Try again or type your own.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  };

  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <button type="button" disabled={!active || !title.trim() || busy}
        onClick={() => void write()} aria-label={field === 'skills' ? 'Write with AI for evaluated skills' : 'Write with AI for job description'}
        className="inline-flex items-center gap-1.5 py-1 font-medium text-[var(--accent)] hover:underline disabled:cursor-not-allowed disabled:opacity-50">
        <Sparkles size={14} /> {busy ? 'Writing…' : 'Write with AI'}
      </button>
      {undo && undo.after === value && !busy && (
        <button type="button" className="underline" onClick={() => { onChange(undo.before); setUndo(null); }}>Undo</button>
      )}
      <span role="status" className="text-[var(--muted)]">{message}</span>
    </div>
  );
}

export function RoleWizardModal({
  open,
  editingJob = null,
  initialPreset = null,
  onClose,
  onSaved,
}: RoleWizardModalProps) {
  const [step, setStep] = useState(1);

  // Step 1: Purpose & Duration & Timer
  const [purpose, setPurpose] = useState('job');
  const [maxMinutes, setMaxMinutes] = useState(20);
  const [showTimer, setShowTimer] = useState(true);
  const [autoSubmitTimer, setAutoSubmitTimer] = useState(true);

  // Step 2: Qualifications & Experience
  const [qualifications, setQualifications] = useState(
    'B.Tech / B.E (CS / IT), BCA / MCA or equivalent practical experience',
  );
  const [experienceRequired, setExperienceRequired] = useState('1-3 Yrs');

  // Step 3: Category, Role, Skills, JD
  const [category, setCategory] = useState('Software & Tech');
  const fromTemplate = Boolean(initialPreset && !editingJob);
  const [roleDraft, setRoleDraft] = useState<{ title: string; category: string } | null>(null);
  const pickerCategory = roleDraft?.category ?? category;
  const [title, setTitle] = useState('');
  const [skills, setSkills] = useState('');
  const [jdText, setJdText] = useState('');

  // Step 4: Assessment Rules
  const [selectedRuleKeys, setSelectedRuleKeys] = useState<string[]>([
    'Camera',
    'Focus',
    'Objective',
    'DPDP',
    'Code',
  ]);
  const [customRules, setCustomRules] = useState('');

  // Step 5: Tools & Compiler
  const [terminalRequired, setTerminalRequired] = useState(true);
  const [wordEditorRequired, setWordEditorRequired] = useState(false);
  const [resumeRequired, setResumeRequired] = useState(true);
  const [compilerLangs, setCompilerLangs] = useState<string[]>(['javascript', 'python', 'sql']);

  // Step 6: Questions & Coding/DSA (4 collapsible sections)
  const [questionMode, setQuestionMode] = useState<'ai_adaptive' | 'custom_questions'>('ai_adaptive');
  const [openQSection, setOpenQSection] = useState<QuestionSource | null>(null);
  const [selectedQuestions, setSelectedQuestions] = useState<SelectedQuestionItem[]>([]);
  const [newCustomDraft, setNewCustomDraft] = useState('');
  const [customQuestions, setCustomQuestions] = useState('');
  const [qBankCatalog, setQBankCatalog] = useState<CatalogBankQ[]>([]);
  const [orgCustomQs, setOrgCustomQs] = useState<CatalogBankQ[]>([]);
  const [topCompaniesList, setTopCompaniesList] = useState<string[]>([]);
  const [selectedCompanyFilter, setSelectedCompanyFilter] = useState('all');
  const [companySearch, setCompanySearch] = useState('');
  const [qBankFilter, setQBankFilter] = useState('');

  const [dsaEnabled, setDsaEnabled] = useState(false);
  const [dsaMode, setDsaMode] = useState<'solve' | 'fix_bug'>('solve');
  const [dsaTimeLimit, setDsaTimeLimit] = useState(2000);
  const [dsaMemLimit, setDsaMemLimit] = useState(256);
  const [dsaBlindMode, setDsaBlindMode] = useState(true);
  const [selectedProblemIds, setSelectedProblemIds] = useState<string[]>([]);
  const [problems, setProblems] = useState<LeetCodeSummary[]>([]);
  const [orgProblems, setOrgProblems] = useState<OrgCustomProblem[]>([]);
  const [lcSearch, setLcSearch] = useState('');
  const [lcDiff, setLcDiff] = useState('');
  const [syncingLc, setSyncingLc] = useState(false);

  // Step 7 & 8: Final Questions & Review/Launch
  const [maxQuestions, setMaxQuestions] = useState(6);
  const [previewQs, setPreviewQs] = useState<PlannedQuestionItem[]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Hydrate initial state on open
  useEffect(() => {
    if (!open) return;
    setStep(1);
    setRoleDraft(null);
    setError('');
    setPreviewQs([]);

    if (editingJob) {
      setPurpose(editingJob.purpose || 'job');
      setMaxMinutes(editingJob.max_minutes || 15);
      setShowTimer(editingJob.show_timer !== 0);
      setAutoSubmitTimer(editingJob.auto_submit_timer !== 0);
      setQualifications(
        editingJob.qualifications || 'Bachelor degree in Engineering / CS or equivalent practical experience',
      );
      setExperienceRequired(editingJob.experience_required || '1-3 Yrs');
      setCategory(editingJob.category || 'Software & Tech');
      setTitle(editingJob.title || '');
      setSkills(editingJob.skills || '');
      setJdText(editingJob.jd_text || '');

      const rulesStr = editingJob.assessment_rules || '';
      const matched = STANDARD_ASSESSMENT_RULES.filter((r) => rulesStr.includes(r.key)).map((r) => r.key);
      setSelectedRuleKeys(matched.length > 0 ? matched : ['Camera', 'Focus', 'Objective', 'DPDP']);
      const extraLines = rulesStr
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !STANDARD_ASSESSMENT_RULES.some((r) => l.includes(r.key)));
      setCustomRules(extraLines.join('\n'));

      setTerminalRequired(Boolean(editingJob.terminal_required));
      setWordEditorRequired(Boolean(editingJob.word_editor_required));
      setResumeRequired(editingJob.resume_required !== 0);
      setCompilerLangs(
        (editingJob.compiler_languages || 'javascript,python,sql')
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      );

      setQuestionMode(editingJob.question_mode === 'custom_questions' ? 'custom_questions' : 'ai_adaptive');
      setCustomQuestions(editingJob.custom_questions || '');
      const ids = (editingJob.leetcode_problem || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      setDsaEnabled(ids.length > 0);
      setSelectedProblemIds(ids);
      const parsedCustom: SelectedQuestionItem[] = (editingJob.custom_questions || '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line, idx) => ({
          uid: `edit_q_${idx}_${line.slice(0, 12)}`,
          source: 'custom_bank' as const,
          sourceLabel: 'Custom Bank',
          text: line,
        }));
      const parsedDsa: SelectedQuestionItem[] = ids.map((pid) => ({
        uid: `lc_${pid}`,
        source: 'leetcode' as const,
        sourceLabel: 'LeetCode DSA',
        text: `Coding Task #${pid}`,
        problemId: pid,
      }));
      setSelectedQuestions([...parsedCustom, ...parsedDsa]);
      setOpenQSection(null);
      setDsaMode(editingJob.dsa_question_mode === 'fix_bug' ? 'fix_bug' : 'solve');
      setDsaTimeLimit(editingJob.dsa_time_limit_ms || 2000);
      setDsaMemLimit(editingJob.dsa_memory_limit_mb || 256);
      setDsaBlindMode(editingJob.dsa_blind_mode !== 0);
      setMaxQuestions(editingJob.max_questions || 6);
    } else if (initialPreset) {
      const defaults = getDefaultsForRole(initialPreset.title, initialPreset.category);
      setPurpose('job');
      setCategory(initialPreset.category || 'Software & Tech');
      setTitle(initialPreset.title);
      setSkills(defaults.skills);
      setJdText(defaults.jd);
      setTerminalRequired(Boolean(defaults.tools?.terminal));
      setWordEditorRequired(Boolean(defaults.tools?.word));
      setResumeRequired(defaults.tools?.resume !== 0);
      if (defaults.langs) {
        setCompilerLangs(defaults.langs.split(',').filter(Boolean));
      }
      setDsaEnabled(Boolean(defaults.dsa));
      setSelectedProblemIds(defaults.dsa ? ['1'] : []);
      setSelectedQuestions(
        defaults.dsa
          ? [{ uid: 'lc_1', source: 'leetcode', sourceLabel: 'LeetCode DSA', text: 'LeetCode #1: Two Sum', meta: 'Easy', problemId: '1' }]
          : [],
      );
      setOpenQSection(null);
      setMaxMinutes(defaults.dsa ? 30 : 20);
      setMaxQuestions(6);
    } else {
      setPurpose('job');
      setMaxMinutes(20);
      setShowTimer(true);
      setAutoSubmitTimer(true);
      setQualifications('B.Tech / B.E (CS / IT), BCA / MCA or equivalent');
      setExperienceRequired('1-3 Yrs');
      setCategory('Software & Tech');
      setTitle('');
      setSkills('');
      setJdText('');
      setSelectedRuleKeys(['Camera', 'Focus', 'Objective', 'DPDP', 'Code']);
      setCustomRules('');
      setTerminalRequired(true);
      setWordEditorRequired(false);
      setResumeRequired(true);
      setCompilerLangs(['javascript', 'python', 'sql']);
      setQuestionMode('ai_adaptive');
      setCustomQuestions('');
      setSelectedQuestions([]);
      setNewCustomDraft('');
      setOpenQSection(null);
      setDsaEnabled(false);
      setSelectedProblemIds([]);
      setMaxQuestions(6);
    }
  }, [open, editingJob, initialPreset]);

  // Fetch LeetCode catalog, org custom problems, and QBank catalogs when open
  const loadCodingCatalog = (q = lcSearch, diff = lcDiff) => {
    const params = new URLSearchParams({ limit: '50' });
    if (q.trim()) params.set('search', q.trim());
    if (diff) params.set('difficulty', diff);
    apiFetch<{ problems?: LeetCodeSummary[]; items?: LeetCodeSummary[] }>(
      `/api/leetcode/problems?${params.toString()}`,
      { skipAuth: true },
    )
      .then((res) => setProblems(res.problems || res.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    if (!open) return;
    loadCodingCatalog('', '');
    apiFetch<{ problems?: OrgCustomProblem[] }>('/org/problems')
      .then((res) => setOrgProblems(res.problems || []))
      .catch(() => {});
    apiFetch<{ questions?: CatalogBankQ[]; companies?: string[] }>('/question-bank/catalog', { skipAuth: true })
      .then((res) => {
        setQBankCatalog(res.questions || []);
        if (Array.isArray(res.companies)) setTopCompaniesList(res.companies);
      })
      .catch(() => {});
    apiFetch<{ questions?: CatalogBankQ[] }>('/question-bank/custom')
      .then((res) => setOrgCustomQs(res.questions || []))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const applyCatalogRole = (roleTitle: string, roleCat: string) => {
    if (fromTemplate) {
      setRoleDraft(null);
      if (roleTitle === title && roleCat === category) return;
    }
    setPreviewQs([]);
    const spec = getDefaultsForRole(roleTitle, roleCat);
    setCategory(roleCat);
    setTitle(roleTitle);
    setSkills(spec.skills);
    setJdText(spec.jd);
    if (spec.tools) {
      setTerminalRequired(Boolean(spec.tools.terminal));
      setWordEditorRequired(Boolean(spec.tools.word));
      setResumeRequired(Boolean(spec.tools.resume));
    }
    if (spec.langs) {
      setCompilerLangs(spec.langs.split(',').filter(Boolean));
    }
    if (fromTemplate) {
      setDsaEnabled(Boolean(spec.dsa));
      setSelectedProblemIds(spec.dsa ? ['1'] : []);
    } else if (spec.dsa) {
      setDsaEnabled(true);
      if (selectedProblemIds.length === 0) setSelectedProblemIds(['1']);
    }
  };

  const applyQuickPreset = (presetKey: string) => {
    const p = ROLE_PRESETS[presetKey];
    if (!p) return;
    setPreviewQs([]);
    setCategory(presetKey === 'data_sql' ? 'Data, AI & Analytics' : 'Software & Tech');
    setTitle(p.title);
    setSkills(p.skills);
    setJdText(p.jd);
  };

  const toggleQualTag = (tag: string) => {
    const parts = qualifications
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = parts.some((p) => p.toLowerCase() === tag.toLowerCase());
    const next = exists
      ? parts.filter((p) => p.toLowerCase() !== tag.toLowerCase())
      : [...parts, tag];
    setQualifications(next.join(', '));
  };

  const toggleSelectedQuestion = (item: SelectedQuestionItem) => {
    setSelectedQuestions((prev) => {
      const exists = prev.some(
        (q) =>
          q.uid === item.uid ||
          (q.text.trim().toLowerCase() === item.text.trim().toLowerCase() && q.source === item.source),
      );
      if (exists) {
        if (item.problemId) {
          setSelectedProblemIds((ids) => ids.filter((id) => id !== item.problemId));
        }
        return prev.filter(
          (q) =>
            !(
              q.uid === item.uid ||
              (q.text.trim().toLowerCase() === item.text.trim().toLowerCase() && q.source === item.source)
            ),
        );
      }
      if (item.problemId) {
        setDsaEnabled(true);
        setSelectedProblemIds((ids) => (ids.includes(item.problemId!) ? ids : [...ids, item.problemId!]));
      }
      return [...prev, item];
    });
  };

  const isQuestionSelected = (uid: string, text?: string, source?: QuestionSource) =>
    selectedQuestions.some(
      (q) =>
        q.uid === uid ||
        (text && source && q.text.trim().toLowerCase() === text.trim().toLowerCase() && q.source === source),
    );

  const removeFinalQuestion = (uid: string) => {
    setSelectedQuestions((prev) => {
      const target = prev.find((q) => q.uid === uid);
      if (target?.problemId) {
        setSelectedProblemIds((ids) => ids.filter((id) => id !== target.problemId));
      }
      return prev.filter((q) => q.uid !== uid);
    });
  };

  const updateFinalQuestionText = (uid: string, nextText: string) => {
    setSelectedQuestions((prev) => prev.map((q) => (q.uid === uid ? { ...q, text: nextText } : q)));
  };

  const addManualCustomQuestion = () => {
    const trimmed = newCustomDraft.trim();
    if (!trimmed) return;
    setSelectedQuestions((prev) => [
      ...prev,
      {
        uid: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        source: 'custom_bank',
        sourceLabel: 'Custom Bank',
        text: trimmed,
        meta: 'Manual',
      },
    ]);
    setNewCustomDraft('');
  };

  const appendPromptToCustom = (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setCustomQuestions((prev) => (prev.trim() ? `${prev.trim()}\n${trimmed}` : trimmed));
  };

  const handleSyncLeetCode = async () => {
    setSyncingLc(true);
    try {
      await apiFetch('/api/leetcode/sync', { method: 'POST', body: JSON.stringify({ limit: 4200 }) });
      loadCodingCatalog();
    } finally {
      setSyncingLc(false);
    }
  };

  const runPreview = async () => {
    setLoadingPreview(true);
    try {
      const res = await apiFetch<{ questions?: PlannedQuestionItem[] }>('/api/questions/preview', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          role: title || 'Technical Role',
          category,
          skills,
          leetcode: dsaEnabled ? selectedProblemIds.join(',') : '',
          max_questions: maxQuestions,
          custom_questions: customQuestions,
        }),
      });
      setPreviewQs(res.questions || []);
    } catch {
      setPreviewQs([]);
    } finally {
      setLoadingPreview(false);
    }
  };

  const goToStep = (nextStep: number) => {
    setRoleDraft(null);
    setStep(nextStep);
    if (nextStep === 8 && previewQs.length === 0) {
      runPreview();
    }
  };

  const submitWizard = async () => {
    if (!title.trim() || !jdText.trim()) {
      setError('Role Title and Job Description are required (Step 3).');
      setStep(3);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const ruleLines: string[] = STANDARD_ASSESSMENT_RULES.filter((r) =>
        selectedRuleKeys.includes(r.key),
      ).map((r) => r.text);
      if (customRules.trim()) ruleLines.push(customRules.trim());

      const finalLevel =
        experienceRequired === '5+ Yrs'
          ? 'senior'
          : experienceRequired === '3-5 Yrs'
            ? 'mid'
            : 'junior';

      const verbalSelected = selectedQuestions
        .filter((q) => q.source !== 'leetcode')
        .map((q) => q.text.trim())
        .filter(Boolean);
      const finalCustomQuestionsText =
        verbalSelected.length > 0 ? verbalSelected.join('\n') : customQuestions.trim();
      const effectiveDsaIds = Array.from(
        new Set([
          ...selectedProblemIds,
          ...selectedQuestions.filter((q) => q.source === 'leetcode' && q.problemId).map((q) => q.problemId!),
        ]),
      );
      const effectiveDsaEnabled = dsaEnabled || effectiveDsaIds.length > 0;

      const payload = {
        title: title.trim(),
        jd_text: jdText.trim(),
        skills: skills.trim() || undefined,
        qualifications: qualifications.trim(),
        purpose,
        experience_required: experienceRequired,
        assessment_rules: ruleLines.join('\n'),
        interview_type: terminalRequired ? 'coding' : wordEditorRequired ? 'written' : 'technical',
        question_mode: finalCustomQuestionsText ? 'custom_questions' : questionMode,
        custom_questions: finalCustomQuestionsText,
        terminal_required: terminalRequired || effectiveDsaEnabled ? 1 : 0,
        word_editor_required: wordEditorRequired ? 1 : 0,
        resume_required: resumeRequired ? 1 : 0,
        leetcode_problem: effectiveDsaEnabled ? effectiveDsaIds.join(',') : '',
        compiler_languages: compilerLangs.join(',') || 'javascript,python,sql',
        dsa_time_limit_ms: dsaTimeLimit,
        dsa_memory_limit_mb: dsaMemLimit,
        dsa_question_mode: dsaMode,
        dsa_questions_count: Math.max(1, effectiveDsaIds.length),
        dsa_blind_mode: dsaBlindMode ? 1 : 0,
        level: finalLevel,
        max_minutes: maxMinutes,
        max_questions: maxQuestions,
        category,
        show_timer: showTimer ? 1 : 0,
        auto_submit_timer: autoSubmitTimer ? 1 : 0,
      };

      const res = editingJob
        ? await apiFetch<JobRecord>(`/jobs/${encodeURIComponent(editingJob.id)}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiFetch<{ job?: JobRecord }>('/jobs', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      const savedJob =
        'job' in res && res.job ? res.job : (res as JobRecord);
      if (!savedJob?.id) throw new Error('The role could not be opened. Check your interviews before trying again.');
      onClose();
      onSaved(savedJob);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save the interview role.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (step < 8) {
      goToStep(step + 1);
      return;
    }
    await submitWizard();
  };

  return (
    <ModalDialog
      onCloseRequest={onClose}
      aria-label="Interview setup"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-[960px] flex-col overflow-hidden rounded-[16px] border border-[var(--border-strong)] bg-[var(--surface)]">
        {/* Top Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg)] px-5 py-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--accent)]">
              {editingJob ? `Editing Role · ${editingJob.title}` : 'Set up an interview role'}
            </p>
            <h2 className="mt-1 font-display text-[26px] leading-none text-[var(--text)]">
              {STEP_LABELS[step - 1]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close role wizard"
            className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div
            className="mx-5 mt-3 rounded-[8px] px-3.5 py-2.5 text-[13px]"
            style={{ color: 'var(--status-red-text)', backgroundColor: 'var(--status-red-bg)' }}
          >
            {error}
          </div>
        )}

        {/* Body with ReactBits Stepper */}
        <form
          onSubmit={handleFinalSubmit}
          className="flex min-h-0 flex-1 flex-col p-4 sm:p-5"
        >
          <Stepper
            step={step}
            onStepChange={goToStep}
            onFinalStepCompleted={submitWizard}
            orientation="vertical"
            scrollable
            frame={false}
            width="100%"
            radius={14}
            backButtonText="Back"
            nextButtonText="Next step"
            completeButtonText={
              submitting
                ? 'Saving...'
                : editingJob
                  ? 'Save changes'
                  : 'Launch Interview Role'
            }
            nextButtonProps={{ disabled: submitting }}
          >
            {/* STEP 1: PURPOSE & DURATION */}
            <Step title="Purpose" description={`${purpose} · ${maxMinutes}m`}>
              <div className="space-y-6">
                <div>
                  <p className="font-mono text-[11px] uppercase text-[var(--muted)]">
                    Hiring / Assessment Purpose
                  </p>
                  <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {PURPOSE_OPTIONS.map((opt) => {
                      const selected = purpose === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setPurpose(opt.key)}
                          className="rounded-[10px] border p-3.5 text-left transition-colors"
                          style={{
                            backgroundColor: selected ? 'var(--accent-tint)' : 'var(--bg)',
                            borderColor: selected ? 'var(--accent)' : 'var(--border)',
                          }}
                        >
                          <strong className="block text-[14px] text-[var(--text)]">{opt.label}</strong>
                          <span className="mt-1 block text-[12px] text-[var(--muted)]">{opt.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="font-mono text-[11px] uppercase text-[var(--muted)]">
                    Target Screening Duration ({maxMinutes} min)
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {DURATION_PRESETS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setMaxMinutes(mins)}
                        className="rounded-[8px] border px-3 py-1.5 font-mono text-[12px]"
                        style={{
                          backgroundColor: maxMinutes === mins ? 'var(--accent)' : 'var(--bg)',
                          borderColor: maxMinutes === mins ? 'var(--accent)' : 'var(--border)',
                          color: maxMinutes === mins ? '#ffffff' : 'var(--text)',
                        }}
                      >
                        {mins} min
                      </button>
                    ))}
                    <input
                      type="number"
                      min={10}
                      max={60}
                      step={10}
                      value={maxMinutes}
                      onChange={(e) => setMaxMinutes(Math.max(10, Math.min(60, Number(e.target.value) || 20)))}
                      aria-label="Custom minutes"
                      className="h-[34px] w-20 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2 font-mono text-[12px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4 sm:grid-cols-2">
                  <label className="flex items-center gap-2.5 text-[13px]">
                    <input
                      type="checkbox"
                      checked={showTimer}
                      onChange={(e) => setShowTimer(e.target.checked)}
                    />
                    Show live countdown timer to candidate
                  </label>
                  <label className="flex items-center gap-2.5 text-[13px]">
                    <input
                      type="checkbox"
                      checked={autoSubmitTimer}
                      onChange={(e) => setAutoSubmitTimer(e.target.checked)}
                    />
                    Auto-submit &amp; evaluate when timer expires
                  </label>
                </div>
              </div>
            </Step>

            {/* STEP 2: QUALIFICATIONS & EXPERIENCE */}
            <Step title="Qualifications" description={experienceRequired}>
              <div className="space-y-6">
                <div>
                  <p className="font-mono text-[11px] uppercase text-[var(--muted)]">
                    Experience Tier
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {EXPERIENCE_OPTIONS.map((exp) => (
                      <button
                        key={exp}
                        type="button"
                        onClick={() => setExperienceRequired(exp)}
                        className="rounded-[10px] border px-3 py-3 font-mono text-[13px] font-semibold"
                        style={{
                          backgroundColor:
                            experienceRequired === exp ? 'var(--accent-tint)' : 'var(--bg)',
                          borderColor:
                            experienceRequired === exp ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        {exp}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="font-mono text-[11px] uppercase text-[var(--muted)]">
                    Preferred Qualifications (Click to toggle)
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {QUALIFICATION_TAGS.map((tag) => {
                      const active = qualifications.toLowerCase().includes(tag.toLowerCase());
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleQualTag(tag)}
                          className="rounded-full border px-3 py-1 font-mono text-[12px]"
                          style={{
                            backgroundColor: active ? 'var(--accent-tint)' : 'var(--bg)',
                            borderColor: active ? 'var(--accent)' : 'var(--border)',
                          }}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={2}
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    className="mt-3 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[13px]"
                  />
                </div>
              </div>
            </Step>

            {/* STEP 3: CATEGORY, ROLE LIBRARY, SKILLS & JD */}
            <Step title="Role & Skills" description={title.trim() ? title.trim() : category}>
              <div className="space-y-4">
                {fromTemplate && (
                  <div className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] uppercase tracking-wide text-[var(--accent)]">Selected role</p>
                      <p className="mt-1 break-words text-base font-semibold">{title}</p>
                      <p className="text-[13px] text-[var(--muted)]">{category}</p>
                    </div>
                    <button
                      type="button"
                      className="r1-btn-secondary shrink-0"
                      aria-expanded={Boolean(roleDraft)}
                      onClick={() => {
                        setRoleDraft(roleDraft ? null : { title, category });
                      }}
                    >
                      {roleDraft ? 'Cancel' : 'Change'}
                    </button>
                  </div>
                )}

                {(!fromTemplate || roleDraft) && (
                  <div className="space-y-3">
                    <div className="grid items-start gap-2 sm:grid-cols-[1fr_auto_1fr] sm:gap-3">
                      <RoleLibrary category={pickerCategory} title={roleDraft?.title ?? title}
                        onSelect={applyCatalogRole} onPreset={fromTemplate ? undefined : applyQuickPreset} />
                      <span className="self-center text-center font-mono text-[11px] uppercase text-[var(--muted)] sm:mt-6">or</span>
                      <label className="min-w-0 text-sm font-medium">
                        Enter your own role title
                        <input type="text" required={!roleDraft} maxLength={160}
                          value={roleDraft?.title ?? title}
                          onChange={e => {
                            if (roleDraft) setRoleDraft({ ...roleDraft, title: e.target.value });
                            else { setTitle(e.target.value); setPreviewQs([]); }
                          }}
                          placeholder="e.g. Robotics Engineer"
                          className="mt-1.5 block h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm font-normal" />
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex min-w-0 items-center gap-2 text-xs text-[var(--muted)]">
                        Industry
                        <select value={pickerCategory}
                          onChange={e => {
                            if (roleDraft) setRoleDraft({ ...roleDraft, category: e.target.value });
                            else setCategory(e.target.value);
                          }}
                          className="h-9 min-w-0 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-[13px] text-[var(--text)]">
                          {ROLE_CATEGORIES.map(grp => <option key={grp.category}>{grp.category}</option>)}
                        </select>
                      </label>
                      {roleDraft && (
                        <button type="button" className="r1-btn-secondary" disabled={!roleDraft.title.trim()}
                          onClick={() => applyCatalogRole(roleDraft.title.trim(), roleDraft.category)}>
                          Apply role
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                    Evaluated Skills (comma separated)
                  </label>
                  <input
                    type="text"
                    value={skills}
                    onChange={(e) => { setSkills(e.target.value); setPreviewQs([]); }}
                    placeholder="Node.js, PostgreSQL, Redis, System Design"
                    className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-[14px]"
                  />
                  <DraftButton field="skills" title={title} value={skills} active={open && step === 3 && !roleDraft}
                    onChange={text => { setSkills(text); setPreviewQs([]); }} />
                </div>

                <div>
                  <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                    Job Description / Rubric Focus *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={jdText}
                    onChange={(e) => { setJdText(e.target.value); setPreviewQs([]); }}
                    placeholder="Describe technical responsibilities and depth expected..."
                    className="mt-1 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[14px]"
                  />
                  <DraftButton field="description" title={title} value={jdText} active={open && step === 3 && !roleDraft}
                    onChange={text => { setJdText(text); setPreviewQs([]); }} />
                </div>
              </div>
            </Step>

            {/* STEP 4: ASSESSMENT & PROCTORING RULES */}
            <Step title="Rules" description={`${selectedRuleKeys.length} active rules`}>
              <div className="space-y-4">
                <p className="text-[14px] text-[var(--muted)]">
                  Select integrity and evaluation rules displayed to candidates before joining.
                </p>
                <div className="space-y-2.5">
                  {STANDARD_ASSESSMENT_RULES.map((rule) => {
                    const checked = selectedRuleKeys.includes(rule.key);
                    return (
                      <label
                        key={rule.key}
                        className="flex items-center gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-[14px]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedRuleKeys((prev) =>
                              checked ? prev.filter((k) => k !== rule.key) : [...prev, rule.key],
                            )
                          }
                        />
                        <span>{rule.text}</span>
                      </label>
                    );
                  })}
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                    Additional Custom Instructions / Rules
                  </label>
                  <textarea
                    rows={3}
                    value={customRules}
                    onChange={(e) => setCustomRules(e.target.value)}
                    placeholder="e.g. No external monitors or dual laptops permitted."
                    className="mt-1 w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3 text-[13px]"
                  />
                </div>
              </div>
            </Step>

            {/* STEP 5: TOOLS & COMPILER */}
            <Step
              title="Tools & Compiler"
              description={terminalRequired || dsaEnabled ? `${compilerLangs.length} langs enabled` : 'Voice only'}
            >
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="flex items-start gap-2.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4 text-[13px]">
                    <input
                      type="checkbox"
                      checked={terminalRequired}
                      onChange={(e) => setTerminalRequired(e.target.checked)}
                      className="mt-1"
                    />
                    <span>
                      <strong className="block text-[var(--text)]">Live Code Sandbox</strong>
                      <span className="text-[12px] text-[var(--muted)]">
                        Enable server-judged coding &amp; SQL compiler.
                      </span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4 text-[13px]">
                    <input
                      type="checkbox"
                      checked={wordEditorRequired}
                      onChange={(e) => setWordEditorRequired(e.target.checked)}
                      className="mt-1"
                    />
                    <span>
                      <strong className="block text-[var(--text)]">Written Scratchpad</strong>
                      <span className="text-[12px] text-[var(--muted)]">
                        Long-form architecture or essay workspace.
                      </span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4 text-[13px]">
                    <input
                      type="checkbox"
                      checked={resumeRequired}
                      onChange={(e) => setResumeRequired(e.target.checked)}
                      className="mt-1"
                    />
                    <span>
                      <strong className="block text-[var(--text)]">Resume Verification</strong>
                      <span className="text-[12px] text-[var(--muted)]">
                        Cross-examine resume claims live.
                      </span>
                    </span>
                  </label>
                </div>

                {(terminalRequired || dsaEnabled) && (
                  <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4">
                    <p className="font-mono text-[11px] uppercase text-[var(--muted)]">
                      Allowed Compiler Languages
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-3">
                      {COMPILER_LANGUAGE_OPTIONS.map((lang) => {
                        const active = compilerLangs.includes(lang.id);
                        return (
                          <label key={lang.id} className="inline-flex items-center gap-1.5 text-[13px]">
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() =>
                                setCompilerLangs((prev) =>
                                  active ? prev.filter((l) => l !== lang.id) : [...prev, lang.id],
                                )
                              }
                            />
                            {lang.label}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </Step>

            {/* STEP 6: QUESTIONS & CODING / DSA (4 Big Boxes + Drill-Down) */}
            <Step
              title="Questions & DSA"
              description={`${selectedQuestions.length} selected · ${dsaEnabled ? `${selectedProblemIds.length} DSA` : questionMode === 'ai_adaptive' ? 'AI dynamic' : 'Custom'}`}
            >
              <div className="space-y-4">
                {/* Top Live Selected Questions Counter Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    {openQSection !== null && (
                      <button
                        type="button"
                        onClick={() => setOpenQSection(null)}
                        className="inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--text)] transition hover:border-[var(--accent)]"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" /> All 4 Categories
                      </button>
                    )}
                    <span className="font-mono text-[12px] font-semibold text-[var(--text)]">
                      Selected Questions: <span className="text-[var(--accent)]">{selectedQuestions.length}</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <span className="rounded bg-[var(--accent-tint)] px-2 py-0.5 text-[var(--accent)]">
                      AI: {selectedQuestions.filter((q) => q.source === 'ai_dynamic').length}
                    </span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-500">
                      Manual/Bank: {selectedQuestions.filter((q) => q.source === 'custom_bank').length}
                    </span>
                    <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-500">
                      Top Co.: {selectedQuestions.filter((q) => q.source === 'top_companies').length}
                    </span>
                    <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-500">
                      LeetCode: {selectedProblemIds.length}
                    </span>
                  </div>
                </div>

                {/* 4 BIG CATEGORY BOXES (Visible when openQSection === null) */}
                {openQSection === null && (
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    {/* BOX 1: AI DYNAMIC */}
                    <button
                      type="button"
                      onClick={() => {
                        setOpenQSection('ai_dynamic');
                        if (previewQs.length === 0 && !loadingPreview) void runPreview();
                      }}
                      className="group flex flex-col justify-between rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-5 text-left transition hover:border-[var(--accent)] hover:bg-[var(--surface)]"
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <div className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--accent-tint)] text-[var(--accent)]">
                          <Wand2 className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--muted)]">
                          {selectedQuestions.filter((q) => q.source === 'ai_dynamic').length} selected
                        </span>
                      </div>
                      <div className="mt-4">
                        <strong className="block text-[15px] text-[var(--text)]">
                          AI Dynamic Questions
                        </strong>
                        <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
                          Auto-generated role &amp; skill questions by AI. Click to open &amp; tick questions.
                        </p>
                      </div>
                      <div className="mt-4 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[var(--accent)]">
                        Open AI Questions <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </button>

                    {/* BOX 2: MANUAL & CUSTOM BANK */}
                    <button
                      type="button"
                      onClick={() => setOpenQSection('custom_bank')}
                      className="group flex flex-col justify-between rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-5 text-left transition hover:border-emerald-500/60 hover:bg-[var(--surface)]"
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <div className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-emerald-500/15 text-emerald-500">
                          <BookOpen className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--muted)]">
                          {selectedQuestions.filter((q) => q.source === 'custom_bank').length} selected
                        </span>
                      </div>
                      <div className="mt-4">
                        <strong className="block text-[15px] text-[var(--text)]">
                          Manual &amp; Custom Bank
                        </strong>
                        <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
                          Write your own questions or tick from your saved organization question bank.
                        </p>
                      </div>
                      <div className="mt-4 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-500">
                        Open Custom Bank <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </button>

                    {/* BOX 3: TOP COMPANIES QUESTIONS */}
                    <button
                      type="button"
                      onClick={() => setOpenQSection('top_companies')}
                      className="group flex flex-col justify-between rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-5 text-left transition hover:border-amber-500/60 hover:bg-[var(--surface)]"
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <div className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-amber-500/15 text-amber-500">
                          <Building2 className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--muted)]">
                          {selectedQuestions.filter((q) => q.source === 'top_companies').length} selected
                        </span>
                      </div>
                      <div className="mt-4">
                        <strong className="block text-[15px] text-[var(--text)]">
                          Top Companies Questions
                        </strong>
                        <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
                          Curated real prompts from Google, Amazon, Microsoft, Meta, Netflix &amp; more.
                        </p>
                      </div>
                      <div className="mt-4 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-amber-500">
                        Open Top Companies <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </button>

                    {/* BOX 4: LEETCODE QUESTIONS */}
                    <button
                      type="button"
                      onClick={() => setOpenQSection('leetcode')}
                      className="group flex flex-col justify-between rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-5 text-left transition hover:border-sky-500/60 hover:bg-[var(--surface)]"
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <div className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-sky-500/15 text-sky-500">
                          <Code2 className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--muted)]">
                          {selectedProblemIds.length} selected
                        </span>
                      </div>
                      <div className="mt-4">
                        <strong className="block text-[15px] text-[var(--text)]">
                          LeetCode DSA Coding
                        </strong>
                        <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
                          Pick live coding challenges &amp; bug-fix tasks with hidden test cases.
                        </p>
                      </div>
                      <div className="mt-4 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-sky-500">
                        Open LeetCode DSA <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </button>
                  </div>
                )}

                {/* DRILL-DOWN 1: AI DYNAMIC QUESTIONS */}
                {openQSection === 'ai_dynamic' && (
                  <div className="space-y-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                      <div className="flex items-center gap-2">
                        <Wand2 className="h-4 w-4 text-[var(--accent)]" />
                        <strong className="text-[14px]">AI Dynamic Questions</strong>
                      </div>
                      <button
                        type="button"
                        onClick={runPreview}
                        disabled={loadingPreview}
                        className="inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-mono text-[11px] font-medium"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                        {loadingPreview ? 'Generating AI Questions...' : 'Regenerate AI Questions'}
                      </button>
                    </div>
                    <label className="inline-flex items-center gap-2 text-[12px]">
                      <input
                        type="checkbox"
                        checked={questionMode === 'ai_adaptive'}
                        onChange={(e) =>
                          setQuestionMode(e.target.checked ? 'ai_adaptive' : 'custom_questions')
                        }
                      />
                      Enable AI adaptive follow-ups if no fixed questions are selected
                    </label>
                    <div className="max-h-[240px] space-y-1.5 overflow-y-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-2.5">
                      {previewQs.length === 0 && !loadingPreview && (
                        <p className="py-3 text-center text-[12px] text-[var(--muted)]">
                          Click <strong>Regenerate AI Questions</strong> to load AI-generated questions for {title || 'this role'}.
                        </p>
                      )}
                      {previewQs.map((q, idx) => {
                        const qText = (q.question || q.text || '').trim();
                        if (!qText) return null;
                        const uid = `ai_${idx}_${qText.slice(0, 16)}`;
                        const checked = isQuestionSelected(uid, qText, 'ai_dynamic');
                        return (
                          <label
                            key={uid}
                            className="flex cursor-pointer items-start gap-2.5 rounded-[6px] px-2.5 py-2 text-[12px] hover:bg-[var(--bg)]"
                          >
                            <input
                              type="checkbox"
                              className="mt-0.5"
                              checked={checked}
                              onChange={() =>
                                toggleSelectedQuestion({
                                  uid,
                                  source: 'ai_dynamic',
                                  sourceLabel: 'AI Dynamic',
                                  text: qText,
                                  meta: q.skill || q.type || 'AI',
                                })
                              }
                            />
                            <div className="min-w-0 flex-1">
                              <span className="mr-1.5 rounded bg-[var(--accent-tint)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--accent)]">
                                {q.skill || q.type || 'AI Dynamic'}
                              </span>
                              <span>{qText}</span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* DRILL-DOWN 2: MANUAL & CUSTOM QUESTION BANK */}
                {openQSection === 'custom_bank' && (
                  <div className="space-y-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4">
                    <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
                      <BookOpen className="h-4 w-4 text-emerald-500" />
                      <strong className="text-[14px]">Manual &amp; Custom Question Bank</strong>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={newCustomDraft}
                        onChange={(e) => setNewCustomDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addManualCustomQuestion();
                          }
                        }}
                        placeholder="Write your own custom question and click Add..."
                        className="h-[34px] flex-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[12px]"
                      />
                      <button
                        type="button"
                        onClick={addManualCustomQuestion}
                        className="inline-flex h-[34px] items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-[11px] font-semibold"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Question
                      </button>
                    </div>
                    <input
                      type="search"
                      value={qBankFilter}
                      onChange={(e) => setQBankFilter(e.target.value)}
                      placeholder="Filter custom bank questions..."
                      className="h-[32px] w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[12px]"
                    />
                    <div className="max-h-[210px] space-y-1.5 overflow-y-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-2.5">
                      {[...orgCustomQs, ...qBankCatalog]
                        .filter(
                          (q) =>
                            !qBankFilter.trim() ||
                            q.question.toLowerCase().includes(qBankFilter.toLowerCase()) ||
                            (q.skill || '').toLowerCase().includes(qBankFilter.toLowerCase()),
                        )
                        .slice(0, 25)
                        .map((q) => {
                          const uid = `cb_${q.id}`;
                          const checked = isQuestionSelected(uid, q.question, 'custom_bank');
                          return (
                            <label
                              key={uid}
                              className="flex cursor-pointer items-start gap-2.5 rounded-[6px] px-2.5 py-1.5 text-[12px] hover:bg-[var(--bg)]"
                            >
                              <input
                                type="checkbox"
                                className="mt-0.5"
                                checked={checked}
                                onChange={() => {
                                  setQuestionMode('custom_questions');
                                  toggleSelectedQuestion({
                                    uid,
                                    source: 'custom_bank',
                                    sourceLabel: 'Custom Bank',
                                    text: q.question,
                                    meta: q.skill || q.domain || 'Custom Bank',
                                  });
                                }}
                              />
                              <div className="min-w-0 flex-1">
                                <strong className="mr-1.5 font-mono text-[10px] text-emerald-500">
                                  {q.skill || q.domain || 'Bank'}
                                </strong>
                                <span>{q.question}</span>
                              </div>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* DRILL-DOWN 3: TOP COMPANIES QUESTIONS */}
                {openQSection === 'top_companies' && (
                  <div className="space-y-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4">
                    <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
                      <Building2 className="h-4 w-4 text-amber-500" />
                      <strong className="text-[14px]">Top Companies Questions</strong>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['all', ...topCompaniesList].map((comp) => (
                        <button
                          key={comp}
                          type="button"
                          onClick={() => setSelectedCompanyFilter(comp)}
                          className="rounded-full border px-2.5 py-0.5 font-mono text-[11px]"
                          style={{
                            backgroundColor:
                              selectedCompanyFilter === comp ? 'var(--accent)' : 'var(--surface)',
                            borderColor:
                              selectedCompanyFilter === comp ? 'var(--accent)' : 'var(--border)',
                            color: selectedCompanyFilter === comp ? '#ffffff' : 'var(--text)',
                          }}
                        >
                          {comp === 'all' ? 'All Companies' : comp}
                        </button>
                      ))}
                    </div>
                    <input
                      type="search"
                      value={companySearch}
                      onChange={(e) => setCompanySearch(e.target.value)}
                      placeholder="Search Top Companies questions by keyword or skill..."
                      className="h-[32px] w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[12px]"
                    />
                    <div className="max-h-[210px] space-y-1.5 overflow-y-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-2.5">
                      {qBankCatalog
                        .filter((q) => {
                          const matchesComp =
                            selectedCompanyFilter === 'all' ||
                            (q.company || '').toLowerCase() === selectedCompanyFilter.toLowerCase();
                          const matchesSearch =
                            !companySearch.trim() ||
                            q.question.toLowerCase().includes(companySearch.toLowerCase()) ||
                            (q.company || '').toLowerCase().includes(companySearch.toLowerCase()) ||
                            (q.skill || '').toLowerCase().includes(companySearch.toLowerCase());
                          return matchesComp && matchesSearch;
                        })
                        .slice(0, 30)
                        .map((q) => {
                          const uid = `tc_${q.id}`;
                          const checked = isQuestionSelected(uid, q.question, 'top_companies');
                          const compLabel = q.company ? `Top Companies · ${q.company}` : 'Top Companies';
                          return (
                            <label
                              key={uid}
                              className="flex cursor-pointer items-start gap-2.5 rounded-[6px] px-2.5 py-1.5 text-[12px] hover:bg-[var(--bg)]"
                            >
                              <input
                                type="checkbox"
                                className="mt-0.5"
                                checked={checked}
                                onChange={() => {
                                  setQuestionMode('custom_questions');
                                  toggleSelectedQuestion({
                                    uid,
                                    source: 'top_companies',
                                    sourceLabel: compLabel,
                                    text: q.question,
                                    meta: q.skill || q.domain || 'Company Bank',
                                  });
                                }}
                              />
                              <div className="min-w-0 flex-1">
                                <strong className="mr-1.5 font-mono text-[10px] text-amber-500">
                                  {q.company || q.domain || 'Top Co.'}
                                </strong>
                                <span>{q.question}</span>
                              </div>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* DRILL-DOWN 4: LEETCODE DSA QUESTIONS */}
                {openQSection === 'leetcode' && (
                  <div className="space-y-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                      <div className="flex items-center gap-2">
                        <Code2 className="h-4 w-4 text-sky-500" />
                        <strong className="text-[14px]">LeetCode DSA Coding</strong>
                      </div>
                      <button
                        type="button"
                        onClick={handleSyncLeetCode}
                        disabled={syncingLc}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px]"
                      >
                        <CloudDownload className="h-3.5 w-3.5" />
                        {syncingLc ? 'Syncing...' : 'Sync 4,000+ Problems'}
                      </button>
                    </div>
                    <label className="inline-flex items-center gap-2 text-[13px] font-medium">
                      <input
                        type="checkbox"
                        checked={dsaEnabled}
                        onChange={(e) => setDsaEnabled(e.target.checked)}
                      />
                      Enable Live Coding Sandbox for Candidate
                    </label>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div>
                        <label className="block font-mono text-[10px] uppercase text-[var(--muted)]">
                          Task Mode
                        </label>
                        <select
                          value={dsaMode}
                          onChange={(e) => setDsaMode(e.target.value as 'solve' | 'fix_bug')}
                          className="mt-1 h-[34px] w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px]"
                        >
                          <option value="solve">Solve from Scratch</option>
                          <option value="fix_bug">Debug / Fix Bug</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase text-[var(--muted)]">
                          Time Limit (ms)
                        </label>
                        <input
                          type="number"
                          min={200}
                          max={15000}
                          step={100}
                          value={dsaTimeLimit}
                          onChange={(e) => setDsaTimeLimit(Number(e.target.value))}
                          className="mt-1 h-[34px] w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-[12px]"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase text-[var(--muted)]">
                          Memory (MB)
                        </label>
                        <input
                          type="number"
                          min={16}
                          max={1024}
                          step={16}
                          value={dsaMemLimit}
                          onChange={(e) => setDsaMemLimit(Number(e.target.value))}
                          className="mt-1 h-[34px] w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-[12px]"
                        />
                      </div>
                      <label className="flex items-end gap-2 pb-1.5 text-[12px]">
                        <input
                          type="checkbox"
                          checked={dsaBlindMode}
                          onChange={(e) => setDsaBlindMode(e.target.checked)}
                        />
                        Blind hidden judge
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="search"
                        value={lcSearch}
                        onChange={(e) => {
                          setLcSearch(e.target.value);
                          loadCodingCatalog(e.target.value, lcDiff);
                        }}
                        placeholder="Search problems (#146, Two Sum, DP)..."
                        className="h-[34px] flex-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[12px]"
                      />
                      <select
                        value={lcDiff}
                        onChange={(e) => {
                          setLcDiff(e.target.value);
                          loadCodingCatalog(lcSearch, e.target.value);
                        }}
                        className="h-[34px] rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px]"
                      >
                        <option value="">All Difficulty</option>
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                      </select>
                    </div>

                    <div className="max-h-[180px] space-y-1 overflow-y-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-2">
                      {orgProblems.map((cp) => {
                        const checked = selectedProblemIds.includes(cp.id);
                        return (
                          <label
                            key={cp.id}
                            className="flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1 text-[12px] hover:bg-[var(--bg)]"
                          >
                            <span className="inline-flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  toggleSelectedQuestion({
                                    uid: `lc_${cp.id}`,
                                    source: 'leetcode',
                                    sourceLabel: 'LeetCode DSA',
                                    text: `${cp.title} (Org Custom)`,
                                    meta: cp.difficulty,
                                    problemId: cp.id,
                                  })
                                }
                              />
                              <strong>{cp.title}</strong>
                              <span className="font-mono text-[10px] text-[var(--accent)]">
                                Org Custom
                              </span>
                            </span>
                            <span className="font-mono text-[11px] text-[var(--muted)]">
                              {cp.difficulty}
                            </span>
                          </label>
                        );
                      })}
                      {problems.map((p) => {
                        const sid = String(p.id);
                        const checked = selectedProblemIds.includes(sid);
                        const labelText = `#${p.frontend_id || sid} · ${p.title}`;
                        return (
                          <label
                            key={sid}
                            className="flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1 text-[12px] hover:bg-[var(--bg)]"
                          >
                            <span className="inline-flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  toggleSelectedQuestion({
                                    uid: `lc_${sid}`,
                                    source: 'leetcode',
                                    sourceLabel: 'LeetCode DSA',
                                    text: labelText,
                                    meta: p.difficulty,
                                    problemId: sid,
                                  })
                                }
                              />
                              <span>{labelText}</span>
                            </span>
                            <span className="font-mono text-[11px] text-[var(--muted)]">
                              {p.difficulty}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </Step>

            {/* STEP 7: FINAL QUESTIONS REVIEW & CLARIFY */}
            <Step
              title="Final Questions"
              description={`${selectedQuestions.length} question(s) ready`}
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
                  <div>
                    <strong className="block text-[14px]">
                      Final Selected Questions ({selectedQuestions.length})
                    </strong>
                    <span className="text-[12px] text-[var(--muted)]">
                      Verify, edit/clarify wording, see which section each question came from, or delete any question before launch.
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                    <span className="rounded bg-[var(--accent-tint)] px-2 py-0.5 text-[var(--accent)]">
                      AI Dynamic: {selectedQuestions.filter((q) => q.source === 'ai_dynamic').length}
                    </span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-500">
                      Custom Bank: {selectedQuestions.filter((q) => q.source === 'custom_bank').length}
                    </span>
                    <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-500">
                      Top Co.: {selectedQuestions.filter((q) => q.source === 'top_companies').length}
                    </span>
                    <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-500">
                      LeetCode: {selectedQuestions.filter((q) => q.source === 'leetcode').length}
                    </span>
                  </div>
                </div>

                {selectedQuestions.length === 0 ? (
                  <div className="rounded-[10px] border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-6 text-center">
                    <p className="text-[13px] font-medium text-[var(--text)]">
                      No specific questions ticked yet.
                    </p>
                    <p className="mt-1 text-[12px] text-[var(--muted)]">
                      {questionMode === 'ai_adaptive'
                        ? 'AI Adaptive mode is active — AI will dynamically generate questions from your JD & skills, or go back to Step 6 to tick specific questions.'
                        : 'Go back to Step 6 to tick questions from AI Dynamic, Custom Bank, Top Companies, or LeetCode.'}
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
                    {selectedQuestions.map((item, idx) => {
                      const badgeClass =
                        item.source === 'ai_dynamic'
                          ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                          : item.source === 'custom_bank'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : item.source === 'top_companies'
                              ? 'bg-amber-500/15 text-amber-500'
                              : 'bg-sky-500/15 text-sky-500';
                      return (
                        <div
                          key={item.uid}
                          className="flex items-start justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3"
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] font-bold text-[var(--muted)]">
                                Q{idx + 1}
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${badgeClass}`}
                              >
                                {item.sourceLabel}
                              </span>
                              {item.meta && (
                                <span className="font-mono text-[10px] text-[var(--muted)]">
                                  · {item.meta}
                                </span>
                              )}
                            </div>
                            {item.source === 'leetcode' ? (
                              <p className="text-[13px] font-medium text-[var(--text)]">
                                {item.text}
                              </p>
                            ) : (
                              <input
                                type="text"
                                value={item.text}
                                onChange={(e) => updateFinalQuestionText(item.uid, e.target.value)}
                                aria-label={`Edit question ${idx + 1}`}
                                className="w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] text-[var(--text)]"
                              />
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFinalQuestion(item.uid)}
                            title="Delete this question"
                            aria-label={`Delete question ${idx + 1}`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-[7px] border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 font-mono text-[11px] font-medium text-red-400 transition hover:bg-red-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </Step>

            {/* STEP 8: REVIEW & LAUNCH */}
            <Step title="Launch" description={`${maxQuestions} Q · ${maxMinutes}m`}>
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                      Total Interview Questions
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={25}
                      value={maxQuestions}
                      onChange={(e) => setMaxQuestions(Number(e.target.value) || 6)}
                      className="mt-1 h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[14px]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] uppercase text-[var(--muted)]">
                      Duration
                    </label>
                    <div className="mt-1 flex h-[40px] items-center rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[13px]">
                      {maxMinutes} mins · {showTimer ? 'Timed' : 'Untimed'}
                    </div>
                  </div>
                </div>

                <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4 text-[13px]">
                  <p className="font-mono text-[11px] uppercase text-[var(--accent)]">Summary</p>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <span className="text-[var(--muted)]">Role:</span> <strong>{title || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--muted)]">Category:</span> <strong>{category}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--muted)]">Purpose:</span> <strong>{purpose}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--muted)]">Experience:</span>{' '}
                      <strong>{experienceRequired}</strong>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-[var(--muted)]">Skills:</span> {skills || 'Auto-detected from JD'}
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-[var(--muted)]">Coding tasks:</span>{' '}
                      {dsaEnabled && selectedProblemIds.length > 0
                        ? `${selectedProblemIds.join(', ')} (${dsaMode}, ${dsaTimeLimit}ms)`
                        : 'Voice-only screening'}
                    </div>
                  </div>
                </div>

                <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] uppercase text-[var(--muted)]">
                      AI Planned Questions Preview
                    </span>
                    <button
                      type="button"
                      onClick={runPreview}
                      disabled={loadingPreview}
                      className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px]"
                    >
                      <Eye className="h-3 w-3" />
                      {loadingPreview ? 'Generating...' : 'Refresh Preview'}
                    </button>
                  </div>
                  <div className="mt-2.5 space-y-2 text-[13px]">
                    {previewQs.slice(0, 4).map((q, i) => (
                      <div key={i} className="rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                        <span className="font-mono text-[10px] text-[var(--accent)]">
                          Q{i + 1} · {q.skill || q.type || 'Core'}:
                        </span>{' '}
                        {q.question || q.text}
                      </div>
                    ))}
                    {previewQs.length === 0 && !loadingPreview && (
                      <p className="text-[12px] text-[var(--muted)]">
                        Click Refresh Preview to inspect planned questions for this role.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </Step>
          </Stepper>
        </form>
      </div>
    </ModalDialog>
  );
}
