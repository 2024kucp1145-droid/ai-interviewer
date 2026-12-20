import { useState } from 'react';
import { BookOpen, CreditCard, FileText, Globe, KeyRound, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  CallChip,
  GlideSelect,
  LatticeLoader,
  PromptBar,
  SquishSwitch,
  StatusMark,
  ThoughtLine,
  VoicePill,
  WakeSlider,
} from '@/components/micro';
import { useRoundOneTheme } from '@/components/micro/useRoundOneTheme';
import { useDashNav } from './navigation';

export function AiInterviewToolsHub({ responsesCount }: { responsesCount: number }) {
  const { navigate } = useDashNav();
  const { isMobile, palette } = useRoundOneTheme();
  const [voiceLog, setVoiceLog] = useState('Click mic to test Alex Voice AI probe');
  const [judgeStatus, setJudgeStatus] = useState<'running' | 'done' | 'error'>('running');
  const [blindMode, setBlindMode] = useState(true);
  const [telemetry, setTelemetry] = useState(true);
  const [threshold, setThreshold] = useState(75);
  const [runtime, setRuntime] = useState('python');
  const [promptMsg, setPromptMsg] = useState('Compose custom follow-up or /probe-complexity');

  const toolLaunchers = [
    {
      title: 'AI Interview Creation Wizard',
      desc: 'Build custom voice + DSA screening rounds with role skills and automated rubrics.',
      icon: Plus,
      cta: 'Launch Wizard',
      onClick: () => (window as any).startInterviewCreationWizard?.(),
    },
    {
      title: '4,111+ LeetCode Question Bank',
      desc: 'Attach blind DSA challenges with verified hidden edge-case test suites.',
      icon: BookOpen,
      cta: 'Browse Bank',
      onClick: () => (window as any).openQuestionBankModal?.(),
    },
    {
      title: `Responses & Scorecards (${responsesCount})`,
      desc: 'Inspect transcript quotes, camera integrity signals, and export PDF dossiers.',
      icon: FileText,
      cta: 'Open Drawer',
      onClick: () => (window as any).openResponsesDrawer?.(),
    },
    {
      title: 'Public Branded Careers Portal',
      desc: 'Copy your organization link so candidates apply and start screening 24/7.',
      icon: Globe,
      cta: 'Open Portal',
      onClick: () => (window as any).openOrgCareersPage?.(),
    },
    {
      title: 'Team & BYOK API Vault',
      desc: 'Manage AES-256-GCM encrypted Gemini / OpenAI / Anthropic provider keys.',
      icon: KeyRound,
      cta: 'Open Vault',
      onClick: () => navigate('/keys'),
    },
    {
      title: 'Usage, Credits & Billing',
      desc: 'Monitor screening balance, Stripe USD / UPI INR top-ups, and invoices.',
      icon: CreditCard,
      cta: 'Open Billing',
      onClick: () => navigate('/metrics'),
    },
  ];

  return (
    <section className="@container min-w-0 px-4 pt-4 pb-8 sm:px-6 sm:pt-7 lg:px-10">
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight sm:text-3xl">
          AI Interview Studio Tools
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          All round builders, voice AI probes, sandbox evaluators, proctoring switches, and vault
          controls in one workspace.
        </p>
      </div>

      {/* Tool Launch Cards */}
      <div className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {toolLaunchers.map((tool) => {
          const Icon = tool.icon;
          return (
            <Card key={tool.title} className="rounded-2xl border p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </div>
                <Button size="sm" variant="outline" className="rounded-xl" onClick={tool.onClick}>
                  {tool.cta}
                </Button>
              </div>
              <h3 className="mt-4 text-base font-semibold">{tool.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{tool.desc}</p>
            </Card>
          );
        })}
      </div>

      {/* Interactive Micro AI-Interview Controls Strip */}
      <div className="mt-6 grid gap-4 @3xl:grid-cols-2">
        <Card className="rounded-2xl border p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold">Live Voice AI &amp; Sandbox Telemetry</h3>
            <StatusMark
              status="done"
              label="Connected"
              color={palette.accent}
              doneColor={palette.success}
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <VoicePill
              mode="toggle"
              reactive="simulated"
              waveform
              showTime
              accentColor={palette.accent}
              iconColor={palette.muted}
              background={palette.chipBg}
              onStart={() => setVoiceLog('Streaming 44.1kHz interview audio...')}
              onStop={({ duration }) =>
                setVoiceLog(`Verified ${(duration / 1000).toFixed(1)}s clip`)
              }
            />
            <CallChip
              icon="terminal"
              name="judge.execute"
              argument={`${runtime}.run`}
              status={judgeStatus}
              showTimer
              color={palette.ink}
              surfaceColor={palette.chipBg}
              progressColor={palette.accent}
              doneColor={palette.success}
              errorColor={palette.danger}
              onRetry={() => setJudgeStatus('running')}
            />
            <LatticeLoader
              status="working"
              label="AST Index Ready"
              color={palette.accent}
              showTimer={false}
            />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{voiceLog}</p>
          <div className="mt-3">
            <PromptBar
              width={isMobile ? 256 : 320}
              placeholder="Send follow-up or /probe-complexity..."
              background={palette.chipBg}
              menuBackground={palette.surface}
              color={palette.ink}
              sparkColor={palette.amber}
              commands={[
                { key: 'probe', name: '/probe-complexity', description: 'Ask Big-O follow-up' },
                { key: 'design', name: '/ask-system-design', description: 'Scale architecture' },
              ]}
              onSend={(txt) => setPromptMsg(`Queued AI follow-up: "${txt || 'probe'}"`)}
            />
            <p className="mt-2 text-xs text-muted-foreground">{promptMsg}</p>
          </div>
          <div className="mt-3">
            <ThoughtLine
              label="Calibrating rubric quotes..."
              doneLabel="Rubric calibrated"
              glyph="sparkle"
              working={false}
              color={palette.ink}
              glyphColor={palette.accent}
            />
          </div>
        </Card>

        <Card className="rounded-2xl border p-5">
          <h3 className="text-base font-semibold">Default Interview Guardrails</h3>
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">Blind Name &amp; School Masking</span>
              <SquishSwitch
                checked={blindMode}
                onChange={setBlindMode}
                trackColor={palette.trackBg}
                trackOnColor={palette.accent}
                thumbColor={palette.ink}
                thumbOnColor="#ffffff"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">Keystroke &amp; Camera Anti-Cheat</span>
              <SquishSwitch
                checked={telemetry}
                onChange={setTelemetry}
                trackColor={palette.trackBg}
                trackOnColor={palette.accent}
                thumbColor={palette.ink}
                thumbOnColor="#ffffff"
              />
            </div>
            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Default Runtime Sandbox
              </div>
              <GlideSelect
                value={runtime}
                onChange={setRuntime}
                accentColor={palette.accent}
                surfaceColor={palette.chipBg}
                highlightColor={palette.subBg}
                textColor={palette.ink}
                options={[
                  { value: 'python', label: 'Python 3.12', tag: 'DSA' },
                  { value: 'cpp', label: 'C++ 20 GCC', tag: 'Fast' },
                  { value: 'node', label: 'Node.js 22', tag: 'Web' },
                  { value: 'sql', label: 'PostgreSQL 16', tag: 'SQL' },
                ]}
              />
            </div>
            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Auto-Shortlist Threshold ({Math.round(threshold)}%)
              </div>
              <WakeSlider
                value={threshold}
                onChange={setThreshold}
                min={40}
                max={98}
                bars={24}
                fillColor={palette.accent}
                trackColor={palette.trackBg}
                crestColor={palette.amber}
                showValue
                formatValue={(v) => `${Math.round(v)}%`}
              />
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
