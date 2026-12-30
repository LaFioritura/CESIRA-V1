import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import './ui/styles.css';
import App from './ui/App.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(<App />);

// Offline: once opened, the app is stored on the device and works with no network (production build only).
if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('/plastic-hell/sw.js', { scope: '/plastic-hell/' }).catch(() => {}); });
