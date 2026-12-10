import { viewport } from "../shared/data.cjs";
import { baseUrl } from "../shared/run.cjs";

export const config = {
  runner: "local",
  specs: ["./test/specs/**/*.e2e.js"],
  maxInstances: 2,
  capabilities: [
    {
      // The Google Chrome installed on the machine; WebdriverIO downloads the matching ChromeDriver.
      browserName: "chrome",
      // Vision takes the page of a WebdriverIO test in a classic WebDriver session.
      "wdio:enforceWebDriverClassic": true,
      "goog:chromeOptions": {
        // Screen density 1: the only density Vision takes. Headless unless HEADED=1.
        args: [`--window-size=${viewport.width},${viewport.height}`, "--force-device-scale-factor=1", ...(process.env.HEADED === "1" ? [] : ["--headless=new"])],
      },
    },
  ],
  // The GoodDeal demo store: free to use for practice, nothing in it is real. PLAYGROUND_URL points elsewhere.
  baseUrl,
  logLevel: "warn",
  waitforTimeout: 10_000,
  framework: "mocha",
  reporters: ["spec"],
  // The time of a test, Vision checks included: each one is sent to Delta-QA before the test goes on.
  mochaOpts: { ui: "bdd", timeout: 5 * 60_000 },
};
