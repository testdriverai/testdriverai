// fullscreen.dev's SDK is TestDriver's under fullscreen's name: same client,
// same API, same sandboxes. `import Fullscreen from "fullscreen.dev"`.
//
// The only addition: the API key can come from FULLSCREEN_API_KEY (the
// TestDriver client reads TD_API_KEY). Requiring testdriverai loads .env first.
const TestDriver = require("testdriverai");

class Fullscreen extends TestDriver {
  constructor(apiKey, options) {
    if (typeof apiKey === "string") super(apiKey, options);
    else super(process.env.FULLSCREEN_API_KEY || undefined, apiKey || options || {});
  }
}

module.exports = Fullscreen;
module.exports.Fullscreen = Fullscreen;
module.exports.default = Fullscreen;
module.exports.Element = TestDriver.Element;
module.exports.ElementNotFoundError = TestDriver.ElementNotFoundError;
module.exports.AIError = TestDriver.AIError;
