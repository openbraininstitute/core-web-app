import type { SVGProps } from 'react';

type ChevronDownIconProps = SVGProps<SVGSVGElement>;

export default function ChevronDownIcon({ className }: ChevronDownIconProps) {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      className={className}
    >
      <path
        d="M2 4L6 8L10 4"
        stroke="#666"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
