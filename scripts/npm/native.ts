import {
  accessSync,
  constants,
  renameSync,
  symlinkSync,
  unlinkSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { nativeTargets } from "./targets.ts";

const require = createRequire(import.meta.url);

interface ProcessReport {
  header: { glibcVersionRuntime?: string };
}

function linuxLibc(): "glibc" | "musl" {
  try {
    const report = process.report.getReport() as ProcessReport;
    return report.header.glibcVersionRuntime ? "glibc" : "musl";
  } catch {
    return "glibc";
  }
}

export function nativeExecutable(): string {
  const libc = process.platform === "linux" ? linuxLibc() : undefined;
  const target = nativeTargets.find(
    (candidate) =>
      candidate.os === process.platform &&
      candidate.cpu === process.arch &&
      candidate.libc === libc,
  );
  if (target === undefined) {
    throw new Error(
      `ftpc does not provide a native executable for ${process.platform}-${process.arch}.`,
    );
  }

  const { packageName, executableName } = target;
  const expected = require("../package.json").optionalDependencies[packageName];
  try {
    const manifest = require.resolve(`${packageName}/package.json`);
    const { name, version } = require(manifest);
    if (name === packageName && version === expected) {
      const binary = join(dirname(manifest), "bin", executableName);
      accessSync(binary, constants.X_OK);
      return binary;
    }
  } catch {
    // Report the same actionable error for missing packages and missing files.
  }
  throw new Error(
    `The native ftpc package ${packageName}@${expected} is missing or unusable. Reinstall ftpc without --omit=optional.`,
  );
}

export function linkExecutable(binary: string): void {
  // Windows shims may explicitly pass ftpc.js to a JavaScript runtime.
  if (process.platform === "win32") return;

  const launcher = fileURLToPath(new URL("./ftpc.js", import.meta.url));
  const temporary = `${launcher}.${randomUUID()}`;
  try {
    // Replace only our package entry, never edit a hard-linked cache file or
    // the package manager's global bin link. Rename the new link atomically.
    symlinkSync(relative(dirname(launcher), binary), temporary);
    try {
      renameSync(temporary, launcher);
    } catch {
      unlinkSync(temporary);
    }
  } catch {
    // Read-only installs and filesystems without symlinks keep the JS launcher.
  }
}
