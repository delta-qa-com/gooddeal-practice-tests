# GoodDeal tests with Playwright

Playwright Test (TypeScript) tests of [GoodDeal](https://delta-qa.com/playground/), the free demo store of
Delta-QA, with a [Delta-QA Vision](https://github.com/delta-qa-com/delta-qa-vision/tree/main/js) check at every step.

## Prerequisites

- Node.js 22 or later
- Google Chrome installed: the tests run in it (`channel: 'chrome'`), so no browser download is needed

## Installation

```sh
npm install
```

## Run the tests

```sh
DELTAQA_API_KEY=dqa_… npm test             # every test
DELTAQA_API_KEY=dqa_… npm run test:vision  # the Vision tests only
```

Without `DELTAQA_API_KEY`, the run starts by saying what to set, the Vision tests are reported as
skipped, and the other tests still run.
A free [Delta-QA](https://delta-qa.com) account gives you an API key.
`DELTAQA_SERVER_URL` names your Delta-QA server when it is not the SaaS; `PLAYGROUND_URL` points
the tests at another copy of the store. Add `--headed` to watch the browser.

`visual.spec.ts` compares screenshots with Playwright's own baselines: they depend on the OS and the
browser, so take yours once with `npx playwright test --update-snapshots`.

## What each test does

| File | Test | What it checks |
|---|---|---|
| `vision.spec.ts` | order a tracksuit, from the search to the confirmation | the search finds the tracksuit; Add to Cart asks for a size; size M, quantity 2 is added; `DEMO10` takes 10% off; an empty checkout lists its 11 errors; the card `4242 4242 4242 4242` confirms the order and shows an order number |
| | a declined card keeps the shopper on the checkout | the card `4000 0000 0000 0002` is declined and the shopper stays on the checkout |
| | send a message from the contact form | an empty form lists its 4 errors; a filled form shows a ticket number |
| | sign in with the demo account | an empty form lists its 2 errors; `demo@gooddeal.test` / `Demo1234` signs in and the header names the account |
| `shop.spec.ts` | search, size required | the search narrows the grid; a size is required before adding to the cart |
| `cart.spec.ts` | promo codes | `DEMO10` takes 10% off; a wrong code is refused |
| `checkout.spec.ts` | checkout | an accepted card, a declined card, an empty form |
| `account.spec.ts` | sign-in | the demo account signs in; a wrong password is refused |
| `visual.spec.ts` | screenshots | the shop and the order confirmation against Playwright baselines, the order number masked |
| `vision.order.<lang>.spec.ts` | the order journey in `fr`, `es`, `pt`, `ru`, `ar`, `zh` and `de` | the same steps and assertions as the English order test, in the store of that language (`/playground/<lang>/`), with its labels and step names in that language and a Vision test of its own |

`npm run check:languages` checks that each translated test speaks its language: no English text left
(but the product, `DEMO10`, the test card and the demo account), every label and expected text found
in the published translations of the store, and the same steps as in English. GitHub Actions runs it on
every push and pull request, and every day, with `npm run typecheck` and the skipped Vision tests.

Each journey is one Vision test: at every step, once the page shows what the assertions expect, Vision
checks it at 1280×800 and 390×844, with `#order-number` and `#ticket-number` ignored.

The tests find elements as a shopper or a screen reader does, by role and accessible name (`getByRole`)
or by label (`getByLabel`). Only the order and ticket numbers, which have neither, are found by id.

## How the Vision tests use the SDK

`vision.spec.ts` imports `test` from `@delta-qa/vision/fixture`: it gives each test a `vision` fixture.

```ts
const order = await vision.open(page, visionSettings('order')); // id, name, app, commit, tag, branch, baseBranch, sizes
await order.check('Home');
await order.check('Order confirmed', { ignore: [page.locator('#order-number')] });
```

Each check is sent to Delta-QA as the journey goes, and the test does not wait for Delta-QA's result. Once every test has
run, `npx @delta-qa/vision wait --commit <sha>` reads it (Node.js 22 or later): it fails when a difference awaits a
judgment or was judged a bug (`UNRESOLVED`, `REJECTED`), or when Delta-QA could not compare (`FAILED`), and prints the
link to review each check. `<sha>` is the commit the tests sent: `git rev-parse HEAD` on your machine, the pipeline's
commit in CI.

`visionSettings` (in `../shared/run.cjs`) reads the commit, the tag and the branches in GitHub Actions or
GitLab CI, and elsewhere from git.

See the [SDK README](https://github.com/delta-qa-com/delta-qa-vision/tree/main/js) for every setting.
