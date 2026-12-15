/**
 * Navigates to a page by typing in Chrome's address bar, then scrolls
 * down and asserts that the heading has scrolled out of view.
 */

import { describe, expect, it } from "vitest";
import { TestDriver } from "../lib/vitest/hooks.mjs";
import { getDefaults } from "./config.mjs";

describe("Scroll Keyboard Test", () => {
  it("should navigate to webhamster.com and scroll with keyboard", async (context) => {
    const testdriver = TestDriver(context, { ...getDefaults(context), headless: true });
    await testdriver.provision.chrome({ url: 'http://testdriver-sandbox.vercel.app/login' });

    // Navigate to https://www.webhamster.com/ through the address bar
    await testdriver.focusApplication("Google Chrome");
    const urlBar = await testdriver.find(
      "the URL in the omnibox", {zoom: true}
    );
    await urlBar.click();
    await testdriver.pressKeys(["ctrl", "a"]);
    await testdriver.type("https://www.webhamster.com/");
    await testdriver.pressKeys(["enter"]);

    // Click the page so it has focus, then scroll down
    const heading = await testdriver.find(
      "The Hamster Dance, large heading at top of page",
    );
    await heading.click();
    await testdriver.scroll("down", { amount: 1000 });

    // Assert the page is scrolled down
    const result = await testdriver.assert("The text 'The Hamster Dance' is not visible on the webpage content. It's ok if it's visible in the tab title.");

    expect(result).toBeTruthy();
  });
});
