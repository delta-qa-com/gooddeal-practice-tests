const { viewport } = require("../shared/data.cjs");

module.exports = {
  // The Google Chrome installed on the machine, in native automation (TestCafe's default), at screen
  // density 1: the only density Vision takes. Headless unless HEADED=1.
  browsers: [
    `chrome${process.env.HEADED === "1" ? "" : ":headless"} --window-size=${viewport.width},${viewport.height} --force-device-scale-factor=1`,
  ],
  screenshots: { path: "screenshots", takeOnFails: false },
  // How long a step waits for the page to show what it expects.
  assertionTimeout: 10000,
  selectorTimeout: 10000,
};
