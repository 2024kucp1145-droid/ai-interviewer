import MagicBento from '@/components/reactbits/MagicBento';
import { useState } from 'react';
import {
  isValidQuantity,
  quoteQuantity,
} from '../../../../backend/src/billing/interviewQuantity.js';
import offers from '../../../../backend/src/billing/interviewOffers.json';

export type InterviewOffer = (typeof offers)[number];
export const dollars = (amount: number) =>
  amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export function InterviewOffers({ onChoose }: { onChoose: (offer: InterviewOffer) => void }) {
  const [input, setInput] = useState('1');
  const quantity = Number(input);
  const valid = /^\d+$/.test(input) && isValidQuantity(quantity);
  const custom = valid ? quoteQuantity(quantity) : null;

  return (
    <MagicBento
      className="mt-6 r1-pricing-offers"
      columns={3}
      minCellWidth={275}
      gap={20}
      radius={12}
      rowHeight={220}
      autoHeight
      interactive
      enableTilt
      enableSpotlight
      enableBorderGlow
      intro={false}
      textAutoHide={false}
      items={offers.map((offer) => {
        const single = offer.quantity === 1;
        const selected = single ? custom : offer;
        const regularPrice = (selected?.quantity ?? 0) * offers[0].totalUsd;
        return {
          id: offer.quantity,
          content: (
            <article className="flex flex-1 flex-col p-3 md:p-4">
              <h3 className="text-lg font-semibold">
                {single
                  ? 'Choose your quantity'
                  : `${offer.quantity.toLocaleString('en-IN')}-interview pack`}
              </h3>
              <div className="mt-6 flex flex-wrap items-baseline gap-3">
                <strong aria-live="polite" className="text-4xl tracking-tight">
                  {selected ? dollars(selected.totalUsd) : '—'}
                </strong>
                {!single && (
                  <del
                    aria-label={`Cost of ${offer.quantity} single interviews`}
                    className="text-xl text-[var(--muted)]"
                  >
                    {dollars(regularPrice)}
                  </del>
                )}
              </div>
              <p className="mt-2 flex-1 text-sm text-[var(--muted)]">
                {single
                  ? `${dollars(offers[0].totalUsd)} per single interview. Pack savings apply automatically.`
                  : `${dollars(offer.totalUsd / offer.quantity)} per interview · Save ${dollars(regularPrice - offer.totalUsd)} compared with buying individually.`}
              </p>
              {single && (
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={!valid || quantity <= 1}
                    onClick={() => setInput(String(quantity - 1))}
                    className="h-10 w-10 rounded-lg border border-[var(--border)] disabled:opacity-40"
                  >
                    −
                  </button>
                  <input
                    aria-label="Interview quantity"
                    type="text"
                    inputMode="numeric"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    aria-invalid={!valid}
                    className="h-10 w-24 rounded-lg border border-[var(--border)] bg-[var(--bg)] text-center"
                  />
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={valid && !isValidQuantity(quantity + 1)}
                    onClick={() => setInput(String(valid ? quantity + 1 : 1))}
                    className="h-10 w-10 rounded-lg border border-[var(--border)]"
                  >
                    +
                  </button>
                </div>
              )}
              {single && !valid && <p className="mt-2 text-sm">Enter a positive whole number.</p>}
              <button
                type="button"
                disabled={!selected}
                onClick={() => selected && onChoose(selected)}
                className="mt-7 self-start rounded-lg border border-[var(--accent)] px-4 py-2 font-semibold text-[var(--accent)] hover:bg-[var(--bg)]"
              >
                {single
                  ? selected
                    ? `Buy ${quantity.toLocaleString()} interview${quantity === 1 ? '' : 's'}`
                    : 'Choose quantity'
                  : `Choose ${offer.quantity.toLocaleString('en-IN')} interviews`}
              </button>
            </article>
          ),
        };
      })}
    />
  );
}
