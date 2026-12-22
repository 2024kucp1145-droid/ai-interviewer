import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { RevealBlock } from '@/components/home/RevealBlock';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'beginner',
    question: 'How do I set up my first interview?',
    answer:
      'Pick a role, edit the suggested questions and choose how long the interview should last. Then send the link to your candidates.',
  },
  {
    id: 'candidate-setup',
    question: 'Do candidates need to download an app or create an account?',
    answer:
      'No. Open the invitation link in a browser and check your audio. You can speak or type your answers.',
  },
  {
    id: 'roles',
    question: 'Which types of jobs work with FlexHire?',
    answer:
      'You can start with a template for customer support, sales, engineering and many other roles, or write your own questions.',
  },
  {
    id: 'followups',
    question: 'Who reviews the interview answers?',
    answer:
      'FlexHire suggests scores and highlights parts of each answer. The hiring team reads the answers and makes the decision.',
  },
  {
    id: 'feedback',
    question: 'Where can I see my interview report?',
    answer:
      'Open My reports with the email you used for the interview. Your AI report and any feedback shared by the hiring team appear there.',
  },
  {
    id: 'sharing',
    question: 'Can I share results with my manager or team?',
    answer:
      'Open the report and create a share link so your team can review the scores and supporting answers.',
  },
  {
    id: 'disconnect',
    question: 'What happens if a candidate’s Wi-Fi drops mid-interview?',
    answer:
      'Reconnect and reopen the original invitation link. If the interview has expired, ask the hiring team for help.',
  },
];

export function FaqSection() {
  const [openId, setOpenId] = useState<string>(FAQ_ITEMS[0].id);
  const reduceMotion = useReducedMotion();

  return (
    <section
      id="faq"
      className="r1-section border-b border-[var(--border)] bg-[var(--bg)]"
      aria-labelledby="faq-heading"
    >
      <div className="r1-container">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          <RevealBlock className="lg:col-span-4">
            <h2
              id="faq-heading"
              className="mt-2.5 font-display text-[38px] leading-[1.06] tracking-[-0.02em] text-[var(--text)] md:text-[44px]"
            >
              Common questions
            </h2>
            <p className="mt-3 max-w-[36ch] text-[16px] leading-[1.6] text-[var(--muted)]">
              A few things you might want to know before you start.
            </p>
          </RevealBlock>

          <RevealBlock className="lg:col-span-8" delayIndex={1}>
            <MagicBentoPanel
              radius={12}
              glowColor="31, 135, 95"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              bodyClassName="divide-y divide-[var(--border)]"
            >
              {FAQ_ITEMS.map((item) => {
                const isOpen = openId === item.id;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      onClick={() => setOpenId(isOpen ? '' : item.id)}
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${item.id}`}
                      className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-[var(--surface-subtle)]"
                    >
                      <span className="text-[16px] leading-[1.4] font-semibold text-[var(--text)]">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[var(--muted)] transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          id={`faq-panel-${item.id}`}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{
                            duration: reduceMotion ? 0 : 0.2,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="overflow-hidden"
                        >
                          <p className="max-w-[65ch] px-6 pb-5 text-[15px] leading-[1.6] text-[var(--muted)]">
                            {item.answer}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </MagicBentoPanel>
          </RevealBlock>
        </div>
      </div>
    </section>
  );
}
