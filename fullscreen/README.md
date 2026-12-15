# fullscreen.dev

AI sandboxes with screens. Spin up a Linux or Windows desktop in the cloud,
then see it and control it from code.

```sh
npm i fullscreen.dev
```

```js
import Fullscreen from "fullscreen.dev";

const fullscreen = new Fullscreen({ os: "windows" });
await fullscreen.connect();
await fullscreen.provision.chrome({ url: "https://example.com" });

await fullscreen.find("Sign in button").click();
await fullscreen.type("hello@example.com");
await fullscreen.pressKeys(["enter"]);

console.log(await fullscreen.assert("the dashboard is visible"));
await fullscreen.disconnect();
```

Set `FULLSCREEN_API_KEY` from [console.fullscreen.dev](https://console.fullscreen.dev),
or pass it as the first argument: `new Fullscreen(apiKey, { os: "linux" })`.

Using an agent instead of code? Add the MCP server: `https://mcp.fullscreen.dev/mcp`.

Docs: [docs.fullscreen.dev](https://docs.fullscreen.dev)
