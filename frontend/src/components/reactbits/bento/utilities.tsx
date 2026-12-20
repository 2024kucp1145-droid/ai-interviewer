export const finite = (animation: Animation): boolean => {
  const timing = animation.effect?.getTiming?.();
  return timing ? timing.iterations !== Infinity : false;
};

export const nameOf = (animation: Animation): string =>
  (animation as unknown as { animationName?: string }).animationName || '';
