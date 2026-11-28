import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/instrument-sans';
import './styles/tokens.css';
import './styles/base.css';
import { App } from './app/App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { initAuth } from './services/auth';
import { installGlobalErrorHandlers } from './services/telemetry';
import { enableCrossTabSync } from './store/appStore';

installGlobalErrorHandlers();
enableCrossTabSync();
initAuth();

const root = document.getElementById('root');
if (!root) throw new Error('No se encontró el elemento #root');

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
