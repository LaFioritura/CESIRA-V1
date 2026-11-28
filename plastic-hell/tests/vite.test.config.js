// Dev server for automated tests: no HMR / no file watching, so source edits never reload a running render.
import base from '../../vite.config.js';
export default { ...base, server: { hmr: false, watch: null } };
