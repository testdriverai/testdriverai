#!/usr/bin/env node
// Prints the replay links for a blog demo run, as JSON.
//
// Usage (from sdk/, after running the demo):
//   node blog-demos/replay-info.mjs test-tauri-app
//
// Reads the result files the TestDriver vitest plugin writes to
// .testdriver/results/blog-demos/<slug>.test.mjs/*.json and picks the newest passing one.
import fs from "node:fs";
import path from "node:path";

const slug = process.argv[2];
if (!slug) {
  console.error("Usage: node blog-demos/replay-info.mjs <slug>");
  process.exit(1);
}

const dir = path.join(process.cwd(), ".testdriver", "results", "blog-demos", `${slug}.test.mjs`);
if (!fs.existsSync(dir)) {
  console.error(`No results found in ${dir}. Run the demo first.`);
  process.exit(1);
}

const results = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => {
    const file = path.join(dir, f);
    return { file, mtime: fs.statSync(file).mtimeMs, data: JSON.parse(fs.readFileSync(file, "utf-8")) };
  })
  .sort((a, b) => b.mtime - a.mtime);

const passed = results.find((r) => r.data.test?.passed === true) || null;
const pick = passed || results[0];
if (!pick) {
  console.error(`No result files in ${dir}.`);
  process.exit(1);
}

const d = pick.data;
console.log(
  JSON.stringify(
    {
      passed: Boolean(passed),
      error: d.test?.error || null,
      replayUrl: d.replay?.url || d.replayUrl || null,
      embedUrl: d.replay?.embedUrl || null,
      gifUrl: d.replay?.gifUrl || null,
      testRunUrl: d.urls?.testRun || d.testRunLink || null,
      resultFile: pick.file,
    },
    null,
    2,
  ),
);
