// Dev-server proxy: forwards /api requests from `ng serve` to the backend,
// so the app can call a relative /api URL (no hard-coded host, no CORS in dev).
const path = require('path');

try {
  process.loadEnvFile(path.resolve(__dirname, '../.env'));
} catch (error) {
  if (error.code !== 'ENOENT') {
    throw error;
  }
}

const backendPort = process.env.BACKEND_PORT || 5000;

module.exports = {
  '/api': {
    target: `http://localhost:${backendPort}`,
    secure: false,
    changeOrigin: true
  }
};
