/** The browser of the tests: the Google Chrome installed on the machine, driven by puppeteer-core. */
import puppeteer from "puppeteer-core";
import { viewport } from "../../shared/data.cjs";

/** Launches Chrome, headless unless HEADED=1. */
export function launchChrome() {
  return puppeteer.launch({ channel: "chrome", headless: process.env.HEADED !== "1" });
}

/**
 * A page in a context of its own, so that no test sees the cart or the account of another one.
 * Screen density 1: the only density Vision takes.
 */
export async function newPage(browser) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ ...viewport, deviceScaleFactor: 1 });
  return { context, page };
}
