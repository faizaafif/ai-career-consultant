// Shared helpers for the root dev scripts.
const path = require('path');

const root = path.resolve(__dirname, '..');

// Load the project-root .env. Variables already set in the environment win.
function loadEnv() {
  try {
    process.loadEnvFile(path.join(root, '.env'));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

function readPort(name, fallback) {
  const raw = process.env[name] || String(fallback);
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error(`${name} in .env must be a port number (1-65535), got "${raw}".`);
    process.exit(1);
  }
  return port;
}

// Ports for the three services (call loadEnv() first).
function ports() {
  return {
    'AI service': readPort('AI_SERVICE_PORT', 8000),
    'Backend': readPort('BACKEND_PORT', 5000),
    'Frontend': readPort('FRONTEND_PORT', 4200)
  };
}

module.exports = { root, loadEnv, ports };
