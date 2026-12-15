import TestDriver from "testdriverai";

export * from "testdriverai";

/** A fullscreen.dev client. Reads FULLSCREEN_API_KEY (or TD_API_KEY) when no key is passed. */
declare class Fullscreen extends TestDriver {}

export { Fullscreen };
export default Fullscreen;
