// Runs the blog demo tests in blog-demos/ only.
// They live outside examples/ so the CI jobs that run every example don't pick them up.
//
// Usage (from sdk/):
//   TD_CHANNEL=stable npx vitest run --config vitest.blog.config.mjs --project stable blog-demos/<slug>.test.mjs
//
// API key: the base config always uses the test-account key from shared/fixtures.
// To run with a different key (e.g. a team key for public stable replays), set
// TD_BLOG_API_KEY in the environment or put `TD_BLOG_API_KEY=...` in ~/.testdriver/blog.env.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import base from "./vitest.config.mjs";

function readBlogKey() {
  if (process.env.TD_BLOG_API_KEY) return process.env.TD_BLOG_API_KEY;
  const file = path.join(os.homedir(), ".testdriver", "blog.env");
  if (!fs.existsSync(file)) return null;
  const line = fs
    .readFileSync(file, "utf-8")
    .split("\n")
    .find((l) => l.trim().startsWith("TD_BLOG_API_KEY="));
  return line ? line.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "") : null;
}

const blogKey = readBlogKey();
const withKey = (env) => (blogKey ? { ...env, TD_API_KEY: blogKey } : env);
if (blogKey) process.env.TD_API_KEY = blogKey;

export default {
  ...base,
  test: {
    ...base.test,
    include: ["blog-demos/**/*.test.mjs"],
    env: withKey(base.test.env),
    projects: base.test.projects.map((p) => ({
      ...p,
      test: { ...p.test, env: withKey(p.test.env) },
    })),
  },
};
