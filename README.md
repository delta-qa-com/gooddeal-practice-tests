# GoodDeal practice tests

Example end-to-end tests for **[GoodDeal](https://delta-qa.com/playground/)**, a free demo store made to
practise test automation. Use it to learn or show Playwright, Cypress, Selenium, any other tool, or
testing by hand. No sign-up is needed, and nothing is real: no order is placed, no payment is taken.

Pick your language: each folder holds the same four journeys, ready to run, for each tool of that
language. Each journey is one test with a [Delta-QA Vision](https://github.com/delta-qa-com/delta-qa-vision) check at
every step.

| Language | Folder | Tools | Vision SDK |
|---|---|---|---|
| JavaScript / TypeScript | [`js/`](js/) | Playwright, Cypress, Puppeteer, WebdriverIO, TestCafe, selenium-webdriver | [`vision/js`](https://github.com/delta-qa-com/delta-qa-vision/tree/main/js) |
| Java | [`java/`](java/) | Selenium, Playwright | [`vision/java`](https://github.com/delta-qa-com/delta-qa-vision/tree/main/java) |
| Python | [`python/`](python/) | Selenium, Playwright | [`vision/python`](https://github.com/delta-qa-com/delta-qa-vision/tree/main/python) |
| .NET | [`dotnet/`](dotnet/) | Selenium, Playwright | [`vision/dotnet`](https://github.com/delta-qa-com/delta-qa-vision/tree/main/dotnet) |
| Ruby | [`ruby/`](ruby/) | Selenium, Capybara, Playwright, Watir, Ferrum | [`vision/ruby`](https://github.com/delta-qa-com/delta-qa-vision/tree/main/ruby) |
| PHP | [`php/`](php/) | Selenium (php-webdriver) | [`vision/php`](https://github.com/delta-qa-com/delta-qa-vision/tree/main/php) |

### The four journeys

| Journey | Steps |
|---|---|
| Order a tracksuit | home, search, product (size missing, then added), cart with `DEMO10`, checkout (errors, filled in), order confirmed |
| Declined card | product, checkout, the card `4000 0000 0000 0002` refused |
| Contact form | form, every error, message sent |
| Sign in | form, every error, home signed in with the demo account |

The Vision tests take each page at 1280 × 800 and 390 × 844, and leave out the two numbers that change on
purpose. They run only when `DELTAQA_API_KEY` is set; without it they are skipped. A free
[Delta-QA](https://delta-qa.com) account gives you an API key. A few older example tests, in
`js/playwright`, `js/cypress` and `python/selenium`, need no key.

Each check is sent to Delta-QA as the test goes, and no test waits for Delta-QA's result: once every test
has run, `npx @delta-qa/vision wait --commit <sha>` reads it (Node.js 22 or later).

## The store

| Page | What to practise |
|---|---|
| [Shop](https://delta-qa.com/playground/) | product grid, search, filters by gender and category |
| [Product](https://delta-qa.com/playground/product?id=fleece-tracksuit) | colour, size required before adding to the cart, quantity |
| [Cart](https://delta-qa.com/playground/cart) | quantities, removal, totals, promo code |
| [Checkout](https://delta-qa.com/playground/checkout) | address form, country list drawn in the page, card checks, error summary |
| [Sign in](https://delta-qa.com/playground/login) | demo account, wrong password |
| [Sign up](https://delta-qa.com/playground/register) | sign-up form, field checks, password rules |
| [Contact us](https://delta-qa.com/playground/contact) | form validation, character counter, ticket number |
| [Deals](https://delta-qa.com/playground/deals) | late content, loading on scroll, animations, a pop-up over the page, a button enabled after a delay, a message that disappears, a very slow answer, an error on the first try |

### Test data

| What | Value |
|---|---|
| Demo account | `demo@gooddeal.test` / `Demo1234` |
| Promo code | `DEMO10` (10% off) |
| Accepted card | `4242 4242 4242 4242`, any future expiry, any 3 digits |
| Declined card | `4000 0000 0000 0002` |

### Why it suits automated tests

- **Every page of the shop ends identical to the eye on every visit**: no random content, no date,
  no animation, no sticky element, no ads, no cookie banner, no third-party resource.
- **Below the eye, micro-variations change a few pixels at every visit**, as a real browser does from
  one run to the next: whites, greys and black moved by one or two levels, the page moved down by 0
  or 1 pixel, product figures a fraction of a pixel aside. No one sees them; a pixel-by-pixel
  screenshot comparison reports them, and Delta-QA Vision does not. Add `?stable=1` to the address
  to keep the pixels still for the rest of the tab (`?stable=0` turns them back on).
- **Some answers take a fixed time, on purpose**, to practise waiting: search 1 s, add to cart 1 s,
  promo code 1 s, payment 2 s, sign-in 1.5 s, contact form 1 s. While the page waits, a note says
  so; once the answer has come, the page is the same as it would be without the wait. The tests
  here wait for what they check, never for a fixed time.
- **The [Deals](https://delta-qa.com/playground/deals) page is the exception, on purpose**: content
  that arrives late, animations, a pop-up over the page… Each effect is labelled with what it lets
  you practise.
- **Two values change on purpose**, to practise ignoring a dynamic zone: the order number
  (`#order-number`) and the contact ticket number (`#ticket-number`).
- **The cart lives in the browser tab** (`sessionStorage`): each test starts with an empty cart.
- **No native `<select>` or date picker**: every choice is drawn in the page, so it can be clicked
  and checked like any other element.
- **Stable ids** on every field and message.

Missing a case? [Request a practice case](https://delta-qa.com/playground/request).

## Run the tests

Each folder has its own README: prerequisites, installation, how to run the tests. Every test runs against `https://delta-qa.com/playground/`; set `PLAYGROUND_URL` to point
elsewhere.

Please keep the load light: these are examples, not load tests.

## Thanks

To Jean-François Greffier, author of *Practical Playwright Test*, for the advice behind the Playwright
examples: find elements by role and label, and use Playwright's JUnit integration in Java.

## About

GoodDeal and these examples are made by [Delta-QA](https://delta-qa.com/en/), a no-code regression
testing tool. MIT licence.
