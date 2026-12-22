import { useState } from 'react';
import { ArrowRight, Minus, Plus } from 'lucide-react';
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

  const [single, ...packs] = offers;
  return (
    <div className="fh-offers">
      <section className="fh-quantity" aria-label="Custom quantity">
        <div>
          <h3>Choose a quantity</h3>
          <p>
            {dollars(single.totalUsd)} each · Pack rates start at {packs[0].quantity}
          </p>
        </div>
        <div className="fh-stepper">
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={valid && quantity <= 1}
            onClick={() => setInput(String(Math.max(1, (valid ? quantity : 1) - 1)))}
          >
            <Minus aria-hidden="true" />
          </button>
          <input
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            aria-label="Interview quantity"
            value={input}
            aria-invalid={!valid}
            onChange={(event) => setInput(event.target.value)}
          />
          <button
            type="button"
            aria-label="Increase quantity"
            onClick={() => setInput(String((valid ? quantity : 0) + 1))}
          >
            <Plus aria-hidden="true" />
          </button>
        </div>
        <output aria-live="polite">{custom ? dollars(custom.totalUsd) : 'Enter quantity'}</output>
        <button
          type="button"
          disabled={!custom}
          className="r1-btn-primary"
          onClick={() => custom && onChoose(custom)}
        >
          {custom ? (
            <>
              Buy {quantity.toLocaleString('en-US')} {quantity === 1 ? 'interview' : 'interviews'}{' '}
              <ArrowRight aria-hidden="true" />
            </>
          ) : (
            'Enter a whole number above zero'
          )}
        </button>
      </section>
      <div className="fh-pack-list">
        <div className="fh-pack-row fh-pack-labels" aria-hidden="true">
          <span>Interview pack</span>
          <span>Per interview</span>
          <span>Savings</span>
          <span>Pack total</span>
        </div>
        {packs.map((pack) => {
          const count = pack.quantity.toLocaleString('en-US');
          const regular = single.totalUsd * pack.quantity;
          const savings = regular - pack.totalUsd;
          return (
            <article className="fh-pack-row" key={pack.quantity}>
              <h3>{count} interviews</h3>
              <p>
                {dollars(pack.totalUsd / pack.quantity)} <span className="fh-each">each</span>
              </p>
              <p className="fh-saving">
                Save {dollars(savings)} <span>({Math.round((savings / regular) * 100)}%)</span>
              </p>
              <div className="fh-pack-price">
                <del aria-label="Individual price total">{dollars(regular)}</del>{' '}
                <strong>{dollars(pack.totalUsd)}</strong>
              </div>
              <button
                type="button"
                className="r1-btn-secondary"
                aria-label={'Choose ' + count + ' interviews'}
                onClick={() => onChoose(pack)}
              >
                Choose pack <ArrowRight aria-hidden="true" />
              </button>
            </article>
          );
        })}
      </div>
      <p className="fh-pack-terms">
        Each credit covers one completed interview by voice or text. Pay-as-you-go credits never
        expire.
      </p>
    </div>
  );
}
