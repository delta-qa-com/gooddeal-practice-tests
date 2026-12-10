# GoodDeal practice tests in Python

Tests of [GoodDeal](https://delta-qa.com/playground/), the demo store made to practise test automation, in Python. Every folder runs the
same four journeys — order a tracksuit, a declined card, the contact form, sign in — each one a Vision test: its
assertions say what the shopper sees, and [Delta-QA Vision](https://github.com/delta-qa-com/delta-qa-vision/tree/main/python) compares each step with the
reference of the test at two sizes; `npx @delta-qa/vision wait` gives the result once the tests have run.
Without `DELTAQA_API_KEY` the Vision tests are skipped; a free
[Delta-QA](https://delta-qa.com) account gives you an API key.

| Folder | Tools |
|---|---|
| [`selenium/`](selenium/) | Selenium WebDriver, pytest |
| [`playwright/`](playwright/) | Playwright (sync API), pytest-playwright |

Each folder is independent: its README says how to install it, run it, and what each test does.

## Quick start

```sh
cd python/playwright
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
DELTAQA_API_KEY=dqa_… .venv/bin/pytest
```

## Links

- The store: [GoodDeal](https://delta-qa.com/playground/)
- The SDK: [Delta-QA Vision for Python](https://github.com/delta-qa-com/delta-qa-vision/tree/main/python)
