import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initMetrics } from './performance/performanceMetrics';
import './styles.css';

initMetrics();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
