/**
 * Which product this MCP server presents as, set by TD_MCP_BRAND.
 *
 * One codebase, one Auth0 tenant, one API. `fullscreen` (fullscreen.dev, "AI
 * sandboxes with screens") has every tool TestDriver has, with fullscreen's
 * name, links and wording ("file" not "test file", "traces" not "test runs").
 * It runs as its own deployment (fly/fullscreen-mcp-server.toml) so its server
 * name, descriptions and links are fullscreen's from the first handshake.
 */

export type BrandId = "testdriver" | "fullscreen";

export interface McpBrand {
  id: BrandId;
  /** MCP `serverInfo.name`. */
  serverName: string;
  /** Replaces "TestDriver" in tool and resource descriptions. */
  displayName: string;
  docsUrl: string;
  consoleUrl: string;
  /** Tools this brand never registers. */
  hiddenTools: string[];
  /** Input field description replacements: tool name → field → description. */
  inputFieldDescriptions: Record<string, Record<string, string>>;
  /** Full description replacements, by tool name. */
  descriptionOverrides: Record<string, string>;
  /** Whether action results carry generated test code. */
  codegen: boolean;
  /** Whether the upgrade wall offers a free trial (fullscreen: no free access). */
  freeTrial: boolean;
  /** Sent to the client as MCP server `instructions`. */
  instructions?: string;
}

const FULLSCREEN_SESSION_START = `Start a fullscreen.dev sandbox: a real Linux or Windows desktop in the cloud that you can see and control.

Call this first. Every other tool acts on the sandbox it starts.

What to launch:
- chrome: Chrome browser (default). Use 'url' for the starting page.
- chromeExtension: Chrome with an extension. Use 'extensionPath' or 'extensionId'.
- vscode: VS Code. Use 'workspace' and optional 'extensions'.
- installer: download and install an app. Use 'installerUrl' (required).
- electron: an Electron app. Use 'appPath' (required).

Set 'os' to 'windows' for a Windows desktop (default 'linux').
Use 'keepAlive' (ms) to keep the sandbox running between calls, and 'session_extend' to add time.
Pass 'sandboxId' to reconnect to a sandbox that is still running.

Saving actions as code:
When 'testFile' is provided, you MUST append the generated code to that file after EVERY successful action.
Each tool response includes "ACTION REQUIRED: Append this code..." - write that code to the file immediately.
If the file is new, start it with the fullscreen SDK (npm i fullscreen.dev):

  import Fullscreen from "fullscreen.dev";
  const fullscreen = new Fullscreen({ os: "linux" });
  await fullscreen.connect();

Docs: https://docs.fullscreen.dev`;

export const BRANDS: Record<BrandId, McpBrand> = {
  testdriver: {
    id: "testdriver",
    serverName: "testdriver",
    displayName: "TestDriver",
    docsUrl: "https://docs.testdriver.ai",
    consoleUrl: "https://console.testdriver.ai",
    hiddenTools: [],
    inputFieldDescriptions: {},
    descriptionOverrides: {},
    codegen: true,
    freeTrial: true,
  },
  fullscreen: {
    id: "fullscreen",
    serverName: "fullscreen",
    displayName: "fullscreen.dev",
    docsUrl: "https://docs.fullscreen.dev",
    consoleUrl: "https://console.fullscreen.dev",
    hiddenTools: [],
    inputFieldDescriptions: {
      session_start: {
        testFile:
          "Path to a file. When provided, append the generated code from each action to this file immediately.",
      },
    },
    descriptionOverrides: { session_start: FULLSCREEN_SESSION_START },
    codegen: true,
    freeTrial: false,
    instructions:
      "fullscreen.dev gives you a cloud desktop (Linux or Windows) with a screen. " +
      "Start with session_start, look at the screen with check or screenshot, act with " +
      "find/click/type/press_keys/scroll, and run shell commands with exec. " +
      "Sessions end on their own when keepAlive runs out; use session_extend to keep working.",
  },
};

export function resolveBrandId(value: string | undefined): BrandId {
  const v = (value || "").trim().toLowerCase();
  return v in BRANDS ? (v as BrandId) : "testdriver";
}

export const brand: McpBrand = BRANDS[resolveBrandId(process.env.TD_MCP_BRAND)];

/**
 * Generated code for the brand's SDK. fullscreen's SDK (npm "fullscreen.dev")
 * is TestDriver's under another name, so only the client variable changes:
 * `testdriver.find(…)` → `fullscreen.find(…)`.
 */
export function brandCode(code: string, b: McpBrand = brand): string {
  if (b.id === "testdriver") return code;
  // Skip string literals: descriptions and typed text stay as they are.
  return code.replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|\btestdriver\./g, (m, str) =>
    str ? str : "fullscreen.",
  );
}

/** Swap TestDriver's name and docs links for the brand's in a description. */
export function rebrandText(text: string, b: McpBrand = brand): string {
  if (b.id === "testdriver") return text;
  return text
    .replace(/https:\/\/docs\.testdriver\.ai[^\s)]*/g, b.docsUrl)
    .replace(/TestDriver/g, b.displayName)
    .replace(/\btest files\b/g, "files")
    .replace(/\btest file\b/g, "file")
    .replace(/\bTest file\b/g, "File")
    .replace(/\btest runs\b/g, "traces")
    .replace(/\btest run\b/g, "trace");
}

type ToolConfig = { description?: string; inputSchema?: unknown; [k: string]: unknown };
type Registrar = (name: string, config: ToolConfig, ...rest: unknown[]) => unknown;

/** Apply the brand to one tool registration. Returns null to skip the tool. */
export function brandToolConfig(name: string, config: ToolConfig, b: McpBrand = brand): ToolConfig | null {
  if (b.hiddenTools.includes(name)) return null;
  const next: ToolConfig = { ...config };
  const override = b.descriptionOverrides[name];
  if (override) next.description = override;
  else if (typeof next.description === "string") next.description = rebrandText(next.description, b);

  const fields = b.inputFieldDescriptions[name];
  const schema = next.inputSchema as
    | { shape?: Record<string, { describe: (d: string) => unknown }>; extend?: (s: Record<string, unknown>) => unknown }
    | undefined;
  if (fields && schema?.shape && typeof schema.extend === "function") {
    const redescribed: Record<string, unknown> = {};
    for (const [field, text] of Object.entries(fields)) {
      const f = schema.shape[field];
      if (f) redescribed[field] = f.describe(text);
    }
    next.inputSchema = schema.extend(redescribed);
  }
  return next;
}

/**
 * Wrap a server so every `registerTool` call (including the ones
 * `registerAppTool` makes) goes through {@link brandToolConfig}.
 */
export function applyBrandToServer<T>(server: T, b: McpBrand = brand): T {
  if (b.id === "testdriver") return server;
  const target = server as unknown as { registerTool: Registrar };
  const original = target.registerTool.bind(target);
  target.registerTool = (name: string, config: ToolConfig, ...rest: unknown[]) => {
    const branded = brandToolConfig(name, config, b);
    if (!branded) return undefined;
    return original(name, branded, ...rest);
  };
  return server;
}
