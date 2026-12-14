import { expect, test } from "bun:test";
import { join } from "node:path";

test("startup and local sessions leave remote clients unloaded until selected", () => {
  // Other test files import clients directly, so check a fresh module cache.
  const result = Bun.spawnSync({
    cwd: join(import.meta.dir, ".."),
    cmd: [
      process.execPath,
      "-e",
      `
        import { Storage } from "./src/index.ts";
        const clients = ["ftp", "sftp", "s3", "azure_blob", "azure_datalake"];
        const loaded = () => clients.filter(name =>
          require.cache[require.resolve("./src/clients/" + name + ".ts")]
        );

        await Storage.local().close();
        const before = loaded();
        const ftp = Storage.connect("ftp://example.invalid");
        console.log(JSON.stringify([before, loaded()]));
        await ftp.close();
      `,
    ],
  });

  expect(result.exitCode, result.stderr.toString()).toBe(0);
  expect(JSON.parse(result.stdout.toString())).toEqual([[], ["ftp"]]);
});
