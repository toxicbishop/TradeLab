import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();

function resolvePython() {
  const candidates =
    process.platform === 'win32'
      ? [path.join(rootDir, '.venv', 'Scripts', 'python.exe'), 'python']
      : [path.join(rootDir, '.venv', 'bin', 'python'), 'python3', 'python'];

  for (const candidate of candidates) {
    if (!candidate.includes(path.sep) || fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return 'python';
}

const pythonBin = resolvePython();
const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

const backend = spawn(
  pythonBin,
  ['-m', 'uvicorn', 'server.main:app', '--host', '127.0.0.1', '--port', '8000', '--reload'],
  { cwd: rootDir, stdio: 'inherit', shell: false }
);

const frontend = spawn(
  process.execPath,
  [viteBin, '--port', '3175'],
  { cwd: rootDir, stdio: 'inherit', shell: false }
);

let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  if (!backend.killed) backend.kill('SIGTERM');
  if (!frontend.killed) frontend.kill('SIGTERM');

  setTimeout(() => process.exit(exitCode), 150);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

backend.on('error', (err) => {
  console.error('Failed to start FastAPI backend:', err.message);
  shutdown(1);
});

frontend.on('error', (err) => {
  console.error('Failed to start Vite dev server:', err.message);
  shutdown(1);
});

backend.on('exit', (code) => {
  if (!shuttingDown && code && code !== 0) {
    console.error(`FastAPI backend exited with code ${code}`);
    shutdown(code);
  }
});

frontend.on('exit', (code) => {
  if (!shuttingDown) {
    shutdown(code ?? 0);
  }
});
