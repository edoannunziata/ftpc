import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";

export async function buildExecutable(
  outfile: string,
  target?: Bun.Build.CompileTarget,
): Promise<void> {
  await mkdir(dirname(outfile), { recursive: true });

  const result = await Bun.build({
    entrypoints: ["src/index.ts"],
    target: "bun",
    compile: target ? { outfile, target } : { outfile },
    // Bytecode defaults to CommonJS, but the CLI uses top-level await.
    format: "esm",
    bytecode: true,
    splitting: true,
    minify: {
      whitespace: true,
      syntax: true,
      identifiers: true,
      keepNames: true,
    },
  });

  for (const log of result.logs) {
    console.error(log);
  }
}

if (import.meta.main) {
  const outfile = "dist/ftpc";
  await buildExecutable(outfile);
  console.log(`Built ${outfile}`);
}
