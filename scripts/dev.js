// Starts the AI service, backend and frontend in one terminal, with each
// output line labelled [ai], [api] or [web]. Ctrl+C stops all of them, and
// if one crashes the others are stopped too.
//
// Usage (from the project root):
//   npm run dev                 all three services
//   node scripts/dev.js ai web  only the services named (ai, api, web)
//
// It starts each service's process directly (no npm/npx wrappers), to keep
// memory use down.
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const net = require('net');
const path = require('path');
const readline = require('readline');
const { root, loadEnv, ports } = require('./env');

loadEnv();

const isWindows = process.platform === 'win32';
const port = ports();

const SERVICES = {
  ai: {
    color: 35, // magenta
    port: port['AI service'],
    portSetting: 'AI_SERVICE_PORT',
    cwd: path.join(root, 'ai-service'),
    command: path.join(root, 'ai-service', 'venv', isWindows ? 'Scripts/python.exe' : 'bin/python'),
    args: [
      '-m', 'uvicorn', 'main:app',
      '--port', String(port['AI service']),
      '--reload',
      // Don't watch the thousands of library files inside the virtualenv.
      '--reload-exclude', 'venv'
    ],
    // Python buffers output when it isn't a terminal; flush every line.
    env: { PYTHONUNBUFFERED: '1' }
  },
  api: {
    color: 36, // cyan
    port: port['Backend'],
    portSetting: 'BACKEND_PORT',
    cwd: path.join(root, 'backend'),
    command: process.execPath,
    script: path.join(root, 'backend', 'node_modules', 'nodemon', 'bin', 'nodemon.js'),
    args: ['--watch', 'src', 'src/server.js']
  },
  web: {
    color: 32, // green
    port: port['Frontend'],
    portSetting: 'FRONTEND_PORT',
    cwd: path.join(root, 'frontend'),
    command: process.execPath,
    script: path.join(root, 'frontend', 'node_modules', '@angular', 'cli', 'bin', 'ng.js'),
    args: ['serve', '--port', String(port['Frontend'])]
  }
};

const label = name => `\x1b[${SERVICES[name].color}m[${name}]\x1b[0m `;

function fail(message) {
  console.error(message);
  process.exit(1);
}

// A port is in use if something accepts a connection on it (IPv4 or IPv6).
// Checked up front because on Windows two processes can listen on the same
// port, so a second copy of the app would start silently.
function isListening(portNumber, host) {
  return new Promise(resolve => {
    const socket = net.connect({ port: portNumber, host });
    const done = result => {
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(500, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

async function checkPorts(names) {
  const busy = [];
  for (const name of names) {
    const { port: p, portSetting } = SERVICES[name];
    if ((await isListening(p, '127.0.0.1')) || (await isListening(p, '::1'))) {
      busy.push(`  [${name}] port ${p} is already in use (${portSetting})`);
    }
  }
  if (busy.length) {
    fail(
      'Cannot start: ' + (busy.length === 1 ? 'a port is' : 'some ports are') + ' taken.\n' +
      busy.join('\n') + '\n\n' +
      'Is the app already running in another terminal? Stop it (Ctrl+C there) and try again,\n' +
      'or change the port in .env.'
    );
  }
}

function checkInstalled(names) {
  for (const name of names) {
    const { command, script } = SERVICES[name];
    const needed = script || command;
    if (!fs.existsSync(needed)) {
      fail(`[${name}] not installed (missing ${path.relative(root, needed)}). Run \`npm run setup\` first.`);
    }
  }
}

const children = new Map();
let stopping = false;

// Stop every service, including the processes they started themselves
// (uvicorn's worker, nodemon's server, Angular's esbuild).
function stopAll(exitCode) {
  if (stopping) {
    return;
  }
  stopping = true;
  for (const child of children.values()) {
    if (child.exitCode !== null) {
      continue;
    }
    if (isWindows) {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  }
  process.exit(exitCode);
}

function start(name) {
  const service = SERVICES[name];
  const args = service.script ? [service.script, ...service.args] : service.args;
  const child = spawn(service.command, args, {
    cwd: service.cwd,
    env: { ...process.env, FORCE_COLOR: '1', ...service.env },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  children.set(name, child);

  for (const stream of [child.stdout, child.stderr]) {
    readline.createInterface({ input: stream }).on('line', line => {
      process.stdout.write(label(name) + line + '\n');
    });
  }

  child.on('error', error => {
    console.error(`${label(name)}failed to start: ${error.message}`);
    stopAll(1);
  });

  child.on('exit', code => {
    if (stopping) {
      return;
    }
    // Codes outside 0-255 (e.g. 4294967295 on Windows) mean it was killed.
    const how = code !== null && code >= 0 && code <= 255 ? `exited with code ${code}` : 'was stopped unexpectedly';
    console.error(`${label(name)}${how}. Stopping the other services.`);
    stopAll(code >= 1 && code <= 255 ? code : 1);
  });
}

(async () => {
  const requested = process.argv.slice(2);
  const unknown = requested.filter(name => !SERVICES[name]);
  if (unknown.length) {
    fail(`Unknown service: ${unknown.join(', ')}. Choose from: ${Object.keys(SERVICES).join(', ')}.`);
  }
  const names = requested.length ? requested : Object.keys(SERVICES);

  checkInstalled(names);
  await checkPorts(names);

  process.on('SIGINT', () => stopAll(0));
  process.on('SIGTERM', () => stopAll(0));

  names.forEach(start);

  if (names.includes('web')) {
    console.log(`Starting... the app will be at http://localhost:${port['Frontend']} (Ctrl+C to stop)`);
  }
})();
