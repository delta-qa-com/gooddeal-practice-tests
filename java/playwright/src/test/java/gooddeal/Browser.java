package gooddeal;

import com.microsoft.playwright.Browser.NewContextOptions;
import com.microsoft.playwright.BrowserType.LaunchOptions;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.Playwright;

/** The browser of the tests: the installed Google Chrome (channel "chrome"), driven by Playwright. */
final class Browser implements AutoCloseable {

    /** The store under test; set PLAYGROUND_URL to point elsewhere. */
    static final String STORE_URL = withTrailingSlash(System.getenv().getOrDefault("PLAYGROUND_URL", "https://delta-qa.com/playground/"));

    private final Playwright playwright;
    private final com.microsoft.playwright.Browser chrome;

    /** A new Chrome, headless unless HEADED=1. */
    Browser() {
        playwright = Playwright.create();
        chrome = playwright.chromium().launch(new LaunchOptions().setChannel("chrome").setHeadless(!"1".equals(System.getenv("HEADED"))));
    }

    /** A new page in a fresh context (an empty cart), on a laptop-sized viewport, paths relative to the store. */
    Page newPage() {
        return chrome.newContext(new NewContextOptions().setBaseURL(STORE_URL).setViewportSize(1280, 800).setDeviceScaleFactor(1)).newPage();
    }

    @Override
    public void close() {
        playwright.close();
    }

    private static String withTrailingSlash(String url) {
        return url.endsWith("/") ? url : url + "/";
    }
}
