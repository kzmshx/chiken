// The display color switch. Three choices: follow the OS, light, dark. The browser remembers the choice.

import { useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { cx } from '../parts/ui';
import { savedTheme, saveTheme, type Theme } from '../parts/theme';
import { L } from '../data/i18n';
import { Tip } from '../controls/controls';

const OPTIONS: { v: Theme; icon: typeof Sun }[] = [
  { v: 'auto', icon: Monitor },
  { v: 'light', icon: Sun },
  { v: 'dark', icon: Moon },
];

export function ThemeSwitch() {
  const [t, setT] = useState<Theme>(savedTheme);
  const pick = (v: Theme) => { setT(v); saveTheme(v); };
  return (
    <div role="group" aria-label={L.theme.label} className="inline-flex gap-0.5 rounded-lg border border-hair bg-sunken p-0.5">
      {OPTIONS.map(({ v, icon: Icon }) => (
        <Tip key={v} text={L.theme[v]}><button
          type="button"
          aria-label={L.theme[v]}
          aria-pressed={t === v}
          onClick={() => pick(v)}
          className={cx('grid size-6 place-items-center rounded-md transition-colors', t === v ? 'bg-surface text-ink shadow-[0_0_0_1px_var(--ring)]' : 'text-ink2 hover:text-ink')}
        >
          <Icon size={14} strokeWidth={2} />
        </button></Tip>
      ))}
    </div>
  );
}
