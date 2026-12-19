// Start the real backend for tests, using a throwaway database.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { WEB_URL } from './env.js'

const backend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../backend')
const python = path.join(backend, 'venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
const database = path.join(os.tmpdir(), 'task-manager-e2e.db')
fs.rmSync(database, { force: true })

const server = spawn(python, ['-m', 'uvicorn', 'main:app', '--port', '8100'], {
  cwd: backend,
  stdio: 'inherit',
  env: {
    ...process.env,
    DATABASE_URL: `sqlite:///${database}`,
    SECRET_KEY: 'e2e-only-secret',
    FRONTEND_ORIGIN: WEB_URL,
  },
})
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))
server.on('exit', (code) => process.exit(code ?? 0))
