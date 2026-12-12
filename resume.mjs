// Read-only. Works with Node alone, before npm ci.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const cwd = import.meta.dirname;
const git = (...args) =>
  execFileSync("git", ["--no-optional-locks", ...args], { cwd, encoding: "utf8" }).trimEnd();

function check(ok, message) {
  if (!ok) throw new Error(message);
}

function resume() {
  const doc = readFileSync(new URL("./docs/TRACKER.md", import.meta.url), "utf8");
  const table = doc.split("## Resume here\n")[1]?.split("\n## ")[0];
  check(table, "Missing Resume here section.");
  const field = (name) => {
    const rows = table.split("\n").filter(line => line.startsWith(`| ${name} |`));
    const cells = rows[0]?.split("|");
    check(rows.length === 1 && cells.length === 4 && cells[2].trim(),
      `Expected one nonempty "${name}" field in Resume here.`);
    return cells[2].trim();
  };
  const plan = [...doc.matchAll(/^\| (W\d\d) \| ([^|\n]+) \| ([^|\n]+) \|$/gm)];
  const done = [...doc.matchAll(/^#### (W\d\d) · \d{4}-\d{2}-\d{2} · Verified$/gm)];
  const id = i => "W" + String(i + 1).padStart(2, "0");
  check(plan.length === 20 && plan.every((row, i) => row[1] === id(i)),
    "Expected the 20 roadmap rows W01 through W20 in order.");
  check(done.length <= plan.length && done.every((row, i) => row[1] === id(i)),
    "Verified history has a duplicate, gap or out-of-order entry.");
  const next = plan[done.length];
  const state = field("State");
  check(field("Window") === (next?.[1] ?? "DONE"), "Window conflicts with verified history.");
  check(next ? ["Ready", "In progress", "Blocked"].includes(state) : state === "Complete",
    "State conflicts with the active window.");
  const base = field("Base");
  check(/^[a-f0-9]{7,40}$/.test(base), "Base must be a Git revision in hexadecimal.");
  const details = ["Checkpoint", "Files", "Checks", "Blocker", "Next action", "Read"];
  const lines = details.map(key => key + " — " + field(key));
  check(state !== "Blocked" || field("Blocker") !== "None", "Specify the blocker.");
  console.log(`${done.length}/${plan.length} verified · ${field("Window")} · ${state}`);
  if (next) console.log("Scope —", next[2], "\nAcceptance —", next[3]);
  console.log(lines.join("\n"));
  console.log("\nRead AGENTS.md and docs/TRACKER.md before editing.");
  const head = git("rev-parse", "HEAD");
  console.log("HEAD", head, "\n" + git("status", "-sb"));
  check(git("diff", "--name-only", "--diff-filter=U") === "", "Unresolved Git conflicts.");
  if (!head.startsWith(base)) console.warn("HEAD changed since checkpoint. Compare the diff and tests before resuming.");
  if (state === "Blocked") console.warn("Resolve the blocker first. Keep the same window.");
}

try {
  resume();
} catch (error) {
  console.error("Review the checkout and tracker before continuing.", error.message);
  process.exitCode = 1;
}
