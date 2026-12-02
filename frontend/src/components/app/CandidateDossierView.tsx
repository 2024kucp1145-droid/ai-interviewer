import { CheckCircle2, Clock, Code2, Quote, ShieldAlert, ShieldCheck } from 'lucide-react';

export interface DossierEvidenceItem {
  quote?: string;
  turn?: number;
}

export interface DossierReportSkill {
  skill?: string;
  name?: string;
  score?: number;
  max_score?: number;
  evidence?: string | DossierEvidenceItem | Array<string | DossierEvidenceItem>;
  quote?: string;
  notes?: string;
  gaps?: string[];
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
  skills?: DossierReportSkill[];
  dimensions?: Record<string, number>;
}

function normalizeEvidenceList(item: DossierReportSkill): Array<{ quote: string; turn?: number }> {
  const out: Array<{ quote: string; turn?: number }> = [];
  const raw = item.evidence ?? item.quote ?? item.notes;
  if (!raw) return out;
  const list = Array.isArray(raw) ? raw : [raw];
  for (const entry of list) {
    if (typeof entry === 'string' && entry.trim()) {
      out.push({ quote: entry.trim() });
    } else if (entry && typeof entry === 'object' && 'quote' in entry && entry.quote) {
      out.push({
        quote: String(entry.quote).trim(),
        turn: typeof entry.turn === 'number' ? entry.turn : undefined,
      });
    }
  }
  return out;
}

export interface DossierTurn {
  idx?: number;
  role: string;
  text: string;
  skill?: string;
  level?: string;
  created_at?: string;
}

export interface DossierInterview {
  id: string;
  job_title?: string;
  company_name?: string;
  candidate_name?: string;
  candidate_email?: string;
  candidate_phone?: string;
  state?: string;
  started_at?: string;
  ended_at?: string;
  proctor_warnings?: number;
  disqualified_reason?: string | null;
  dsa_result?: {
    problemTitle?: string;
    lang?: string;
    verdict?: string;
    passedCount?: number;
    totalCount?: number;
    runtimeMs?: number;
    code?: string;
  } | null;
}

interface CandidateDossierViewProps {
  interview: DossierInterview;
  report: DossierReportData | null;
  turns: DossierTurn[];
  hidePii?: boolean;
}

function verdictStyle(verdict: string | undefined): { color: string; bg: string } {
  const v = (verdict || '').toLowerCase();
  if (v.includes('strong') || v.includes('select') || v.includes('recommend') || v.includes('advance')) {
    return { color: 'var(--status-green-text)', bg: 'var(--status-green-bg)' };
  }
  if (v.includes('border') || v.includes('hold') || v.includes('maybe')) {
    return { color: 'var(--status-amber-text)', bg: 'var(--status-amber-bg)' };
  }
  if (v.includes('reject') || v.includes('disqual') || v.includes('no')) {
    return { color: 'var(--status-red-text)', bg: 'var(--status-red-bg)' };
  }
  return { color: 'var(--muted)', bg: 'var(--surface-subtle)' };
}

