import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { buildExecutable } from "../build.ts";
import { nativeTargets, type NativeTarget } from "./npm/targets.ts";

interface ProjectPackage {
  name: string;
  version: string;
  description: string;
  license: string;
  repository: { type: string; url: string };
  homepage: string;
  bugs: { url: string };
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

const projectPackage = (await Bun.file(
  "package.json",
).json()) as ProjectPackage;

async function buildNativePackage(
  outputDir: string,
  target: NativeTarget,
): Promise<void> {
  const packageDir = join(outputDir, target.packageName);
  const binDir = join(packageDir, "bin");
  const executablePath = join(binDir, target.executableName);
  await buildExecutable(executablePath, target.target);
  chmodSync(executablePath, 0o755);

  writeJson(join(packageDir, "package.json"), {
    name: target.packageName,
    version: projectPackage.version,
    description: `Native ftpc executable for ${target.os}-${target.cpu}${target.libc === undefined ? "" : `-${target.libc}`}.`,
    license: projectPackage.license,
    os: [target.os],
    cpu: [target.cpu],
    ...(target.libc === undefined ? {} : { libc: [target.libc] }),
    bin: { ftpc: `./bin/${target.executableName}` },
    files: ["bin"],
    repository: projectPackage.repository,
    homepage: projectPackage.homepage,
    bugs: projectPackage.bugs,
    publishConfig: {
      access: "public",
      provenance: true,
      registry: "https://registry.npmjs.org/",
    },
  });
  copyFileSync("LICENSE", join(packageDir, "LICENSE"));
}

export async function buildLauncherPackage(launcherDir: string): Promise<void> {
  const launcherBinDir = join(launcherDir, "bin");
  const launcherPath = join(launcherBinDir, "ftpc.js");
  await Bun.build({
    entrypoints: ["scripts/npm/ftpc.ts", "scripts/npm/install.ts"],
    target: "node",
    outdir: launcherBinDir,
    splitting: true,
  });
  chmodSync(launcherPath, 0o755);
  copyFileSync("LICENSE", join(launcherDir, "LICENSE"));
  copyFileSync("README.md", join(launcherDir, "README.md"));

  writeJson(join(launcherDir, "package.json"), {
    name: projectPackage.name,
    version: projectPackage.version,
    description: projectPackage.description,
    type: "module",
    license: projectPackage.license,
    bin: { ftpc: "./bin/ftpc.js" },
    scripts: { postinstall: "node ./bin/install.js" },
    files: ["bin"],
    engines: { node: ">=18", npm: ">=9" },
    optionalDependencies: Object.fromEntries(
      nativeTargets.map((target) => [
        target.packageName,
        projectPackage.version,
      ]),
    ),
    repository: projectPackage.repository,
    homepage: projectPackage.homepage,
    bugs: projectPackage.bugs,
    publishConfig: {
      access: "public",
      provenance: true,
      registry: "https://registry.npmjs.org/",
    },
  });
}

if (import.meta.main) {
  const outputDir = resolve("dist/npm");
  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });
  for (const target of nativeTargets) {
    await buildNativePackage(outputDir, target);
  }
  // The publish workflow uses an unscoped directory for the scoped launcher.
  await buildLauncherPackage(join(outputDir, "ftpc"));
  console.log(
    `Created ${nativeTargets.length + 1} npm packages in ${outputDir}`,
  );
}
