# GoodDeal with Playwright (Java)

End-to-end tests of **[GoodDeal](https://delta-qa.com/playground/)**, the demo store, with Playwright for
Java, JUnit 5 and Google Chrome. Each of the four journeys is one Vision test (`StoreVisionTest`): each
step asserts what the shopper sees, then sends the page to
[Delta-QA Vision](https://github.com/delta-qa-com/delta-qa-vision/tree/main/java), which compares it with
the reference of the test; `npx @delta-qa/vision wait` gives the result once the tests have run.

## Prerequisites

- Java 17 or later, Maven 3.9 or later
- Google Chrome. The tests launch it through Playwright's `chrome` channel, so no Playwright browser is
  downloaded (the `pom.xml` sets `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` for the tests).
- A Delta-QA API key: a free [Delta-QA](https://delta-qa.com) account gives one.

## Installation

```sh
cd java/playwright
mvn test-compile
```

### Delta-QA Vision SDK version

The tests depend on `com.delta-qa:delta-qa-vision-sdk-java`. Its version is the property
`deltaqa.vision.version` of [`pom.xml`](pom.xml), the range `[0.0.1-beta2,)`: Maven takes the latest
release of the SDK on Maven Central, beta releases included. To pin one, set the property in the file or
on the command line (`mvn test -Ddeltaqa.vision.version=X.Y.Z`).

## Run the tests

```sh
DELTAQA_API_KEY=dqa_... mvn test
```

The Vision tests run only when `DELTAQA_API_KEY` is set. Without it, JUnit skips them with the message
*"Vision tests skipped: set DELTAQA_API_KEY…"*. A free [Delta-QA](https://delta-qa.com) account gives you an
API key.

| Variable | Purpose |
|---|---|
| `PLAYGROUND_URL` | The store under test; `https://delta-qa.com/playground/` when not set |
| `HEADED` | `1` to watch Chrome; headless when not set |
| `DELTAQA_API_KEY` | An API key of your Delta-QA workspace: turns the Vision tests on |
| `DELTAQA_SERVER_URL` | Your Delta-QA server; Delta-QA's cloud when not set |

## What each test does

[`StoreVisionTest.java`](src/test/java/gooddeal/StoreVisionTest.java) walks the four journeys. A Vision
check is taken at each step named below, once the page shows what the test asserts, at two sizes: 1280 ×
800 (a laptop) and 390 × 844 (a phone).

| Test | Steps | What the test asserts |
|---|---|---|
| Order a tracksuit | Home · Search results · Product, size missing · Product, added to the cart · Cart with the promo code · Checkout, every error shown · Checkout, filled in · Order confirmed | 14 products on the home page; the search finds the tracksuit; *Please select a size.* before a size is chosen; 2 × size M added; `DEMO10` applied with its discount; the empty checkout lists its errors; the card `4242 4242 4242 4242` places an order numbered `GD-` and 5 digits |
| Declined card | Card declined | The card `4000 0000 0000 0002` is declined and the shopper stays on the checkout |
| Contact form | Contact form · Contact form, every error shown · Message sent | The empty form lists its errors; the message is sent with the topic *A return* and a ticket numbered `GD-T-` and 4 digits |
| Sign in | Sign-in form · Sign-in form, every error shown · Home, signed in | The empty form lists its errors; `demo@gooddeal.test` / `Demo1234` signs in and the header names the account |

The order number (`#order-number`) and the ticket number (`#ticket-number`) change at every run: the
Vision checks leave them out of the comparison.

The tests use Playwright's JUnit integration: `@UsePlaywright` gives each test a `Page` in a fresh
context, set up by [`StoreOptions.java`](src/test/java/gooddeal/StoreOptions.java). They find elements
as a shopper or a screen reader does, by role and accessible name (`getByRole`) or by label
(`getByLabel`). Only the order and ticket numbers, which have neither, are found by id.

### With a suite that starts Playwright itself

Vision takes the `Page` of any Playwright test, wherever it comes from. In a suite that creates Playwright
and its browser by hand, open the Vision test on that page:

```java
try (Playwright playwright = Playwright.create()) {
    Page page = playwright.chromium().launch().newPage();
    VisionTest vision = PlaywrightVision.open(page, settings);
    page.navigate("https://delta-qa.com/playground/");
    vision.check("Home");
}
```

Each check is sent to Delta-QA as the journey goes, and the test does not wait for Delta-QA's result.
Once every test has run, `npx @delta-qa/vision wait --commit <sha>` reads it (Node.js 22 or later): it
fails when a difference awaits a judgment or was judged a bug (`UNRESOLVED`, `REJECTED`), or when
Delta-QA could not compare (`FAILED`), and prints the link to review each check. `<sha>` is the commit
the tests sent: `git rev-parse HEAD` on your machine, the pipeline's commit in CI.

## The commit, the tag and the branches

[`VisionRun.java`](src/test/java/gooddeal/VisionRun.java) gives Delta-QA the commit tested, its tag and
its branches:

- in **GitHub Actions**: `GITHUB_SHA`, `GITHUB_REF_NAME` (tag or branch), `GITHUB_HEAD_REF`, `GITHUB_BASE_REF`;
- in **GitLab CI**: `CI_COMMIT_SHA`, `CI_COMMIT_TAG`, `CI_MERGE_REQUEST_SOURCE_BRANCH_NAME` or
  `CI_COMMIT_BRANCH`, `CI_MERGE_REQUEST_TARGET_BRANCH_NAME`;
- elsewhere, from git: `git rev-parse HEAD`, the tag of the commit if any, the current branch, and no
  base branch.

## More

- The store: <https://delta-qa.com/playground/>
- The Delta-QA Vision SDK for Java: <https://github.com/delta-qa-com/delta-qa-vision/tree/main/java>
- The same tests with Selenium: [`../selenium/`](../selenium/)
