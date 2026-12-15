import { describe, it, expect } from "vitest";
import { z } from "zod";
import { BRANDS, brandCode, brandToolConfig, rebrandText, resolveBrandId, applyBrandToServer } from "./brand.js";

const fs = BRANDS.fullscreen;
const td = BRANDS.testdriver;

describe("resolveBrandId", () => {
  it("defaults to testdriver and accepts fullscreen", () => {
    expect(resolveBrandId(undefined)).toBe("testdriver");
    expect(resolveBrandId("nope")).toBe("testdriver");
    expect(resolveBrandId(" FullScreen ")).toBe("fullscreen");
  });
});

describe("brandToolConfig", () => {
  it("leaves testdriver tools untouched", () => {
    const config = { description: "Start a new TestDriver session" };
    expect(brandToolConfig("session_start", config, td)).toEqual(config);
  });

  it("keeps every tool on fullscreen", () => {
    for (const name of ["assert", "init", "list_test_runs", "get_test_run_detail", "exec"]) {
      expect(brandToolConfig(name, { description: "x" }, fs)).not.toBeNull();
    }
  });

  it("rebrands names, docs links, files and traces", () => {
    expect(rebrandText("TestDriver docs at https://docs.testdriver.ai/v7/aws-setup", fs)).toBe(
      "fullscreen.dev docs at https://docs.fullscreen.dev",
    );
    expect(rebrandText("Append this code to the test file", fs)).toBe("Append this code to the file");
    expect(rebrandText("List recent TestDriver test runs", fs)).toBe("List recent fullscreen.dev traces");
    expect(rebrandText("the test file", td)).toBe("the test file");
  });

  it("overrides session_start and redescribes testFile as a file", () => {
    const schema = z.object({ url: z.string().optional(), testFile: z.string().optional().describe("Path to test file") });
    const out = brandToolConfig("session_start", { description: "old", inputSchema: schema }, fs)!;
    expect(out.description).toContain("fullscreen.dev sandbox");
    const shape = (out.inputSchema as typeof schema).shape;
    expect(Object.keys(shape)).toEqual(["url", "testFile"]);
    expect(shape.testFile.description).toMatch(/^Path to a file\./);
  });
});

describe("applyBrandToServer", () => {
  it("rebrands descriptions at registration and keeps every tool", () => {
    const registered: Array<[string, string]> = [];
    const server = {
      registerTool: (name: string, config: { description: string }) => registered.push([name, config.description]),
    };
    applyBrandToServer(server, fs);
    server.registerTool("assert", { description: "GENERATES CODE for the test file." });
    server.registerTool("click", { description: "Click" });
    expect(registered).toEqual([
      ["assert", "GENERATES CODE for the file."],
      ["click", "Click"],
    ]);
  });
});

describe("brandCode", () => {
  it("renames the client variable for fullscreen and leaves strings alone", () => {
    const code = 'await testdriver.find("testdriver.ai logo").click();';
    expect(brandCode(code, BRANDS.testdriver)).toBe(code);
    expect(brandCode(code, BRANDS.fullscreen)).toBe('await fullscreen.find("testdriver.ai logo").click();');
  });
});
