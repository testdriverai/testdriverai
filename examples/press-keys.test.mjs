/**
 * Uses keyboard shortcuts to open a new tab, open DevTools, and navigate
 * to a URL. 'cmdorctrl' and 'altoroption' are Command and Option on a Mac
 * sandbox and Ctrl and Alt elsewhere, so the same test runs on every OS.
 */

import { describe, expect, it } from "vitest";
import { TestDriver } from "../lib/vitest/hooks.mjs";
import { getDefaults } from "./config.mjs";

describe("Press Keys Test", () => {
  it("should create tabs and navigate using keyboard shortcuts", async (context) => {
    const testdriver = TestDriver(context, { ...getDefaults(context), headless: true });
    await testdriver.provision.chrome({ url: 'http://testdriver-sandbox.vercel.app/login' });

    const signInButton = await testdriver.find(
      "Sign In, black button below the password field",
    );
    await signInButton.click();

    // Open new tab
    await testdriver.pressKeys(["cmdorctrl", "t"]);

    // Wait for the new tab page to load
    let imagesLink = await testdriver.find("Images", {timeout: 5000});

    expect(imagesLink.found()).toBeTruthy();

    // Open DevTools: Chrome uses Cmd+Option+I on a Mac, Ctrl+Shift+I elsewhere
    const isMac = (process.env.TD_OS || "linux") === "mac";
    await testdriver.pressKeys(isMac ? ["cmdorctrl", "altoroption", "i"] : ["ctrl", "shift", "i"]);

    // Wait for the DevTools Elements panel
    let elements = await testdriver.find("Elements", {timeout: 5000});
    expect(elements.found()).toBeTruthy();

    // Open another tab and navigate
    await testdriver.pressKeys(["cmdorctrl", "t"]);
    await testdriver.type("google.com");
    await testdriver.pressKeys(["enter"]);

    // Assert Google appears
    const result = await testdriver.assert("google appears");
    expect(result).toBeTruthy();
  });
});
