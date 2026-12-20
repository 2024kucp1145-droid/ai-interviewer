import type { SVGProps } from 'react';

export function FlexHireIcon({ className = 'h-7 w-7', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 72 72"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <rect x="4" y="4" width="15" height="64" rx="4" fill="currentColor" />
      <rect x="4" y="4" width="48" height="15" rx="4" fill="currentColor" />
      <path d="M24 31 H57 C63 31 67 35 67 41 V68 H52 V45 H24 Z" fill="var(--accent)" />
      <circle cx="59" cy="14" r="7.5" fill="var(--accent)" />
    </svg>
  );
}
