<div align="center">
  <a href="https://testdriver.ai">
    <img width="250" alt="TestDriver.ai Icon" src="https://github.com/user-attachments/assets/c591b39d-6e17-454b-b36d-370ae8618840" />
  </a>
</div>

<h1 align="center">TestDriver SDK: AI Compatibility Testing</h1>

<div align="center">TestDriver tests your agents, MCP servers, and plugins inside the real AI applications your customers use. The SDK is a JS plugin for Vitest that spawns ephemeral devices and uses vision-based LLMs to build deterministic, reliable tests.

<br />
<br />
  
[🚀 **Quick Start**](#-quick-start) • [📖 **Documentation**](https://docs.testdriver.ai) • [💻 **Examples**](https://github.com/testdriverai/testdriverai/tree/main/examples) • [📖 **Pricing**](https://docs.testdriver.ai) • [💬 **Discord**](https://discord.com/invite/cWDFW8DzPm) • [🌐 **Website**](https://testdriver.ai)

</div>

<img width="1490" height="854" alt="image" src="https://github.com/user-attachments/assets/36e426cc-e740-426f-b9f6-6e8565e66ad6" />

---

## Why TestDriver?

Don't ship bugs because flows are too hard to test. TestDriver helps engineering teams easily test, debug, and monitor E2E flows that are hard or impossible to cover with other tools like:

*Third-Party Web Apps* • *Desktop Apps* • *VS Code Extensions* • *Chrome Extensions* • *AI Chatbots* • *OAuth Flows* • *PDF Content* • *Spelling & Grammar* • *File System & Uploads* • *OS Accessibility* • *Visual Content* • *`<iframe>`* • *`<canvas>`* • *`<video>`*

## Example

```js
// Click on the new text document
await testdriver.find("New text document").mouseDown();

// Drag the "New Text Document" icon to the "Recycle Bin" 
await testdriver.find("Recycle Bin icon").mouseUp();

// Assert "New Text Document" icon is not on the Desktop
const result = await testdriver.assert(
  'the "New Text Document" icon is not visible on the Desktop'
);
expect(result).toBeTruthy();
```

[See Full Example](https://github.com/testdriverai/testdriverai/blob/main/examples/drag-and-drop.test.mjs) • [Browse All Examples](https://github.com/testdriverai/testdriverai/tree/main/examples)

---

## 🚀 Quick Start

### Step 1: Create a TestDriver Account

<a href="https://console.testdriver.ai/team"><img src="https://img.shields.io/badge/Sign_Up-Free_Account-blue?style=for-the-badge" alt="Sign Up"/></a>

*No credit card required!*

### Step 2: Initialize Your Project

```bash
npx testdriverai init
```

This will:
- Create a project folder
- Install dependencies (Vitest + TestDriver)
- Set up your API key
- Configure MCP for your AI assistant (VS Code, Cursor, Claude Desktop, etc.)
- Generate an example test

### Step 3: Run Your First Test

```bash
vitest run
```

Watch as TestDriver:
1. Spawns a cloud sandbox
2. Launches Chrome
3. Runs your test using AI vision
4. Returns results with video replay

<a href="https://docs.testdriver.ai/v7/quickstart"><img src="https://img.shields.io/badge/📖_Read_Full_Quickstart-4A90E2?style=for-the-badge" alt="Full Quickstart"/></a>

## Repository CI

SDK acceptance jobs use standard GitHub-hosted `ubuntu-latest` runners, including
the job that provisions remote Windows test machines. Each job runs at most four
test files in parallel (`--maxWorkers 4`), with one test at a time per worker
(`--maxConcurrency 1`). Separate jobs can still run simultaneously. These limits
apply only to CI commands and do not change local Vitest defaults.
