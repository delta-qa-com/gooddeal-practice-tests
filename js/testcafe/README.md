# GoodDeal tests with TestCafe

TestCafe tests of [GoodDeal](https://delta-qa.com/playground/), the free demo store of Delta-QA, with a
[Delta-QA Vision](https://github.com/delta-qa-com/delta-qa-vision/tree/main/js) check at every step.

## Prerequisites

- Node.js 22 or later
- Google Chrome installed: the tests run in it, in TestCafe's native automation (its default)
- On macOS, TestCafe asks for the right to record the screen before its first run: allow
  *TestCafe Browser Tools* in *System Settings → Privacy & Security → Screen Recording*

## Installation

```sh
npm install
```

`puppeteer-core` is installed beside TestCafe: Vision reaches the page of the test through it.

## Run the tests

```sh
DELTAQA_API_KEY=dqa_… npm test
```

Without `DELTAQA_API_KEY`, the Vision fixture is reported as skipped, its title saying what to set.
A free [Delta-QA](https://delta-qa.com) account gives you an API key.
`DELTAQA_SERVER_URL` names your Delta-QA server when it is not the SaaS; `PLAYGROUND_URL` points the tests
at another copy of the store; `HEADED=1` shows the browser. The browser and the timeouts are in
`.testcaferc.js`.

## What each test does

| File | Test | What it checks |
|---|---|---|
| `vision.test.js` | order a tracksuit, from the search to the confirmation | the search finds the tracksuit; Add to Cart asks for a size; size M, quantity 2 is added; `DEMO10` takes 10% off; an empty checkout lists its 11 errors; the card `4242 4242 4242 4242` confirms the order and shows an order number |
| | a declined card keeps the shopper on the checkout | the card `4000 0000 0000 0002` is declined and the shopper stays on the checkout |
| | send a message from the contact form | an empty form lists its 4 errors; a filled form shows a ticket number |
| | sign in with the demo account | an empty form lists its 2 errors; `demo@gooddeal.test` / `Demo1234` signs in and the header names the account |

Each journey is one Vision test: at every step, once the page shows what the assertions expect, Vision
checks it at 1280×800 and 390×844, with `#order-number` and `#ticket-number` ignored.

## How the Vision tests use the SDK

```js
import { open } from "@delta-qa/vision/testcafe";

const vision = await open(t, visionSettings("order")); // id, name, app, commit, tag, branch, baseBranch, sizes
await vision.check("Home");
await vision.check("Order confirmed", { ignore: ["#order-number"] });
```

Each check is sent to Delta-QA as the journey goes, and the test does not wait for Delta-QA's result. Once every test has
run, `npx @delta-qa/vision wait --commit <sha>` reads it (Node.js 22 or later): it fails when a difference awaits a
judgment or was judged a bug (`UNRESOLVED`, `REJECTED`), or when Delta-QA could not compare (`FAILED`), and prints the
link to review each check. `<sha>` is the commit the tests sent: `git rev-parse HEAD` on your machine, the pipeline's
commit in CI.

`visionSettings` (in `../shared/run.cjs`) reads the commit, the tag and the branches in GitHub Actions or
GitLab CI, and elsewhere from git. Chrome starts at screen density 1, the only one Vision takes.

See the [SDK README](https://github.com/delta-qa-com/delta-qa-vision/tree/main/js) for every setting.
