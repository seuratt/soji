import { ESLint } from "eslint";
import { readFileSync, writeFileSync } from "node:fs";
import { relative } from "node:path";

// Match individual findings, including the source line. A new violation in the same file still fails.
const engine = new ESLint();
const files = await engine.lintFiles(["."]);
const path = new URL("../docs/lint-baseline.json", import.meta.url);
const issues = files.flatMap(file => file.messages.map(m => {
  const fileName = relative(process.cwd(), file.filePath);
  const line = file.source?.split("\n")[m.line - 1]?.trim() ?? "";
  if (m.fatal) throw new Error(fileName + " " + m.message);
  return [fileName, m.ruleId, m.severity, line];
}));
if (process.argv.includes("--record")) {
  if (process.env.CI) throw new Error("Cannot change baseline in CI");
  writeFileSync(path, JSON.stringify(issues, null, 2) + "\n");
} else {
  const known = JSON.parse(readFileSync(path, "utf8")).map(x => JSON.stringify(x));
  for (const issue of issues) {
    const index = known.indexOf(JSON.stringify(issue));
    if (index < 0) {
      console.error("New finding", issue[0], issue[1]);
      process.exitCode = 1;
    } else known.splice(index, 1);
  }
  console.log(issues.length, "current findings,", known.length, "obsolete entries");
  if (known.length) process.exitCode = 1;
}
