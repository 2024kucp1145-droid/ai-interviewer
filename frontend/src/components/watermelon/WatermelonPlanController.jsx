import React, { useState } from 'react';
import { motion } from 'motion/react';

const MODES = [
  {
    id: 'monthly',
    label: 'Monthly Plans',
    starter: '$49',
    scale: '$149',
    note: 'Cancel anytime · 10 free rounds included',
  },
  {
    id: 'annual',
    label: 'Annual (Save 20%)',
    starter: '$39',
    scale: '$119',
    note: 'Billed yearly · Priority voice AI queue',
  },
  {
    id: 'payg',
    label: 'Pay-As-You-Go',
    starter: '$0.50',
    scale: '$0.38',
    note: 'Non-expiring credits · Zero subscription',
  },
];

export default function WatermelonPlanController() {
  const [selected, setSelected] = useState('monthly');
  const current = MODES.find((m) => m.id === selected) || MODES[0];

  const handleSelect = (mode) => {
    setSelected(mode.id);
    const starterEl = document.getElementById('mpl-price-starter');
    const scaleEl = document.getElementById('mpl-price-scale');
    const starterUnit = document.getElementById('mpl-unit-starter');
    const scaleUnit = document.getElementById('mpl-unit-scale');
    const noteEl = document.getElementById('mpl-pricing-cadence-note');

    const unit = mode.id === 'payg' ? '/ round' : '/ month';
    if (starterEl) starterEl.textContent = mode.starter;
    if (scaleEl) scaleEl.textContent = mode.scale;
    if (starterUnit) starterUnit.textContent = unit;
    if (scaleUnit) scaleUnit.textContent = unit;
    if (noteEl) noteEl.textContent = mode.note;

    if (
      typeof window !== 'undefined' &&
      window.anime &&
      typeof window.anime.animate === 'function'
    ) {
      try {
        window.anime.animate([starterEl, scaleEl].filter(Boolean), {
          scale: [0.92, 1],
          duration: 320,
          ease: 'outBack',
        });
      } catch (_) {}
    }
  };

  return (
    <div className="tw-reset-scope mb-6 flex flex-col items-center gap-2.5">
      <div
        className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-[#3a1306]/15 bg-[#fdf4eb] p-1 shadow-2xs dark:border-[#ffe8d6]/15 dark:bg-[#1a0d07]"
        role="tablist"
        aria-label="Billing cadence toggle"
      >
        {MODES.map((m) => {
          const active = selected === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelect(m)}
              className={`relative rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'text-[#fff8f1] dark:text-[#1a0a04]'
                  : 'text-[#6c4637] hover:text-[#241008] dark:text-[#b99687] dark:hover:text-[#fff8f1]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="watermelon-billing-pill"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="absolute inset-0 rounded-full bg-[#e8551a] shadow-xs dark:bg-[#ff6a2b]"
                />
              )}
              <span className="relative z-10">{m.label}</span>
            </button>
          );
        })}
      </div>
      <div
        id="mpl-pricing-cadence-note"
        className="font-mono text-[11px] font-medium text-[#7c5343] dark:text-[#b99687]"
      >
        {current.note}
      </div>
    </div>
  );
}
