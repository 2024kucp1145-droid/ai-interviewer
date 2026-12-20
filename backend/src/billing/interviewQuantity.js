import offers from './interviewOffers.json' with { type: 'json' };

export function isValidQuantity(quantity) {
  return (
    Number.isSafeInteger(quantity) &&
    quantity > 0 &&
    Number.isSafeInteger(quantity * Math.round(offers[0].totalUsd * 100))
  );
}

export function quoteQuantity(quantity) {
  if (!isValidQuantity(quantity)) {
    throw new Error('Enter a positive whole number of interviews.');
  }
  let cents = 0;
  let remaining = quantity;
  for (let i = offers.length - 1; i >= 0 && remaining > 0; i--) {
    const pack = offers[i];
    cents += Math.floor(remaining / pack.quantity) * Math.round(pack.totalUsd * 100);
    remaining %= pack.quantity;
  }
  return { quantity, totalUsd: cents / 100 };
}
