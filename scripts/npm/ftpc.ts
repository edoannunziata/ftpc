#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { linkExecutable, nativeExecutable } from "./native.ts";

let executablePath: string;
try {
  executablePath = nativeExecutable();
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

// Bun and other package managers may skip postinstall. In that case the
// first invocation sets up the direct link for subsequent launches.
linkExecutable(executablePath);

const result = spawnSync(executablePath, process.argv.slice(2), {
  stdio: "inherit",
});

if (result.error !== undefined) {
  console.error(`Failed to start ftpc: ${result.error.message}`);
  process.exit(1);
}

if (result.signal !== null) {
  process.kill(process.pid, result.signal);
} else {
  process.exit(result.status ?? 1);
}
