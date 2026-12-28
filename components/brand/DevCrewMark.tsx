type DevCrewMarkProps = {
  className?: string;
};

export function DevCrewMark({ className = "h-6 w-6" }: DevCrewMarkProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M10 7h13.5a17 17 0 1 1 0 34H10V7Z"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <rect x="17" y="15" width="7" height="7" rx="2" fill="currentColor" />
      <rect x="25" y="20.5" width="7" height="7" rx="2" fill="#16a34a" />
      <rect x="17" y="26" width="7" height="7" rx="2" fill="currentColor" />
    </svg>
  );
}
