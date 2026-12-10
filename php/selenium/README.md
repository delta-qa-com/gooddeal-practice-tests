# GoodDeal with php-webdriver and PHPUnit

Selenium WebDriver tests in PHP, with php-webdriver, run by PHPUnit. The tests drive [GoodDeal](https://delta-qa.com/playground/), a free demo store made to practise test automation: nothing in it is
real, no order is placed and no payment is taken.

## Prerequisites

- PHP 8.4 or later, with the `curl` and `json` extensions, and Composer
- Google Chrome (Vision takes pages in Chrome, Chromium or Edge)
- A ChromeDriver of the same major version as your Chrome, named by `WEBDRIVER_CHROME_DRIVER`, for example the one
  Selenium Manager keeps in `~/.cache/selenium/chromedriver/`, or one from
  [Chrome for Testing](https://googlechromelabs.github.io/chrome-for-testing/)

## Installation

```sh
cd php/selenium
composer install
export WEBDRIVER_CHROME_DRIVER=/path/to/chromedriver
```

## Run the tests

The Vision tests run only when `DELTAQA_API_KEY` holds an API key of your Delta-QA workspace (`dqa_…`); a free
[Delta-QA](https://delta-qa.com) account gives one. Without it they are skipped, with a message saying what to
set.

```sh
export DELTAQA_API_KEY=dqa_…   # never commit it: use a secret of your CI
vendor/bin/phpunit
```

`DELTAQA_SERVER_URL` points them to a Delta-QA server other than the SaaS. Delta-QA files each run under a commit:
`tests/Run.php` reads the commit, its tag, the branch and the base branch in the variables of GitHub Actions or
GitLab CI, else in git (the commit checked out, its tag, the current branch, no base branch).

## What the tests do

Four journeys through the store, each one a Vision test.

| Journey | What the shopper does, and what the test asserts | Vision checks |
|---|---|---|
| Order a tracksuit | Opens the shop (14 products), searches for *tracksuit* (2 results), adds the Delta Tech Fleece Tracksuit without a size (*Please select a size.*), then size M × 2, applies `DEMO10` in the cart ($324.00), places the order with nothing filled in (11 errors), fills in the checkout with the card `4242 4242 4242 4242`, and sees the order confirmed with a number like `GD-12345` | 8 |
| Declined card | Puts the tracksuit in the cart and pays with `4000 0000 0000 0002`: the card is declined, and the shopper stays on the checkout | 1 |
| Contact form | Opens the form, sends it empty (4 errors), then fills it in and sends it: the message gets a ticket number like `GD-T-1234` | 3 |
| Sign in | Opens the sign-in form, sends it empty (2 errors), then signs in with `demo@gooddeal.test` / `Demo1234`: the store goes back to its home page and names the account in its header | 3 |

`tests/JourneysVisionTest.php` opens a Vision test on the browser for each journey, and calls `check` at each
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
| `tests/Journeys.php` | The four journeys, each walked with the Vision test that checks it |
| `tests/JourneysVisionTest.php` | The Vision tests: one per journey |
| `tests/Run.php` | The commit, tag and branches of the run |
| `tests/Browser.php` | A fresh headless Chrome per test, the store's address |
| `phpunit.xml` | The suite `vision` |

## Settings

| Variable | Purpose |
|---|---|
| `PLAYGROUND_URL` | Another copy of the store; `https://delta-qa.com/playground/` when not set |
| `HEADED=1` | Shows the browser instead of running it headless |
| `WEBDRIVER_CHROME_DRIVER` | The path of the ChromeDriver |

## Links

- The store: [GoodDeal](https://delta-qa.com/playground/)
- The SDK: [Delta-QA Vision for PHP](https://github.com/delta-qa-com/delta-qa-vision/tree/main/php)
