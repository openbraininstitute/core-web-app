export default function PauseIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      width="251"
      height="251"
      viewBox="0 0 251 251"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path d="M73 92H178V111H73V92Z" fill="currentColor" />
      <path d="M73 140H178V159H73V140Z" fill="currentColor" />
      <path
        d="M237 125.5C237 63.9202 187.08 14 125.5 14C63.9202 14 14 63.9202 14 125.5C14 187.08 63.9202 237 125.5 237V251C56.1883 251 0 194.812 0 125.5C0 56.1883 56.1883 0 125.5 0C194.812 0 251 56.1883 251 125.5C251 194.812 194.812 251 125.5 251V237C187.08 237 237 187.08 237 125.5Z"
        fill="currentColor"
      />
    </svg>
  );
}
