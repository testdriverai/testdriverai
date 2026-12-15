/**
 * Tests a login form end-to-end: a wrong password shows an error, the right one
 * reaches the welcome screen, and logging out returns to an empty form.
 */
import { describe, expect, it } from "vitest";
import { TestDriver } from "../lib/vitest/hooks.mjs";

describe("Login form (TestDriver Playground)", () => {
  it("rejects a wrong password, logs in and logs out", async (context) => {
    const testdriver = TestDriver(context, { ip: context.ip || process.env.TD_IP });

    await testdriver.provision.chrome({ url: "https://testdriver.ai/playground/login/" });

    // Try the demo username with a wrong password.
    await testdriver.find("the Username input field below the demo credentials box", { timeout: 30000 }).click();
    await testdriver.type("demo");
    await testdriver.find("the Password input field below the Username field").click();
    await testdriver.type("wrong-password");
    await testdriver.pressKeys(["enter"]);

    // The form should refuse it and clear the password.
    await testdriver.find("the red error message saying Incorrect username or password", { timeout: 10000 });
    const rejected = await testdriver.assert(
      'the login form shows the error message "Incorrect username or password." and the password field is empty',
    );
    expect(rejected).toBeTruthy();

    // Enter the right password and submit.
    await testdriver.find("the empty Password input field above the red error message").click();
    await testdriver.type("testdriver");
    await testdriver.pressKeys(["enter"]);

    // The welcome screen replaces the form.
    await testdriver.find("the Welcome, demo! heading", { timeout: 10000 });
    const loggedIn = await testdriver.assert(
      'the page shows "Welcome, demo!" with the text "You are logged in." and a Log out button, and the sign-in form is gone',
    );
    expect(loggedIn).toBeTruthy();

    // Log out and check the form comes back empty.
    await testdriver.find("the Log out button below You are logged in").click();
    await testdriver.find("the Sign in heading above the demo credentials box", { timeout: 10000 });
    const loggedOut = await testdriver.assert(
      "the Sign in form is shown again with empty Username and Password fields and no error message",
    );
    expect(loggedOut).toBeTruthy();
  });
});
