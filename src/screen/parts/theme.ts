// Reads and writes the display colors (follow the OS, light, dark). The browser remembers the choice.

export type Theme = 'auto' | 'light' | 'dark';
const KEY = 'chiken.theme';

export function applyTheme(t: Theme) {
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
}

export function savedTheme(): Theme {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'auto';
}

export function saveTheme(t: Theme) {
  localStorage.setItem(KEY, t);
  applyTheme(t);
}

export function isDark(): boolean {
  const t = document.documentElement.getAttribute('data-theme');
  return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
}
