import React from 'react'; import { createRoot } from 'react-dom/client'; import App from './App.jsx'; import './styles.css';
import { studio } from './store.js';
window.__boucle = studio; window.addEventListener('pagehide', () => studio.saveNow());
createRoot(document.getElementById('root')).render(<App />);
if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/boucle/sw.js', { scope: '/boucle/' }).catch(() => {}));
