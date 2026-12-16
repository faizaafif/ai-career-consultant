const config = require('./config');
const app = require('./app');

// Express 5 passes listen errors (e.g. port already in use) to this callback.
app.listen(config.port, (error) => {
  if (error) {
    console.error(`Could not start on port ${config.port}: ${error.message}`);
    process.exit(1);
  }
  console.log(`Node server running on http://localhost:${config.port}`);
  console.log(`Forwarding to AI service at ${config.aiServiceUrl}`);
});
