const { defineConfig } = require('cypress');
const { deltaQaVision } = require('@delta-qa/vision/cypress/plugin');
const { journeys, viewport } = require('../shared/data.cjs');
const { baseUrl, skipReason, visionEnabled, visionSettings } = require('../shared/run.cjs');

module.exports = defineConfig({
  video: false,
  e2e: {
    // The GoodDeal demo store: free to use for practice, nothing in it is real. PLAYGROUND_URL points elsewhere.
    baseUrl,
    supportFile: false,
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
    defaultCommandTimeout: 10000,
    // What the Vision spec reads with Cypress.expose(): whether it runs, why not, and the settings of each
    // Vision test, read here in Node (the commit, the tag and the branches come from the CI or from git).
    expose: {
      visionEnabled,
      visionSkipReason: skipReason,
      visionSettings: visionEnabled ? Object.fromEntries(Object.keys(journeys).map((journey) => [journey, visionSettings(journey)])) : null,
    },
    // The Node side of the Vision commands: it reaches the Chrome of the run. DELTAQA_API_KEY stays in Node.
    setupNodeEvents: (on, config) => deltaQaVision(on, config),
  },
});
