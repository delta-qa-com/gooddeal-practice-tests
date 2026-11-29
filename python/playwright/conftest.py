import os

import pytest

# The store; PLAYGROUND_URL points the tests at another copy. Ends with a slash, so that "cart" stays in the store.
BASE_URL = os.environ.get("PLAYGROUND_URL", "https://delta-qa.com/playground/").rstrip("/") + "/"


@pytest.fixture(scope="session")
def browser_context_args(browser_context_args):
    """The context of pytest-playwright's `page` fixture: the store as base URL, a laptop screen, density 1."""
    return {
        **browser_context_args,
        "base_url": BASE_URL,
        "viewport": {"width": 1280, "height": 800},
        # Vision takes pages at a device pixel ratio of 1.
        "device_scale_factor": 1,
        "locale": "en-US",
    }
