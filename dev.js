const { spawn } = require('child_process');

// Run both backend (server) and frontend (client) with one "npm run dev" command
function startProcess(name, command) {
  const child = spawn(command, {
    stdio: 'inherit',
    shell: true,
  });

  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  return child;
}

console.log('Starting Backend (port 5000) and Frontend (port 5173)...');
const serverProc = startProcess('server', 'npm --prefix server run dev');
const clientProc = startProcess('client', 'npm --prefix client run dev');

function shutdown() {
  serverProc.kill();
  clientProc.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
