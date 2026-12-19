/* The Learn page's icons, from the design (OBI Learn · Course stacked): 16px line icons. */

type TIconProps = React.SVGProps<SVGSVGElement>;

const LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.13333,
} as const;

export function FreeCoursesIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path
        {...LINE}
        strokeLinejoin="round"
        d="M8 2.533 14.667 5.733 8 8.933 1.333 5.733 8 2.533Z"
      />
      <path
        {...LINE}
        strokeLinecap="round"
        d="M4.133 7.467v3.266c0 1.067 1.734 1.934 3.867 1.934s3.867-.867 3.867-1.934V7.467"
      />
    </svg>
  );
}

export function TeachIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path
        {...LINE}
        d="M3.067 2.667h9.866c.59 0 1.067.477 1.067 1.066v5.534c0 .589-.478 1.066-1.067 1.066H3.067A1.067 1.067 0 0 1 2 9.267V3.733c0-.589.478-1.066 1.067-1.066Z"
      />
      <path
        {...LINE}
        strokeLinecap="round"
        d="M8 10.333v2.8m0 0H5.733m2.267 0h2.267M5.067 5.467h4M5.067 7.6h2.666"
      />
    </svg>
  );
}

export function GlossaryIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path
        {...LINE}
        strokeLinejoin="round"
        d="M8 4.333c-1-1-2.333-1.466-4.667-1.466v8.666c2.334 0 3.667.467 4.667 1.467 1-1 2.333-1.467 4.667-1.467V2.867C10.333 2.867 9 3.333 8 4.333Z"
      />
      <path {...LINE} d="M8 4.333V13" />
    </svg>
  );
}

export function TutorialsIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <circle {...LINE} cx="8" cy="8" r="5.733" />
      <path {...LINE} strokeLinejoin="round" d="M10.2 5.8 8.8 8.8 5.8 10.2 7.2 7.2 10.2 5.8Z" />
    </svg>
  );
}

export function WalkthroughsIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path {...LINE} strokeLinecap="round" d="M1.8 3.2h3M1.8 7h2.4M1.8 10.8h2.4" />
      <path {...LINE} strokeLinejoin="round" d="m6.6 4.4 7.4 3-3.2 1.2-1.3 3.2-2.9-7.4Z" />
    </svg>
  );
}

export function FeaturesIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path
        {...LINE}
        strokeLinejoin="round"
        d="M8 2.267 9.333 6.067 13.133 7.4 9.333 8.733 8 12.533 6.667 8.733 2.867 7.4 6.667 6.067 8 2.267Z"
      />
    </svg>
  );
}

export function LecturesIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <rect {...LINE} x="1.8" y="3" width="12.4" height="8.4" rx="1.1" />
      <path {...LINE} strokeLinejoin="round" d="M6.8 5.4v3.6L9.9 7.2 6.8 5.4Z" />
      <path {...LINE} strokeLinecap="round" d="M5.4 13.4h5.2" />
    </svg>
  );
}

export function LiteratureIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path
        {...LINE}
        strokeLinejoin="round"
        d="M4 1.9h5.4L12.4 4.9v8.2c0 .55-.45 1-1 1H4c-.55 0-1-.45-1-1V2.9c0-.55.45-1 1-1Z"
      />
      <path {...LINE} strokeLinecap="round" d="M9.2 2v3h3M5.4 8h5.2M5.4 10.4h5.2M5.4 5.6h2" />
    </svg>
  );
}

export function ArticlesIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <rect {...LINE} x="1.8" y="2.4" width="12.4" height="11.2" rx="1.1" />
      <path {...LINE} d="M4.2 5h3.6v3.4H4.2z" />
      <path {...LINE} strokeLinecap="round" d="M9.6 5.2h2.2M9.6 7.4h2.2M4.2 10.8h7.6" />
    </svg>
  );
}

export function ConferencesIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <rect {...LINE} x="1.8" y="3" width="12.4" height="10.8" rx="1.1" />
      <path {...LINE} strokeLinecap="round" d="M1.8 6.4h12.4M5.2 1.8v2.4M10.8 1.8v2.4" />
      <path
        {...LINE}
        strokeLinecap="round"
        d="M4.6 9h1.2M7.4 9h1.2M10.2 9h1.2M4.6 11.4h1.2M7.4 11.4h1.2"
      />
    </svg>
  );
}

export function ShowcasesIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path
        {...LINE}
        strokeLinejoin="round"
        d="M8 1.9 9.8 5.6l4.1.6-3 2.9.7 4.1L8 11.3l-3.6 1.9.7-4.1-3-2.9 4.1-.6L8 1.9Z"
      />
    </svg>
  );
}

