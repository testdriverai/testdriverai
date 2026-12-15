import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { withRetry } = require("./sdk.js");

/**
 * A plain 500 used to get the full 10-retry budget with backoff up to 30s, so
 * one failing assert()/find() hung for ~4 minutes before the user saw the
 * error. 500s now get two quick retries; gateway errors keep the full budget;
 * a platform-key failure the API flags as permanent is not retried at all.
 */
const axiosError = (status, data) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status, data },
  });

const fast = { retryConfig: { baseDelayMs: 1, maxDelayMs: 2 } };

async function countAttempts(err, opts = fast) {
  let attempts = 0;
  await expect(
    withRetry(async () => {
      attempts++;
      throw err;
    }, opts),
  ).rejects.toThrow();
  return attempts;
}

describe("server error retry budget", () => {
  it("retries a plain 500 only twice", async () => {
    expect(await countAttempts(axiosError(500, {}))).toBe(3);
  });

  it("keeps the full budget for 503", async () => {
    expect(await countAttempts(axiosError(503, {}))).toBe(11);
  });

  it("does not retry a platform key failure", async () => {
    const err = axiosError(500, {
      message: "TestDriver's OpenRouter key is invalid or has been revoked",
      error: "OPENROUTER_PLATFORM_KEY_ERROR",
    });
    expect(await countAttempts(err)).toBe(1);
  });

  it("still succeeds when a 500 clears on retry", async () => {
    let attempts = 0;
    const value = await withRetry(async () => {
      attempts++;
      if (attempts < 2) throw axiosError(500, {});
      return "ok";
    }, fast);
    expect(value).toBe("ok");
    expect(attempts).toBe(2);
  });
});
