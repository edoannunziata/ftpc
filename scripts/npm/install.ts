import { linkExecutable, nativeExecutable } from "./native.ts";

try {
  linkExecutable(nativeExecutable());
} catch {
  // Optional dependencies may be omitted. The launcher reports this at use.
}
