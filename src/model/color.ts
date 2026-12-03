// Color steps. --s1 to --s9 are set in index.css and picked here by number.

export const col = (ci: number) => `var(--s${(ci % 9) + 1})`;
