// 表示の色の切り替え。OS に合わせる・ライト・ダークの 3 つ。選んだものはブラウザに覚えさせる。

import { useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { cx } from './ui';
import { savedTheme, saveTheme, type Theme } from './theme';

const OPTIONS: { v: Theme; label: string; icon: typeof Sun }[] = [
  { v: 'auto', label: 'OS の設定に合わせる', icon: Monitor },
  { v: 'light', label: 'ライト', icon: Sun },
  { v: 'dark', label: 'ダーク', icon: Moon },
];

export function ThemeSwitch() {
  const [t, setT] = useState<Theme>(savedTheme);
  const pick = (v: Theme) => { setT(v); saveTheme(v); };
  return (
    <div role="group" aria-label="表示の色" className="inline-flex gap-0.5 rounded-lg border border-hair bg-sunken p-0.5">
      {OPTIONS.map(({ v, label, icon: Icon }) => (
        <button
          key={v}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={t === v}
          onClick={() => pick(v)}
          className={cx('grid size-6 place-items-center rounded-md transition-colors', t === v ? 'bg-surface text-ink shadow-[0_0_0_1px_var(--ring)]' : 'text-ink2 hover:text-ink')}
        >
          <Icon size={14} strokeWidth={2} />
        </button>
      ))}
    </div>
  );
}
