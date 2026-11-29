# GoodDeal practice tests in Java

End-to-end tests of **[GoodDeal](https://delta-qa.com/playground/)**, the demo store, in Java with
JUnit 5. Each folder is a Maven project of its own, with the same four journeys: order a tracksuit, a
declined card, the contact form, and sign in.

| Folder | Tool | Tests |
|---|---|---|
| [`selenium/`](selenium/) | Selenium WebDriver | `StoreVisionTest`, with `Vision.open(driver, …)` |
| [`playwright/`](playwright/) | Playwright for Java | `StoreVisionTest`, with `PlaywrightVision.open(page, …)` |

Each journey is one Vision test: it asserts what the shopper sees at each step, and sends each page to
Delta-QA Vision, at 1280 × 800 and 390 × 844. The tests run only when `DELTAQA_API_KEY` is set, and are
skipped otherwise; a free [Delta-QA](https://delta-qa.com) account gives you an API key.

## Prerequisites

- Java 17 or later, Maven 3.9 or later
- Google Chrome
- A Delta-QA API key, and the Delta-QA Vision SDK for Java
  (`com.delta-qa:delta-qa-vision-sdk-java`, its version set by the property `deltaqa.vision.version`:
  see the README of each folder)

## Run the tests

```sh
cd java/selenium     # or java/playwright
DELTAQA_API_KEY=dqa_... mvn test
```

## More

- The store: <https://delta-qa.com/playground/>
- The Delta-QA Vision SDK for Java: <https://github.com/delta-qa-com/delta-qa-vision/tree/main/java>
