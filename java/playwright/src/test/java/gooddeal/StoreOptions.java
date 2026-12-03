package gooddeal;

import com.microsoft.playwright.Browser.NewContextOptions;
import com.microsoft.playwright.junit.Options;
import com.microsoft.playwright.junit.OptionsFactory;

/**
 * The browser of the tests, for {@code @UsePlaywright}: the installed Google Chrome (channel "chrome"),
 * headless unless HEADED=1, and for each test a fresh context (an empty cart) on a laptop-sized viewport,
 * paths relative to the store.
 */
public class StoreOptions implements OptionsFactory {

    /** The store under test; set PLAYGROUND_URL to point elsewhere. */
    static final String STORE_URL = withTrailingSlash(System.getenv().getOrDefault("PLAYGROUND_URL", "https://delta-qa.com/playground/"));

    @Override
    public Options getOptions() {
        return new Options()
            .setChannel("chrome")
            .setHeadless(!"1".equals(System.getenv("HEADED")))
            .setBaseUrl(STORE_URL)
            .setContextOptions(new NewContextOptions().setViewportSize(1280, 800).setDeviceScaleFactor(1));
    }

    private static String withTrailingSlash(String url) {
        return url.endsWith("/") ? url : url + "/";
    }
}
