import { describe, it, expect, vi } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createProvisionAPI } = require("./provision.js");
const Dashcam = require("./core/Dashcam.js");

/**
 * reconnect: true used to skip every provision.* call, even when the old
 * sandbox had expired and the SDK quietly created a NEW one. That sandbox had
 * no Chrome, and the test failed in a confusing way later on.
 */
function fakeSdk({ reconnect, reattached }) {
  return {
    reconnect,
    agent: { reattachedToSandbox: reattached },
    os: "linux",
    // Any provisioning work that actually runs will call exec.
    exec: vi.fn(async () => "open"),
    commands: { exec: vi.fn(async () => "open") },
  };
}

describe("provision on reconnect", () => {
  it("skips provisioning when it really reattached", async () => {
    const self = fakeSdk({ reconnect: true, reattached: true });
    const provision = createProvisionAPI(self);
    const result = await provision.chrome({ url: "https://example.com" });
    expect(result).toBeUndefined();
    expect(self.exec).not.toHaveBeenCalled();
    expect(self.commands.exec).not.toHaveBeenCalled();
  });

  it("provisions when reconnect fell back to a new sandbox", async () => {
    const self = fakeSdk({ reconnect: true, reattached: false });
    const provision = createProvisionAPI(self);
    // The real method runs (and fails on our minimal fake), proving it was not
    // short-circuited by the reconnect proxy.
    await provision.chrome({ url: "https://example.com" }).catch(() => {});
    const calls = self.exec.mock.calls.length + self.commands.exec.mock.calls.length;
    expect(calls).toBeGreaterThan(0);
  });
});

describe("Dashcam.stop", () => {
  it("does not throw when `dashcam stop` times out", async () => {
    const client = {
      os: "linux",
      exec: vi.fn(async () => {
        throw new Error("Command timed out after 300000ms");
      }),
    };
    const dashcam = new Dashcam(client);
    dashcam.recording = true;
    dashcam._getDashcamPath = async () => "/usr/bin/dashcam";
    await expect(dashcam.stop()).resolves.toBeNull();
    expect(await dashcam.isRecording()).toBe(false);
  });
});
