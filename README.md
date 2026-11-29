# GoodDeal practice tests

Example end-to-end tests for **[GoodDeal](https://delta-qa.com/playground/)**, a free demo store made to
practise test automation. Use it to learn or show Playwright, Cypress, Selenium, any other tool, or
testing by hand. No sign-up is needed, and nothing is real: no order is placed, no payment is taken.

| Folder | Tool | Tests |
|---|---|---|
| [`playwright/`](playwright/) | Playwright (TypeScript) | shop, cart, checkout, sign-in, screenshot comparison |
| [`cypress/`](cypress/) | Cypress (JavaScript) | size check, promo code, sign-in, order |
| [`selenium-python/`](selenium-python/) | Selenium + pytest | size check, promo code, sign-in, order |

## The store

| Page | What to practise |
|---|---|
| [Shop](https://delta-qa.com/playground/) | product grid, search, filters by gender and category |
| [Product](https://delta-qa.com/playground/product?id=tech-fleece-tracksuit) | colour, size required before adding to the cart, quantity |
| [Cart](https://delta-qa.com/playground/cart) | quantities, removal, totals, promo code |
| [Checkout](https://delta-qa.com/playground/checkout) | address form, country list drawn in the page, card checks, error summary |
| [Sign in](https://delta-qa.com/playground/login) | demo account, wrong password |
| [Join Us](https://delta-qa.com/playground/register) | sign-up form, field checks, password rules |
| [Contact us](https://delta-qa.com/playground/contact) | form validation, character counter, ticket number |

### Test data

| What | Value |
|---|---|
| Demo account | `demo@gooddeal.test` / `Demo1234` |
| Promo code | `DEMO10` (10% off) |
| Accepted card | `4242 4242 4242 4242`, any future expiry, any 3 digits |
| Declined card | `4000 0000 0000 0002` |

### Why it suits automated tests

- **Every page is identical on every visit**: no random content, no date, no animation, no sticky
  element, no ads, no cookie banner, no third-party resource. A screenshot comparison stays green
  until the page really changes.
- **Two values change on purpose**, to practise ignoring a dynamic zone: the order number
  (`#order-number`) and the contact ticket number (`#ticket-number`).
- **The cart lives in the browser tab** (`sessionStorage`): each test starts with an empty cart.
- **No native `<select>` or date picker**: every choice is drawn in the page, so it can be clicked
  and checked like any other element.
- **Stable ids** on every field and message.

Missing a case? [Request a practice case](https://delta-qa.com/playground/request).

## Run the tests

Each folder runs against `https://delta-qa.com/playground/`; set `GOODDEAL_URL` to point elsewhere.

```sh
# Playwright
cd playwright && npm install && npx playwright install chromium
npx playwright test --update-snapshots   # first run: takes the screenshot baselines
npx playwright test

# Cypress
cd cypress && npm install && npx cypress run

# Selenium (Python 3.9+, Chrome installed)
cd selenium-python && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/pytest
```

Please keep the load light: these are examples, not load tests.

## About

GoodDeal and these examples are made by [Delta-QA](https://delta-qa.com/en/), a no-code regression
testing tool. MIT licence.
