import { runResetCli } from "./reset-demo.mjs";

runResetCli("seed").catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
