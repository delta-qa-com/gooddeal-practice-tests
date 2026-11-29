const { defineConfig } = require('cypress');

module.exports = defineConfig({
  e2e: {
    // The GoodDeal demo store: free to use for practice, nothing in it is real.
    baseUrl: process.env.GOODDEAL_URL ?? 'https://delta-qa.com/playground/',
    supportFile: false,
    viewportWidth: 1280,
    viewportHeight: 900,
  },
});