export function StandardIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path {...LINE} strokeLinejoin="round" d="M8 1.9 13.6 5 8 8.1 2.4 5 8 1.9Z" />
      <path {...LINE} strokeLinejoin="round" d="M2.4 8 8 11.1 13.6 8M2.4 11 8 14.1 13.6 11" />
    </svg>
  );
}

export function WorkflowsIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <rect {...LINE} x="1.8" y="2.2" width="4.6" height="3.6" rx="0.9" />
      <rect {...LINE} x="9.6" y="6.2" width="4.6" height="3.6" rx="0.9" />
      <rect {...LINE} x="1.8" y="10.2" width="4.6" height="3.6" rx="0.9" />
      <path {...LINE} strokeLinecap="round" d="M6.4 4h1.6v8H6.4M8 8h1.6" />
    </svg>
  );
}

export function AllTopicsIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <rect {...LINE} x="2.2" y="2.2" width="4.6" height="4.6" rx="1" />
      <rect {...LINE} x="9.2" y="2.2" width="4.6" height="4.6" rx="1" />
      <rect {...LINE} x="2.2" y="9.2" width="4.6" height="4.6" rx="1" />
      <rect {...LINE} x="9.2" y="9.2" width="4.6" height="4.6" rx="1" />
    </svg>
  );
}

export function AnalysisIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path {...LINE} strokeLinecap="round" strokeLinejoin="round" d="M2.2 2.2v11.6h11.6" />
      <path {...LINE} strokeLinecap="round" d="M5.4 11V8.4M8.4 11V5.2M11.4 11V7" />
    </svg>
  );
}

export function DataIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <ellipse {...LINE} cx="8" cy="3.8" rx="5.2" ry="1.9" />
      <path
        {...LINE}
        d="M2.8 3.8v8.4c0 1.05 2.33 1.9 5.2 1.9s5.2-.85 5.2-1.9V3.8M2.8 8c0 1.05 2.33 1.9 5.2 1.9s5.2-.85 5.2-1.9"
      />
    </svg>
  );
}

export function GenerationIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path
        {...LINE}
        strokeLinejoin="round"
        d="M7 1.8 8.3 5.3l3.5 1.3-3.5 1.3L7 11.4 5.7 7.9 2.2 6.6l3.5-1.3L7 1.8Z"
      />
      <path {...LINE} strokeLinecap="round" d="M12.4 10.2v3.6M10.6 12h3.6" />
    </svg>
  );
}

export function SimulateIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <circle {...LINE} cx="8" cy="8" r="6.1" />
      <path {...LINE} strokeLinejoin="round" d="M6.7 5.5v5l3.9-2.5-3.9-2.5Z" />
    </svg>
  );
}

export function NeuroscienceIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <circle {...LINE} cx="5.8" cy="8" r="2.1" />
      <path
        {...LINE}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4.3 6.5 2.2 4.4M4.3 9.5l-2 2.1M5.8 5.9V2.4M7.9 8h6M11.8 8l1.5-1.7M11.8 8l1.5 1.7"
      />
    </svg>
  );
}

export function ElectrophysiologyIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path
        {...LINE}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M1.6 9.4h3l1.5-6 2.3 10 1.6-5.4h4.4"
      />
    </svg>
  );
}

export function ModellingIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path
        {...LINE}
        strokeLinejoin="round"
        d="M8 1.8 13.4 4.9v6.2L8 14.2l-5.4-3.1V4.9L8 1.8ZM2.6 4.9 8 8l5.4-3.1M8 8v6.2"
      />
    </svg>
  );
}

export function PlatformIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <rect {...LINE} x="1.8" y="2.6" width="12.4" height="10.8" rx="1.4" />
      <path {...LINE} d="M1.8 5.6h12.4" />
      <path {...LINE} strokeLinecap="round" d="M3.9 4.1h.01M5.5 4.1h.01" />
    </svg>
  );
}

export function VirtualLabIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path
        {...LINE}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5.8 1.9h4.4M6.6 1.9v4.3L2.9 12.6a1.1 1.1 0 0 0 .95 1.6h8.3a1.1 1.1 0 0 0 .95-1.6L9.4 6.2V1.9M4.5 9.8h7"
      />
    </svg>
  );
}

export function OtherTopicIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <circle cx="3.6" cy="8" r="1.1" fill="currentColor" />
      <circle cx="8" cy="8" r="1.1" fill="currentColor" />
      <circle cx="12.4" cy="8" r="1.1" fill="currentColor" />
    </svg>
  );
}

export function ChevronLeftIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path
        {...LINE}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10 3.5 5.5 8l4.5 4.5"
      />
    </svg>
  );
}

export function ChevronRightIcon(props: TIconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...props}>
      <path
        {...LINE}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6 3.5 10.5 8 6 12.5"
      />
    </svg>
  );
}
