package gooddeal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import com.deltaqa.vision.sdk.CheckSettings;
import com.deltaqa.vision.sdk.Vision;
import com.deltaqa.vision.sdk.VisionTest;
import java.time.Duration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.Keys;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

/**
 * The four journeys of a shopper through GoodDeal, with what the shopper should see at each step and a
 * Delta-QA Vision check of the page once it shows it. Closing the Vision test waits for Delta-QA's
 * verdict and fails the test when a difference awaits a judgment.
 */
class StoreVisionTest {

    private WebDriver driver;
    private WebDriverWait wait;

    @BeforeEach
    void openChrome() {
        assumeTrue(VisionRun.enabled(), VisionRun.SKIPPED);
        driver = Browser.chrome();
        wait = new WebDriverWait(driver, Duration.ofSeconds(10));
    }

    @AfterEach
    void closeChrome() {
        if (driver != null) {
            driver.quit();
        }
    }

    @Test
    @DisplayName("order a tracksuit, from the search to the confirmation")
    void orderTracksuit() {
        try (VisionTest vision = openVision("order-tracksuit", "Order a tracksuit")) {
            open("");
            assertEquals("Streetwear & Tracksuits (14)", visible(By.id("listing-title")).getText());
            vision.check("Home");

            visible(By.id("search")).sendKeys("tracksuit", Keys.ENTER);
            wait.until(ExpectedConditions.textToBePresentInElementLocated(By.id("search-status"), "for “tracksuit”"));
            vision.check("Search results");

            click(By.partialLinkText("Delta Tech Fleece Tracksuit"));
            click(By.id("add-to-cart")); // no size chosen yet
            assertEquals("Please select a size.", visible(By.id("size-error")).getText());
            vision.check("Product, size missing");

            chooseSize("M");
            click(By.cssSelector("[aria-label='Increase quantity']"));
            assertEquals("2", driver.findElement(By.id("quantity")).getDomProperty("value"));
            click(By.id("add-to-cart"));
            assertTrue(visible(By.id("added")).getText().startsWith("Added 2 × Delta Tech Fleece Tracksuit"));
            vision.check("Product, added to the cart");

            click(By.linkText("View your cart"));
            visible(By.id("promo")).sendKeys("DEMO10");
            click(By.cssSelector("#promo-form button[type='submit']"));
            wait.until(ExpectedConditions.textToBePresentInElementLocated(By.id("promo-message"), "DEMO10 applied"));
            assertTrue(driver.findElement(By.id("cart-discount-row")).isDisplayed());
            vision.check("Cart with the promo code");

            click(By.linkText("Proceed to checkout"));
            click(By.id("place-order")); // nothing filled in
            visible(By.id("error-summary"));
            assertFalse(driver.findElements(By.cssSelector("#error-list li")).isEmpty());
            vision.check("Checkout, every error shown");

            fillCheckout("4242 4242 4242 4242");
            assertFalse(driver.findElement(By.id("error-summary")).isDisplayed());
            vision.check("Checkout, filled in");

            click(By.id("place-order"));
            visible(By.id("order"));
            // The order number changes with every order: check its shape, and leave it out of the comparison.
            assertTrue(driver.findElement(By.id("order-number")).getText().matches("GD-\\d{5}"));
            vision.check("Order confirmed", CheckSettings.ignore("#order-number"));
        }
    }

    @Test
    @DisplayName("a declined card keeps the shopper on the checkout")
    void declinedCard() {
        try (VisionTest vision = openVision("declined-card", "Declined card")) {
            addTracksuitToCart();
            open("checkout");
            fillCheckout("4000 0000 0000 0002");
            click(By.id("place-order"));
            assertTrue(visible(By.id("payment-declined")).getText().startsWith("Your card was declined."));
            vision.check("Card declined");
        }
    }