export function CandidateDossierView({
  interview,
  report,
  turns,
  hidePii = false,
}: CandidateDossierViewProps) {
  const overallScore =
    typeof report?.overall_score === 'number' ? Math.round(report.overall_score) : null;
  const verdictLabel =
    report?.recommendation ||
    report?.candidate_verdict ||
    (interview.state === 'disqualified' ? 'DISQUALIFIED' : 'PENDING REVIEW');
  const badgeStyle = verdictStyle(verdictLabel);

  const skillEntries: DossierReportSkill[] =
    Array.isArray(report?.skills) && report.skills.length > 0
      ? report.skills
      : report?.dimensions
        ? Object.entries(report.dimensions).map(([k, val]) => ({
            skill: k,
            score: Number(val),
            max_score: 100,
          }))
        : [];

  return (
    <div className="overflow-hidden rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface)]">
      {/* Docket Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.08em]"
        style={{ backgroundColor: 'var(--code-surface)', color: 'var(--code-muted)' }}
      >
        <span>Evaluation Dossier · {(interview.id || '').slice(0, 14)}</span>
        <span className="inline-flex items-center gap-3">
          {interview.company_name && <span>{interview.company_name}</span>}
          {interview.ended_at && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {new Date(interview.ended_at).toLocaleDateString()}
            </span>
          )}
        </span>
      </div>

      {/* Candidate Identity Bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-[32px] leading-none text-[var(--text)]">
            {interview.candidate_name || 'Candidate'}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[12px] text-[var(--muted)]">
            {interview.job_title && <span>{interview.job_title}</span>}
            {!hidePii && interview.candidate_email && <span>· {interview.candidate_email}</span>}
            {hidePii && <span>· PII masked</span>}
          </div>
        </div>

        <div className="flex items-center gap-4">
          {overallScore !== null && (
            <div className="text-left sm:text-right">
              <span className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--muted)]">
                Score
              </span>
              <span className="font-display text-[36px] leading-none text-[var(--text)] tabular-nums">
                {overallScore}
                <span className="font-mono text-[14px] text-[var(--muted)]"> / 100</span>
              </span>
            </div>
          )}
          <span
            className="inline-flex items-center rounded-full px-3.5 py-1.5 font-mono text-[12px] font-semibold uppercase tracking-[0.05em]"
            style={{ color: badgeStyle.color, backgroundColor: badgeStyle.bg }}
          >
            {verdictLabel}
          </span>
        </div>
      </div>

      {/* Body Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Summary & Dimensions */}
        <div className="border-b border-[var(--border)] p-6 lg:col-span-6 lg:border-r lg:border-b-0">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
            Evaluation Summary
          </h3>
          <p className="mt-3 text-[15px] leading-[1.65] text-[var(--text)]">
            {report?.overall_summary ||
              report?.summary ||
              report?.hiring_clarification ||
              'Automated AI rubric evaluation completed cleanly.'}
          </p>

          {skillEntries.length > 0 && (
            <div className="mt-6 space-y-4">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
                Rubric Dimensions
              </h3>
              {skillEntries.map((item, idx) => {
                const rawScore = Number(item.score ?? 0);
                const maxVal =
                  item.max_score || (rawScore <= 5 ? 5 : rawScore <= 10 ? 10 : 100);
                const pct = Math.min(100, Math.max(0, Math.round((rawScore / maxVal) * 100)));
                const quotes = normalizeEvidenceList(item);
                return (
                  <div key={`${item.skill || item.name || idx}`}>
                    <div className="mb-1.5 flex items-center justify-between text-[14px]">
                      <span className="font-semibold text-[var(--text)]">
                        {item.skill || item.name || `Dimension ${idx + 1}`}
                      </span>
                      <span className="font-mono text-[13px] font-semibold text-[var(--text)] tabular-nums">
                        {rawScore}
                        {maxVal <= 10 ? ` / ${maxVal}` : '%'}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                      />
                    </div>
                    {quotes.map((ev, qIdx) => (
                      <p
                        key={qIdx}
                        className="mt-1.5 flex items-start gap-1.5 font-mono text-[12px] text-[var(--muted)]"
                      >
                        <Quote className="mt-0.5 h-3 w-3 shrink-0 text-[var(--accent)]" />
                        <span>
                          &ldquo;{ev.quote}&rdquo;
                          {ev.turn ? ` (Turn ${ev.turn})` : ''}
                        </span>
                      </p>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          {/* Code & Integrity Verification */}
          <div className="mt-6 space-y-3 border-t border-[var(--border)] pt-5">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
              Code &amp; Integrity Checks
            </h3>
            <div className="divide-y divide-[var(--border)] rounded-[8px] border border-[var(--border)] bg-[var(--bg)] text-[13px]">
              {interview.dsa_result && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {interview.dsa_result.problemTitle || 'Coding Exercise'} (
                    {interview.dsa_result.lang})
                  </span>
                  <span
                    className="font-mono font-semibold"
                    style={{
                      color:
                        interview.dsa_result.verdict === 'ACCEPTED'
                          ? 'var(--status-green-text)'
                          : 'var(--status-amber-text)',
                    }}
                  >
                    {interview.dsa_result.passedCount ?? 0}/{interview.dsa_result.totalCount ?? 0}{' '}
                    passed
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <span className="text-[var(--muted)]">Integrity warnings</span>
                <span
                  className="inline-flex items-center gap-1.5 font-mono font-semibold"
                  style={{
                    color:
                      (interview.proctor_warnings || 0) === 0
                        ? 'var(--status-green-text)'
                        : 'var(--status-amber-text)',
                  }}
                >
                  {(interview.proctor_warnings || 0) === 0 ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {interview.proctor_warnings || 0} flagged
                </span>
              </div>
              {interview.disqualified_reason && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <span className="text-[var(--muted)]">Disqualification</span>
                  <span
                    className="inline-flex items-center gap-1.5 font-mono font-semibold"
                    style={{ color: 'var(--status-red-text)' }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {interview.disqualified_reason}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Verbatim Interview Transcript */}
        <div className="p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
              Interview Transcript ({turns.length} turns)
            </h3>
          </div>

          <div className="mt-4 max-h-[540px] space-y-3 overflow-y-auto pr-1">
            {turns.length === 0 ? (
              <p className="text-[14px] text-[var(--muted)]">
                No transcript turns recorded for this session yet.
              </p>
            ) : (
              turns.map((turn, idx) => {
                const isCandidate = turn.role === 'candidate' || turn.role === 'user';
                return (
                  <div
                    key={`${turn.idx ?? idx}`}
                    className="rounded-[8px] border border-[var(--border)] p-3.5"
                    style={{
                      backgroundColor: isCandidate ? 'var(--bg)' : 'var(--surface-subtle)',
                    }}
                  >
                    <div className="mb-1 flex items-center justify-between font-mono text-[11px] text-[var(--muted)]">
                      <span className="font-semibold text-[var(--text)]">
                        {isCandidate ? interview.candidate_name || 'Candidate' : 'RoundOne AI'}
                      </span>
                      <span>
                        Turn {turn.idx ?? idx + 1}
                        {turn.skill ? ` · ${turn.skill}` : ''}
                      </span>
                    </div>
                    <p className="text-[14px] leading-[1.6] text-[var(--text)]">{turn.text}</p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
