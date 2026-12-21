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
      minCellWidth={260}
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
                  ? 'Custom quantity'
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
                  ? `${dollars(offers[0].totalUsd)} per interview. Pack discounts apply automatically.`
                  : `${dollars(offer.totalUsd / offer.quantity)} per interview · Save ${dollars(regularPrice - offer.totalUsd)}.`}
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
                    aria-invalid={!valid}
                    aria-describedby={valid ? undefined : 'quantity-error'}
                    type="text"
                    inputMode="numeric"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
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
              {single && !valid && (
                <p id="quantity-error" role="alert" className="mt-2 text-sm">
                  Enter a whole number of interviews, starting at 1.
                </p>
              )}
              <button
                type="button"
                disabled={!selected}
                onClick={() => selected && onChoose(selected)}
                className="r1-btn-secondary w-full mt-6 disabled:opacity-50"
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
