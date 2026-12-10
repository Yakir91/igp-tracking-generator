import 'leaflet/dist/leaflet.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { dir, lang, t } from './i18n';

// the page in the chosen language: direction, language and title
document.documentElement.lang = lang;
document.documentElement.dir = dir;
document.title = t('מנהל מבחני גישוש');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
