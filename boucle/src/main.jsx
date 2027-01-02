import React from 'react'; import { createRoot } from 'react-dom/client'; import App from './App.jsx'; import './styles.css';
import { studio } from './store.js';
window.__boucle = studio; window.addEventListener('pagehide', () => studio.saveNow());
window.addEventListener('beforeunload', (e) => { const s = studio.get(); if (s.rec || s.takes.some((t) => !t.saved)) e.preventDefault(); }); // a take not yet saved lives only on this page
createRoot(document.getElementById('root')).render(<App />);
if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/boucle/sw.js', { scope: '/boucle/' }).catch(() => {}));
