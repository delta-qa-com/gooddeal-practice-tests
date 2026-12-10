# GoodDeal with Playwright and RSpec

Playwright tests in Ruby, with playwright-ruby-client, run by RSpec. The tests drive [GoodDeal](https://delta-qa.com/playground/), a free demo store made to practise test automation: nothing in it is
real, no order is placed and no payment is taken.

## Prerequisites

- Ruby 3.3 or later, with Bundler
- Google Chrome (Vision takes pages in Chrome, Chromium or Edge)
- Node.js: playwright-ruby-client drives the Playwright driver of the same version (1.65). By default the tests
  start it with `npx --yes playwright@1.65.0`; `PLAYWRIGHT_CLI` names one already installed, such as
  `./node_modules/.bin/playwright`
- No browser to download: the tests use the Google Chrome installed (`channel: "chrome"`); set
  `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` if npx installs Playwright for the first time

## Installation

```sh
cd ruby/playwright
bundle install
```

## Run the tests

The Vision tests run only when `DELTAQA_API_KEY` holds an API key of your Delta-QA workspace (`dqa_…`); a free
[Delta-QA](https://delta-qa.com) account gives one. Without it they are skipped, with a message saying what to
set.

```sh
export DELTAQA_API_KEY=dqa_…   # never commit it: use a secret of your CI
bundle exec rspec
```

`DELTAQA_SERVER_URL` points them to a Delta-QA server other than the SaaS. Delta-QA files each run under a commit:
`spec/support/run.rb` reads the commit, its tag, the branch and the base branch in the variables of GitHub Actions or
GitLab CI, else in git (the commit checked out, its tag, the current branch, no base branch).

## What the tests do

Four journeys through the store, each one a Vision test.

| Journey | What the shopper does, and what the test asserts | Vision checks |
|---|---|---|
| Order a tracksuit | Opens the shop (14 products), searches for *tracksuit* (2 results), adds the Delta Tech Fleece Tracksuit without a size (*Please select a size.*), then size M × 2, applies `DEMO10` in the cart ($324.00), places the order with nothing filled in (11 errors), fills in the checkout with the card `4242 4242 4242 4242`, and sees the order confirmed with a number like `GD-12345` | 8 |
| Declined card | Puts the tracksuit in the cart and pays with `4000 0000 0000 0002`: the card is declined, and the shopper stays on the checkout | 1 |
| Contact form | Opens the form, sends it empty (4 errors), then fills it in and sends it: the message gets a ticket number like `GD-T-1234` | 3 |
| Sign in | Opens the sign-in form, sends it empty (2 errors), then signs in with `demo@gooddeal.test` / `Demo1234`: the store goes back to its home page and names the account in its header | 3 |

`spec/journeys_vision_spec.rb` opens a Vision test on the browser for each journey, and calls `check` at each
step once the page shows what the test asserts. Each page is taken at 1280×800 and 390×844. The order number
(`#order-number`) and the ticket number (`#ticket-number`) change on every run, on purpose: their checks
ignore them. Each check is sent to Delta-QA as the journey goes, and the test does not wait for Delta-QA's
result. Once every test has run, `npx @delta-qa/vision wait --commit <sha>` reads it (Node.js 22 or later): it
fails when a difference awaits a judgment or was judged a bug (`UNRESOLVED`, `REJECTED`), or when Delta-QA could
not compare (`FAILED`), and prints the link to review each check. `<sha>` is the commit the tests sent:
`git rev-parse HEAD` on your machine, the pipeline's commit in CI.

## Files

| File | What it holds |
|---|---|
| `spec/support/journeys.rb` | The four journeys, each walked with the Vision test that checks it |
| `spec/journeys_vision_spec.rb` | The Vision tests: one per journey |
| `spec/support/vision.rb` | What the Vision tests share: the guard on the key, the application, the two sizes |
| `spec/support/run.rb` | The commit, tag and branches of the run |
| `spec/spec_helper.rb` | A fresh Playwright and Chrome per test: the store as base URL, a 1280×800 screen at density 1 |

## Settings

| Variable | Purpose |
|---|---|
| `PLAYGROUND_URL` | Another copy of the store; `https://delta-qa.com/playground/` when not set |
| `HEADED=1` | Shows the browser instead of running it headless |
| `PLAYWRIGHT_CLI` | The command that starts the Playwright driver; `npx --yes playwright@1.65.0` when not set |

## Links

- The store: [GoodDeal](https://delta-qa.com/playground/)
- The SDK: [Delta-QA Vision for Ruby](https://github.com/delta-qa-com/delta-qa-vision/tree/main/ruby)
