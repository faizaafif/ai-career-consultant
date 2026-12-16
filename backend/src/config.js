const path = require('path');

// Load settings from the project-root .env (shared by all three services).
// Variables already set in the environment take precedence.
try {
  process.loadEnvFile(path.resolve(__dirname, '../../.env'));
} catch (error) {
  if (error.code !== 'ENOENT') {
    throw error;
  }
}

const aiServicePort = process.env.AI_SERVICE_PORT || 8000;

module.exports = {
  port: Number(process.env.BACKEND_PORT || 5000),

  // Where the backend reaches the Python AI service.
  aiServiceUrl: (process.env.AI_SERVICE_URL || `http://localhost:${aiServicePort}`)
    .replace(/\/+$/, ''),

  // Browser origins allowed to call the API directly (comma-separated).
  // In development the Angular dev server proxies /api, so this only matters
  // when the frontend is hosted on a different origin.
  corsOrigins: (process.env.CORS_ORIGIN || `http://localhost:${process.env.FRONTEND_PORT || 4200}`)
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
};
