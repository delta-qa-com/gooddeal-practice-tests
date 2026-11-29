/**
 * The browser of the tests: the Google Chrome installed on the machine, driven by its own driver
 * (Selenium Manager finds Chrome and downloads the matching ChromeDriver).
 */
import { Browser, Builder } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";
import { viewport } from "../../shared/data.cjs";

/**
 * A new Chrome for each test, so that no test sees the cart or the account of another one; headless
 * unless HEADED=1. Screen density 1: the only density Vision takes.
 */
export function startChrome() {
  const options = new chrome.Options().addArguments(`--window-size=${viewport.width},${viewport.height}`, "--force-device-scale-factor=1");
  if (process.env.HEADED !== "1") options.addArguments("--headless=new");
  return new Builder().forBrowser(Browser.CHROME).setChromeOptions(options).build();
}
