import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  chmodSync,
  copyFileSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { buildLauncherPackage } from "../scripts/package-npm.ts";

describe("npm native command", () => {
  const windows = process.platform === "win32";
  const node = Bun.which("node") ?? process.execPath;
  let root: string;
  let launcher: string;
  let entry: string;
  let install: string;
  let version: string;

  beforeEach(async () => {
    root = mkdtempSync(join(tmpdir(), "ftpc npm-"));
    launcher = join(root, "node_modules/@edoannunziata/ftpc");
    await buildLauncherPackage(launcher);
    const manifest = await Bun.file(join(launcher, "package.json")).json();
    entry = join(launcher, manifest.bin.ftpc);
    install = join(launcher, manifest.scripts.postinstall.split(" ")[1]);
    version = manifest.version;
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  function addNativePackage(
    parent: string,
    packageVersion = version,
    platform = process.platform,
  ): string {
    const musl =
      platform === "linux" &&
      !(
        process.report.getReport() as {
          header: { glibcVersionRuntime?: string };
        }
      ).header.glibcVersionRuntime;
    const os = platform === "win32" ? "windows" : platform;
    const name = `ftpc-${os}-${process.arch}${musl ? "-musl" : ""}`;
    const dir = join(parent, "node_modules", name);
    mkdirSync(join(dir, "bin"), { recursive: true });
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name, version: packageVersion }),
    );
    if (platform === "win32") {
      // Use the host runtime as a stand-in for ftpc.exe, including on POSIX CI.
      const binary = join(dir, "bin/ftpc.exe");
      copyFileSync(node, binary);
      return binary;
    }
    const binary = join(dir, "bin/ftpc");
    writeFileSync(binary, '#!/bin/sh\nprintf "%s\\n" "$@"\nexit 23\n', {
      mode: 0o755,
    });
    return binary;
  }

  function runWithoutNode(): void {
    const result = Bun.spawnSync({
      cmd: [entry, "ls", "a path"],
      env: { PATH: root },
    });
    expect(result.exitCode, result.stderr.toString()).toBe(23);
    expect(result.stdout.toString()).toBe("ls\na path\n");
  }

  test.skipIf(windows)(
    "postinstall links a nested package and can run again",
    () => {
      const binary = addNativePackage(launcher);
      for (let i = 0; i < 2; i++) {
        const result = Bun.spawnSync([node, install]);
        expect(result.exitCode, result.stderr.toString()).toBe(0);
        expect(realpathSync(entry)).toBe(realpathSync(binary));
        expect(isAbsolute(readlinkSync(entry))).toBe(false);
      }
      runWithoutNode();
    },
  );

  test.skipIf(windows)(
    "first run links a hoisted package without changing the cache",
    () => {
      const binary = addNativePackage(root);
      const cache = join(root, "cached-launcher");
      linkSync(entry, cache);
      const original = readFileSync(entry);
      const first = Bun.spawnSync([node, entry, "--version"]);
      expect(first.exitCode, first.stderr.toString()).toBe(23);
      expect(first.stdout.toString()).toBe("--version\n");
      expect(realpathSync(entry)).toBe(realpathSync(binary));
      expect(readFileSync(cache)).toEqual(original);
      runWithoutNode();
    },
  );

  test("Windows keeps the JS launcher and forwards arguments and exit status", () => {
    addNativePackage(root, version, "win32");
    const preload = join(root, "win32.cjs");
    writeFileSync(
      preload,
      'Object.defineProperty(process, "platform", { value: "win32" });',
    );
    const cmd = windows ? [node] : [node, "--require", preload];
    const original = readFileSync(entry);
    expect(Bun.spawnSync([...cmd, install]).exitCode).toBe(0);
    expect(lstatSync(entry).isSymbolicLink()).toBe(false);
    const stdout = join(root, "stdout.log");
    const result = Bun.spawnSync(
      [
        ...cmd,
        entry,
        "-e",
        "console.log(process.argv.at(-1)); process.exitCode = 23",
        "a path",
      ],
      { stdout: Bun.file(stdout) },
    );
    expect(result.exitCode, result.stderr.toString()).toBe(23);
    expect(readFileSync(stdout, "utf8").trim()).toBe("a path");
    expect(readFileSync(entry)).toEqual(original);
  });

  test.skipIf(windows || process.getuid?.() === 0)(
    "a read-only installation can still run through the JS launcher",
    () => {
      addNativePackage(root);
      chmodSync(dirname(entry), 0o555);
      try {
        expect(Bun.spawnSync([node, install]).exitCode).toBe(0);
        const result = Bun.spawnSync([node, entry, "ls", "a path"]);
        expect(result.exitCode, result.stderr.toString()).toBe(23);
        expect(result.stdout.toString()).toBe("ls\na path\n");
        expect(lstatSync(entry).isSymbolicLink()).toBe(false);
      } finally {
        chmodSync(dirname(entry), 0o755);
      }
    },
  );

  test("missing or mismatched native packages leave the launcher intact", () => {
    expect(Bun.spawnSync([node, install]).exitCode).toBe(0);
    expect(lstatSync(entry).isSymbolicLink()).toBe(false);
    addNativePackage(root, "0.0.0");
    const stderr = join(root, "stderr.log");
    const result = Bun.spawnSync([node, entry, "--version"], {
      stderr: Bun.file(stderr),
    });
    expect(result.exitCode).toBe(1);
    expect(readFileSync(stderr, "utf8")).toContain("--omit=optional");
    expect(lstatSync(entry).isSymbolicLink()).toBe(false);
  });
});
