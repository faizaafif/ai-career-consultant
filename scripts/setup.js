// One-time setup: Python virtualenv + dependencies for all three services,
// and a .env created from .env.example. Safe to re-run.
// Usage (from the project root): npm run setup
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const aiDir = path.join(root, 'ai-service');
const isWindows = process.platform === 'win32';
const venvPython = isWindows
  ? path.join(aiDir, 'venv', 'Scripts', 'python.exe')
  : path.join(aiDir, 'venv', 'bin', 'python');

function run(label, command, args, options = {}) {
  console.log(`\n> ${label}`);
  const opts = { stdio: 'inherit', ...options };
  const result = args.length ? spawnSync(command, args, opts) : spawnSync(command, opts);
  if (result.status !== 0) {
    console.error(`\nSetup failed during: ${label}`);
    process.exit(result.status || 1);
  }
}

function findPython() {
  const candidates = isWindows ? ['python', 'py', 'python3'] : ['python3', 'python'];
  for (const cmd of candidates) {
    const result = spawnSync(cmd, ['--version'], { encoding: 'utf8' });
    if (result.status === 0) {
      return cmd;
    }
  }
  console.error('Python 3 was not found. Install it from https://www.python.org/downloads/ and re-run.');
  process.exit(1);
}

// 1. Python virtualenv and AI service dependencies
if (!fs.existsSync(venvPython)) {
  run('Creating Python virtualenv (ai-service/venv)', findPython(), ['-m', 'venv', 'venv'], { cwd: aiDir });
}
run('Installing AI service dependencies', venvPython, ['-m', 'pip', 'install', '-r', 'requirements.txt'], { cwd: aiDir });

// 2. Node dependencies (backend, frontend).
// A shell is needed to run npm.cmd on Windows; pass the command as one
// string (no args array) since the shell would not escape arguments.
for (const dir of ['backend', 'frontend']) {
  run(`Installing Node dependencies (${dir})`, 'npm install', [], {
    cwd: path.join(root, dir),
    shell: true
  });
}

// 3. .env from the template
const envFile = path.join(root, '.env');
if (!fs.existsSync(envFile)) {
  fs.copyFileSync(path.join(root, '.env.example'), envFile);
  console.log('\nCreated .env from .env.example.');
}

const env = fs.readFileSync(envFile, 'utf8');
// [ \t]* (not \s*) so an empty value can't match text on the next line.
const hasKey = /^GEMINI_API_KEY=[ \t]*[^\s#]/m.test(env);

console.log('\nSetup complete.');
if (!hasKey) {
  console.log('Next: open .env and set GEMINI_API_KEY, then run `npm run dev`.');
} else {
  console.log('Next: run `npm run dev` and open http://localhost:4200');
}
