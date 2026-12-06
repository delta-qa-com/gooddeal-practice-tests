# GoodDeal practice tests in JavaScript

End-to-end tests of **[GoodDeal](https://delta-qa.com/playground/)**, the free demo store of Delta-QA, with
six JavaScript tools. Each folder is a project of its own: `npm install` in it, then `npm test`.

| Folder | Tool | Test runner | Vision entry point |
|---|---|---|---|
| [`playwright/`](playwright/) | Playwright Test (TypeScript) | Playwright Test | `@delta-qa/vision/fixture` |
| [`cypress/`](cypress/) | Cypress | Cypress | `@delta-qa/vision/cypress` and `@delta-qa/vision/cypress/plugin` |
| [`puppeteer/`](puppeteer/) | Puppeteer (`puppeteer-core`) | `node:test` | `@delta-qa/vision/puppeteer` |
| [`webdriverio/`](webdriverio/) | WebdriverIO | WDIO test runner, Mocha | `@delta-qa/vision/webdriverio` |
| [`testcafe/`](testcafe/) | TestCafe | TestCafe | `@delta-qa/vision/testcafe` |
| [`selenium-webdriver/`](selenium-webdriver/) | selenium-webdriver | `node:test` | `@delta-qa/vision/selenium-webdriver` |

[`shared/`](shared/) holds what every folder uses: the test data of the store (`data.cjs`) and the
settings of a run (`run.cjs`: the store URL, the Vision guard, the commit and branches of the run).

## The four journeys

Each folder plays four journeys of a shopper, each one a Vision test: it asserts what the shopper sees and,
at each step, sends the page to [Delta-QA Vision](https://github.com/delta-qa-com/delta-qa-vision/tree/main/js).
Delta-QA compares each page with the reference of the test and gives its verdict when the test closes: a
difference that awaits a judgment fails the test, with a link to judge it in Delta-QA. The first run of a
test makes its reference. Playwright and Cypress also hold older example tests that need no Delta-QA
account.

| Journey | Pages checked by Vision |
|---|---|
| Order the tracksuit, from the search to the confirmation | Home · Search results · Product, size missing · Product, added to the cart (size M, quantity 2) · Cart with the promo code `DEMO10` · Checkout, every error shown · Checkout, filled in (card `4242 4242 4242 4242`) · Order confirmed |
| Declined card | Card declined (card `4000 0000 0000 0002`) |
| Contact form | Contact form · Contact form, every error shown · Message sent |
| Sign in with `demo@gooddeal.test` / `Demo1234` | Sign-in form · Sign-in form, every error shown · Home, signed in |

Each page is checked at two sizes, 1280×800 (a laptop) and 390×844 (a phone). The order number
(`#order-number`) and the ticket number (`#ticket-number`) change on every visit, on purpose: the Vision
checks ignore them. Account creation is not covered: it sends a real e-mail.

## Settings

| Variable | Purpose |
|---|---|
| `PLAYGROUND_URL` | The store under test; `https://delta-qa.com/playground/` when not set |
| `DELTAQA_API_KEY` | An API key of your Delta-QA workspace (`dqa_…`); a free [Delta-QA](https://delta-qa.com) account gives one. Without it, the Vision tests are skipped and say so |
| `DELTAQA_SERVER_URL` | Your Delta-QA server, when it is not the SaaS (`https://api.delta-qa.com`) |
| `DELTAQA_BRANCH` | The branch a detached commit or a tag is built for: Delta-QA files every Vision test under a branch, and these runs have none of their own |
| `HEADED=1` | Shows the browser (all folders but Playwright and Cypress, which have their own `--headed`) |

Delta-QA files every Vision test under the commit tested, its tag and its branches. `shared/run.cjs`
reads them in GitHub Actions and GitLab CI from their variables, and elsewhere from git: the commit
checked out (`git rev-parse HEAD`), its tag, the current branch, and no base branch. Run the Vision tests
inside the git repository.

## Requirements

- Node.js 22 or later
- Google Chrome installed: every folder drives it (Vision takes pages in Chrome, Chromium or Edge)

Please keep the load light: these are examples, not load tests.
