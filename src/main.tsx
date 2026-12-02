import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { EditRoot } from './edit';
import type { Payload } from '../schema/types';
import './index.css';
import { applyTheme, savedTheme } from './components/theme';
import { setLang } from './model/i18n';

applyTheme(savedTheme());

// 書き出した HTML は、データを <script id="chiken-data" type="application/json"> に埋め込んである（node/export/app.ts）。
// 編集モード（chiken serve）はサーバーから読む
const payload = JSON.parse(document.getElementById('chiken-data')?.textContent || 'null') as Payload | null;
// 編集モードはデータを読む前の文（読み込み中など）を、サーバーが html の lang に入れた言葉で出す
setLang(payload?.lang ?? document.documentElement.lang);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {__EDIT__ ? <EditRoot>{(p) => <App p={p} />}</EditRoot> : <App p={payload!} />}
  </StrictMode>,
);
