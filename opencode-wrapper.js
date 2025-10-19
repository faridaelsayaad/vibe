#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');

// Find the OpenCode binary path
const opencodePath = path.join(
  process.env.APPDATA,
  'npm/node_modules/opencode-ai/node_modules/opencode-windows-x64/bin/opencode.exe'
);

console.log('🔍 Looking for OpenCode at:', opencodePath);

// Get command line arguments (skip node and script name)
const args = process.argv.slice(2);

// If no arguments, show help
if (args.length === 0) {
  args.push('--help');
}

console.log('🚀 Running OpenCode with args:', args);

// Spawn the OpenCode process
const opencode = spawn(opencodePath, args, {
  stdio: 'inherit',
  shell: false
});

opencode.on('error', (err) => {
  console.error('❌ Error running OpenCode:', err.message);
  console.log('💡 Try running: npm install -g opencode-ai');
  process.exit(1);
});

opencode.on('close', (code) => {
  console.log(`\n✅ OpenCode finished with code: ${code}`);
  process.exit(code);
});
