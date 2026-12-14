export interface NativeTarget {
  packageName: string;
  target: Bun.Build.CompileTarget;
  os: "darwin" | "linux" | "win32";
  cpu: "arm64" | "x64";
  libc?: "glibc" | "musl";
  executableName: "ftpc" | "ftpc.exe";
}

export const nativeTargets: NativeTarget[] = [
  {
    packageName: "ftpc-darwin-arm64",
    target: "bun-darwin-arm64",
    os: "darwin",
    cpu: "arm64",
    executableName: "ftpc",
  },
  {
    packageName: "ftpc-darwin-x64",
    target: "bun-darwin-x64",
    os: "darwin",
    cpu: "x64",
    executableName: "ftpc",
  },
  {
    packageName: "ftpc-linux-arm64",
    target: "bun-linux-arm64",
    os: "linux",
    cpu: "arm64",
    libc: "glibc",
    executableName: "ftpc",
  },
  {
    packageName: "ftpc-linux-arm64-musl",
    target: "bun-linux-arm64-musl",
    os: "linux",
    cpu: "arm64",
    libc: "musl",
    executableName: "ftpc",
  },
  {
    packageName: "ftpc-linux-x64",
    target: "bun-linux-x64-baseline",
    os: "linux",
    cpu: "x64",
    libc: "glibc",
    executableName: "ftpc",
  },
  {
    packageName: "ftpc-linux-x64-musl",
    target: "bun-linux-x64-musl",
    os: "linux",
    cpu: "x64",
    libc: "musl",
    executableName: "ftpc",
  },
  {
    packageName: "ftpc-windows-arm64",
    target: "bun-windows-arm64",
    os: "win32",
    cpu: "arm64",
    executableName: "ftpc.exe",
  },
  {
    packageName: "ftpc-windows-x64",
    target: "bun-windows-x64-baseline",
    os: "win32",
    cpu: "x64",
    executableName: "ftpc.exe",
  },
];