    @Test
    @DisplayName("send a message from the contact form")
    void contactForm() {
        try (VisionTest vision = openVision("contact-form", "Contact form")) {
            open("contact");
            visible(By.id("contact-form"));
            vision.check("Contact form");

            click(By.cssSelector("#contact-form button[type='submit']")); // nothing filled in
            visible(By.id("error-summary"));
            assertFalse(driver.findElements(By.cssSelector("#error-list li")).isEmpty());
            vision.check("Contact form, every error shown");

            driver.findElement(By.id("contact-name")).sendKeys("Alex Martin");
            driver.findElement(By.id("contact-email")).sendKeys("shopper@example.com");
            click(By.cssSelector("input[name='topic'][value='A return']"));
            driver.findElement(By.id("contact-message")).sendKeys("I would like to return my tracksuit: the size is too small.");
            click(By.cssSelector("#contact-form button[type='submit']"));
            visible(By.id("contact-sent"));
            assertEquals("A return", driver.findElement(By.id("sent-topic")).getText());
            // The ticket number changes with every message: check its shape, and leave it out of the comparison.
            assertTrue(driver.findElement(By.id("ticket-number")).getText().matches("GD-T-\\d{4}"));
            vision.check("Message sent", CheckSettings.ignore("#ticket-number"));
        }
    }

    @Test
    @DisplayName("sign in with the demo account")
    void signIn() {
        try (VisionTest vision = openVision("sign-in", "Sign in")) {
            open("login");
            visible(By.id("login-form"));
            vision.check("Sign-in form");

            click(By.cssSelector("#login-form button[type='submit']")); // nothing filled in
            visible(By.id("error-summary"));
            assertFalse(driver.findElements(By.cssSelector("#error-list li")).isEmpty());
            vision.check("Sign-in form, every error shown");

            driver.findElement(By.id("login-email")).sendKeys("demo@gooddeal.test");
            driver.findElement(By.id("login-password")).sendKeys("Demo1234");
            click(By.cssSelector("#login-form button[type='submit']"));
            // Signed in, the store goes back to its home page and names the account in its header.
            wait.until(ExpectedConditions.attributeToBe(By.cssSelector("[data-account-link]"), "aria-label", "Account, signed in as demo@gooddeal.test"));
            visible(By.id("product-grid"));
            vision.check("Home, signed in");
        }
    }

    /** Opens the Vision test of a journey; closing it waits for Delta-QA's verdict. */
    private VisionTest openVision(String id, String name) {
        return Vision.open(driver, VisionRun.settings(id, name));
    }

    /** Puts the tracksuit, size M, in the cart from its product page. */
    private void addTracksuitToCart() {
        open("product?id=tech-fleece-tracksuit");
        chooseSize("M");
        click(By.id("add-to-cart"));
        visible(By.id("added"));
    }

    /** Fills the checkout with a made-up address and the given test card. */
    private void fillCheckout(String cardNumber) {
        visible(By.id("email")).sendKeys("shopper@example.com");
        driver.findElement(By.id("full-name")).sendKeys("Alex Martin");
        driver.findElement(By.id("address")).sendKeys("12 Rue de la Paix");
        driver.findElement(By.id("city")).sendKeys("Paris");
        driver.findElement(By.id("postal-code")).sendKeys("75002");
        // The country is a list drawn in the page, not a native <select>.
        click(By.id("country"));
        click(By.xpath("//*[@role='option'][normalize-space()='France']"));
        driver.findElement(By.id("card-name")).sendKeys("Alex Martin");
        driver.findElement(By.id("card-number")).sendKeys(cardNumber);
        driver.findElement(By.id("card-expiry")).sendKeys("12 / 30");
        driver.findElement(By.id("card-cvc")).sendKeys("123");
        click(By.id("terms"));
    }

    /** A size is a radio hidden inside its label: the shopper clicks the label. */
    private void chooseSize(String size) {
        click(By.xpath("//*[@id='sizes']//label[.//input[@name='size' and @value='" + size + "']]"));
        assertTrue(driver.findElement(By.cssSelector("input[name='size'][value='" + size + "']")).isSelected());
    }

    private void open(String path) {
        driver.get(Browser.STORE_URL + path);
    }

    private WebElement visible(By locator) {
        return wait.until(ExpectedConditions.visibilityOfElementLocated(locator));
    }

    /** Clicks an element once it can be clicked, scrolled to the middle of the window first. */
    private void click(By locator) {
        WebElement element = wait.until(ExpectedConditions.elementToBeClickable(locator));
        ((JavascriptExecutor) driver).executeScript("arguments[0].scrollIntoView({block: 'center'})", element);
        element.click();
    }
}
