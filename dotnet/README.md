# GoodDeal practice tests in .NET

End-to-end tests of **[GoodDeal](https://delta-qa.com/playground/)**, the demo store, in C# with
xUnit v3. Each folder is a project of its own, with the same four journeys: order a tracksuit, a
declined card, the contact form, and sign in.

| Folder | Tool | Tests |
|---|---|---|
| [`selenium/`](selenium/) | Selenium WebDriver | `StoreVisionTests`, with `Vision.Open(driver, …)` (package `DeltaQa.Vision`) |
| [`playwright/`](playwright/) | Playwright for .NET | `StoreVisionTests`, with `PlaywrightVision.OpenAsync(page, …)` (package `DeltaQa.Vision.Playwright`) |

Each journey is one Vision test: it asserts what the shopper sees at each step, and sends each page to
Delta-QA Vision, at 1280 × 800 and 390 × 844. The tests run only when `DELTAQA_API_KEY` is set, and are
skipped otherwise; a free [Delta-QA](https://delta-qa.com) account gives you an API key.

## Prerequisites

- The .NET 8 SDK or later
- Google Chrome
- A Delta-QA API key, and the Delta-QA Vision package of the folder (its
  version set by the property `DeltaQaVisionVersion`: see the README of each folder)

## Run the tests

```sh
cd dotnet/selenium     # or dotnet/playwright
DELTAQA_API_KEY=dqa_... dotnet test
```

## More

- The store: <https://delta-qa.com/playground/>
- The Delta-QA Vision SDK for .NET: <https://github.com/delta-qa-com/delta-qa-vision/tree/main/dotnet>
