# GoodDeal tests with Cypress

Cypress tests of [GoodDeal](https://delta-qa.com/playground/), the free demo store of Delta-QA, with a
[Delta-QA Vision](https://github.com/delta-qa-com/delta-qa-vision/tree/main/js) check at every step.

## Prerequisites

- Node.js 22 or later
- Google Chrome installed: the tests run in it (`--browser chrome`). Vision takes pages in Chrome,
  Chromium or Edge, not in Electron, the default browser of Cypress

## Installation

```sh
npm install
```

`npm install` also downloads the Cypress app, once per version.

## Run the tests

```sh
DELTAQA_API_KEY=dqa_… npm test             # every spec
DELTAQA_API_KEY=dqa_… npm run test:vision  # the Vision tests only
```

Without `DELTAQA_API_KEY`, the Vision suite is reported as pending, its title saying what to set, and
`gooddeal.cy.js` still runs.
A free [Delta-QA](https://delta-qa.com) account gives you an API key.
`DELTAQA_SERVER_URL` names your Delta-QA server when it is not the SaaS; `PLAYGROUND_URL` points the tests
at another copy of the store. `npx cypress open` runs them interactively (choose Chrome).

## What each test does

| Spec | Test | What it checks |
|---|---|---|
| `vision.cy.js` | orders a tracksuit, from the search to the confirmation | the search finds the tracksuit; Add to Cart asks for a size; size M, quantity 2 is added; `DEMO10` takes 10% off; an empty checkout lists its 11 errors; the card `4242 4242 4242 4242` confirms the order and shows an order number |
| | keeps the shopper on the checkout when the card is declined | the card `4000 0000 0000 0002` is declined and the shopper stays on the checkout |
| | sends a message from the contact form | an empty form lists its 4 errors; a filled form shows a ticket number |
| | signs in with the demo account | an empty form lists its 2 errors; `demo@gooddeal.test` / `Demo1234` signs in and the header names the account |
| `gooddeal.cy.js` | size, promo code, sign-in, order | a size is required; `DEMO10` applies; the demo account signs in; the test card confirms an order |

Each journey is one Vision test: at every step, once the page shows what the assertions expect, Vision
checks it at 1280×800 and 390×844, with `#order-number` and `#ticket-number` ignored.

## How the Vision tests use the SDK

`cypress.config.js` registers the plugin, which runs in Node and keeps `DELTAQA_API_KEY` there:

```js
const { deltaQaVision } = require('@delta-qa/vision/cypress/plugin');
// e2e: { setupNodeEvents: (on, config) => deltaQaVision(on, config) }
```

It also exposes the settings of each Vision test (`Cypress.expose('visionSettings')`), read in Node by
`../shared/run.cjs`: the commit, the tag and the branches come from GitHub Actions or GitLab CI, and
elsewhere from git. `vision.cy.js` imports the commands and uses them:

```js
import '@delta-qa/vision/cypress';

cy.visionOpen(Cypress.expose('visionSettings').order);
cy.visionCheck('Home');
cy.visionCheck('Order confirmed', { ignore: ['#order-number'] });
```

Each check is sent to Delta-QA as the journey goes, and the test does not wait for Delta-QA's result. Once every test has
run, `npx @delta-qa/vision wait --commit <sha>` reads it (Node.js 22 or later): it fails when a difference awaits a
judgment or was judged a bug (`UNRESOLVED`, `REJECTED`), or when Delta-QA could not compare (`FAILED`), and prints the
link to review each check. `<sha>` is the commit the tests sent: `git rev-parse HEAD` on your machine, the pipeline's
commit in CI.

See the [SDK README](https://github.com/delta-qa-com/delta-qa-vision/tree/main/js) for every setting.
