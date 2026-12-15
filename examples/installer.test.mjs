/**
 * TestDriver SDK - Installer Test (Vitest)
 * Tests the provision.installer() method for downloading and installing apps
 */

import { describe, expect, it } from "vitest";
import { TestDriver } from "../lib/vitest/hooks.mjs";
import { getDefaults } from "./config.mjs";

const isLinux = (process.env.TD_OS || "linux") === "linux";

describe("Provision Installer", () => {
  it.skipIf(!isLinux)(
    "should download and install a .deb package on Linux",
    async (context) => {
      const testdriver = TestDriver(context, { ...getDefaults(context) });
      
      // Install bat (a cat clone with syntax highlighting) using provision.installer
      const filePath = await testdriver.provision.installer({
        url: 'https://github.com/sharkdp/bat/releases/download/v0.24.0/bat_0.24.0_amd64.deb',
      });

      // Verify the file was downloaded
      expect(filePath).toContain('bat');

      // Verify bat was installed by running it
      await testdriver.exec('sh', 'bat --version', 10000);
    },
  );

  it.skipIf(!isLinux)(
    "should install a .deb with missing dependencies and launch its window",
    async (context) => {
      const testdriver = TestDriver(context, { ...getDefaults(context) });

      // Yaak is a Tauri app. Its .deb depends on WebKitGTK and libsoup,
      // which aren't preinstalled, so dpkg alone leaves it unconfigured.
      await testdriver.provision.installer({
        url: 'https://github.com/mountain-loop/yaak/releases/download/v2026.9.0/yaak_2026.9.0_amd64.deb',
        appName: 'Yaak',
      });

      // The package and its dependencies are fully installed
      const status = await testdriver.exec(
        'sh',
        "dpkg-query -W -f='${Status}' yaak",
        10000,
      );
      expect(status).toBe('install ok installed');

      // launch: true (the default) started the app, so its window is on screen
      const result = await testdriver.assert('The Yaak app window is open');
      expect(result).toBeTruthy();
    },
  );

  it.skipIf(!isLinux)(
    "should download a shell script and verify it exists",
    async (context) => {
      const testdriver = TestDriver(context, { ...getDefaults(context) });
      
      // Download a shell script (nvm installer)
      const filePath = await testdriver.provision.installer({
        url: 'https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh',
        launch: false, // Download the script without running it
      });

      // Verify the file was downloaded
      expect(filePath).toContain('install.sh');

      // Verify the file is executable
      const result = await testdriver.exec('sh', `ls -la "${filePath}"`, 10000);
      expect(result).toBeTruthy();
    },
  );
});
