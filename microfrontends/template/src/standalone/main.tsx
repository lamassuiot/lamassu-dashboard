import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
// Dev only: in the dashboard these CSS variables come from the shell.
import '@lamassuiot/mfe-sdk/tokens.css';
import './standalone.css';
import definition from '../module';
import manifest from '../../module.json';
import { createMockShell } from './mock-shell';

const { Root } = definition;
const shell = createMockShell(manifest.basePath);

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Routes>
      {/* p-4 md:p-6: the shell's content-area padding, which page layouts (BreadcrumbPage) expect. */}
      <Route path={`${manifest.basePath}/*`} element={<main className="p-4 md:p-6"><Root shell={shell} /></main>} />
      <Route path="*" element={<Navigate to={manifest.basePath} replace />} />
    </Routes>
  </BrowserRouter>,
);
