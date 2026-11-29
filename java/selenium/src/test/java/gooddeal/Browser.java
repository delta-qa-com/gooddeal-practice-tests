package gooddeal;

import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;

/** The browser of the tests: the installed Google Chrome, driven by ChromeDriver. */
final class Browser {

    /** The store under test; set PLAYGROUND_URL to point elsewhere. */
    static final String STORE_URL = withTrailingSlash(System.getenv().getOrDefault("PLAYGROUND_URL", "https://delta-qa.com/playground/"));

    private Browser() {
    }

    /** A new Chrome, headless unless HEADED=1, on a laptop-sized window. Selenium Manager finds ChromeDriver. */
    static WebDriver chrome() {
        ChromeOptions options = new ChromeOptions().addArguments("--window-size=1280,800", "--force-device-scale-factor=1");
        if (!"1".equals(System.getenv("HEADED"))) {
            options.addArguments("--headless=new");
        }
        return new ChromeDriver(options);
    }

    private static String withTrailingSlash(String url) {
        return url.endsWith("/") ? url : url + "/";
    }
}
