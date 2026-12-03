// The chiken logo (used inside the screen). Written by tools/dev/logo.mjs. Do not edit by hand (docs/logo.md)
// Follows the screen color switch: the base in the text color (--ink), the problem dots and lines in the surface color (--surface)

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="block">
      <rect width="64" height="64" rx="14.3" fill="var(--ink)" />
      <path d="M17.7 20.9 L32 38.6 L46.3 20.9" fill="none" stroke="var(--surface)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="17.7" cy="20.9" r="5.5" fill="#4b8bf5" />
      <circle cx="46.3" cy="20.9" r="5.5" fill="#f2994a" />
      <circle cx="32" cy="38.6" r="8.9" fill="var(--surface)" />
    </svg>
  );
}
