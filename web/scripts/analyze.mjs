import { spawnSync } from "node:child_process";

process.env.ANALYZE = "1";

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: true });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

run("tsc", ["-b"]);
run("vite", ["build"]);
console.log("Bundle report: dist/stats.html");
