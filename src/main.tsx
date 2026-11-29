import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import payload from 'virtual:chiken-data';
import { App } from './App';
import { EditRoot } from './edit';
import type { Payload } from './types';
import './index.css';
import { applyTheme, savedTheme } from './components/theme';

applyTheme(savedTheme());

// 書き出した HTML はデータを埋め込んである。編集モード（chiken serve）はサーバーから読む
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {__EDIT__ ? <EditRoot>{(p) => <App p={p} />}</EditRoot> : <App p={payload as Payload} />}
  </StrictMode>,
);
