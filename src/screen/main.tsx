import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './shell/App';
import { EditRoot } from './edit/edit';
import type { Payload } from './payload';
import './shell/index.css';
import { applyTheme, savedTheme } from './parts/theme';
import { setLang } from './data/i18n';

applyTheme(savedTheme());

// Exported HTML embeds the data in <script id="chiken-data" type="application/json"> (src/export/app.ts).
// Edit mode (chiken serve) reads it from the server
const payload = JSON.parse(document.getElementById('chiken-data')?.textContent || 'null') as Payload | null;
// Edit mode shows text before data is read (loading, etc.) in the language the server put in the html lang
setLang(payload?.lang ?? document.documentElement.lang);

// Signal the screenshot tool (tools/dev/shots.ts) waits for. Exported HTML starts with its data, so raise it after the first draw (edit.tsx raises it in edit mode)
if (!__EDIT__) requestAnimationFrame(() => requestAnimationFrame(() => { document.documentElement.dataset.ready = '1'; }));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {__EDIT__ ? <EditRoot>{(p) => <App p={p} />}</EditRoot> : <App p={payload!} />}
  </StrictMode>,
);
