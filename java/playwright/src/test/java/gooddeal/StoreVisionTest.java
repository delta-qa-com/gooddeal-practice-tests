package gooddeal;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import com.deltaqa.vision.sdk.CheckSettings;
import com.deltaqa.vision.sdk.PlaywrightVision;
import com.deltaqa.vision.sdk.VisionTest;
import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.AriaRole;
import java.util.regex.Pattern;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * The four journeys of a shopper through GoodDeal, with what the shopper should see at each step and a
 * Delta-QA Vision check of the page once it shows it. Closing the Vision test waits for Delta-QA's
 * verdict and fails the test when a difference awaits a judgment.
 */
class StoreVisionTest {

    private static Browser browser;
    private Page page;

    @BeforeAll
    static void openChrome() {
        if (VisionRun.enabled()) {
            browser = new Browser();
        }
    }

    @AfterAll
    static void closeChrome() {
        if (browser != null) {
            browser.close();
        }
    }

    @BeforeEach
    void openPage() {
        assumeTrue(VisionRun.enabled(), VisionRun.SKIPPED);
        page = browser.newPage();
    }

    @AfterEach
    void closePage() {
        if (page != null) {
            page.context().close();
        }
    }

    @Test
    @DisplayName("order a tracksuit, from the search to the confirmation")
    void orderTracksuit() {
        try (VisionTest vision = openVision("order-tracksuit", "Order a tracksuit")) {
            page.navigate("./");
            assertThat(page.locator("#listing-title")).hasText("Streetwear & Tracksuits (14)");
            vision.check("Home");

            Locator search = page.getByRole(AriaRole.SEARCHBOX, new Page.GetByRoleOptions().setName("Search products"));
            search.fill("tracksuit");
            search.press("Enter");
            assertThat(page.locator("#search-status")).containsText("for “tracksuit”");
            vision.check("Search results");

            page.getByRole(AriaRole.LINK, new Page.GetByRoleOptions().setName(Pattern.compile("Delta Tech Fleece Tracksuit"))).click();
            addToCart().click(); // no size chosen yet
            assertThat(page.locator("#size-error")).hasText("Please select a size.");
            vision.check("Product, size missing");

            chooseSize("M");
            page.getByLabel("Quantity", new Page.GetByLabelOptions().setExact(true)).fill("2");
            addToCart().click();
            assertThat(page.locator("#added")).containsText("Added 2 × Delta Tech Fleece Tracksuit");
            vision.check("Product, added to the cart");

            page.getByRole(AriaRole.LINK, new Page.GetByRoleOptions().setName("View your cart")).click();
            page.getByLabel("Promo code").fill("DEMO10");
            page.getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName("Apply")).click();
            assertThat(page.locator("#promo-message")).containsText("DEMO10 applied");
            assertThat(page.locator("#cart-discount-row")).isVisible();
            vision.check("Cart with the promo code");

            page.getByRole(AriaRole.LINK, new Page.GetByRoleOptions().setName("Proceed to checkout")).click();
            placeOrder().click(); // nothing filled in
            assertThat(page.locator("#error-summary")).isVisible();
            assertThat(page.locator("#error-list li")).not().hasCount(0);
            vision.check("Checkout, every error shown");

            fillCheckout("4242 4242 4242 4242");
            assertThat(page.locator("#error-summary")).isHidden();
            vision.check("Checkout, filled in");

            placeOrder().click();
            assertThat(page.locator("#order")).isVisible();
            // The order number changes with every order: check its shape, and leave it out of the comparison.
            assertThat(page.locator("#order-number")).hasText(Pattern.compile("^GD-\\d{5}$"));
            vision.check("Order confirmed", CheckSettings.ignore("#order-number"));
        }
    }

    @Test
    @DisplayName("a declined card keeps the shopper on the checkout")
    void declinedCard() {
        try (VisionTest vision = openVision("declined-card", "Declined card")) {
            addTracksuitToCart();
            page.navigate("checkout");
            fillCheckout("4000 0000 0000 0002");
            placeOrder().click();
            assertThat(page.locator("#payment-declined")).containsText("Your card was declined.");
            vision.check("Card declined");
        }
    }

    @Test
    @DisplayName("send a message from the contact form")
    void contactForm() {
        try (VisionTest vision = openVision("contact-form", "Contact form")) {
            page.navigate("contact");
            assertThat(page.locator("#contact-form")).isVisible();
            vision.check("Contact form");

            sendMessage().click(); // nothing filled in
            assertThat(page.locator("#error-summary")).isVisible();
            assertThat(page.locator("#error-list li")).not().hasCount(0);
            vision.check("Contact form, every error shown");

            page.getByLabel("Your name").fill("Alex Martin");
            page.getByLabel("Email").fill("shopper@example.com");
            page.getByLabel("A return").check();
            page.getByLabel("Message", new Page.GetByLabelOptions().setExact(true)).fill("I would like to return my tracksuit: the size is too small.");
            sendMessage().click();
            assertThat(page.locator("#contact-sent")).isVisible();
            assertThat(page.locator("#sent-topic")).hasText("A return");
            // The ticket number changes with every message: check its shape, and leave it out of the comparison.
            assertThat(page.locator("#ticket-number")).hasText(Pattern.compile("^GD-T-\\d{4}$"));
            vision.check("Message sent", CheckSettings.ignore("#ticket-number"));
        }
    }

    @Test
    @DisplayName("sign in with the demo account")
    void signIn() {
        try (VisionTest vision = openVision("sign-in", "Sign in")) {
            page.navigate("login");
            assertThat(page.locator("#login-form")).isVisible();
            vision.check("Sign-in form");

            signInButton().click(); // nothing filled in
            assertThat(page.locator("#error-summary")).isVisible();
            assertThat(page.locator("#error-list li")).not().hasCount(0);
            vision.check("Sign-in form, every error shown");

            page.getByLabel("Email").fill("demo@gooddeal.test");
            page.getByLabel("Password", new Page.GetByLabelOptions().setExact(true)).fill("Demo1234");
            signInButton().click();
            // Signed in, the store goes back to its home page and names the account in its header.
            assertThat(page.getByRole(AriaRole.LINK, new Page.GetByRoleOptions().setName("Account, signed in as demo@gooddeal.test"))).isVisible();
            assertThat(page.locator("#product-grid")).isVisible();
            vision.check("Home, signed in");
        }
    }

    /** Opens the Vision test of a journey; closing it waits for Delta-QA's verdict. */
    private VisionTest openVision(String id, String name) {
        return PlaywrightVision.open(page, VisionRun.settings(id, name));
    }

    /** Puts the tracksuit, size M, in the cart from its product page. */
    private void addTracksuitToCart() {
        page.navigate("product?id=tech-fleece-tracksuit");
        chooseSize("M");
        addToCart().click();
        assertThat(page.locator("#added")).isVisible();
    }

    /** Fills the checkout with a made-up address and the given test card. */
    private void fillCheckout(String cardNumber) {
        page.getByLabel("Email").fill("shopper@example.com");
        page.getByLabel("Full name").fill("Alex Martin");
        page.getByLabel("Street address", new Page.GetByLabelOptions().setExact(true)).fill("12 Rue de la Paix");
        page.getByLabel("City", new Page.GetByLabelOptions().setExact(true)).fill("Paris");
        page.getByLabel("ZIP / Postal code", new Page.GetByLabelOptions().setExact(true)).fill("75002");
        // The country is a list drawn in the page, not a native <select>.
        page.getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName(Pattern.compile("Country"))).click();
        page.getByRole(AriaRole.OPTION, new Page.GetByRoleOptions().setName("France")).click();
        page.getByLabel("Name on card").fill("Alex Martin");
        page.getByLabel("Card number").fill(cardNumber);
        page.getByLabel(Pattern.compile("Expiry date")).fill("12 / 30");
        page.getByLabel(Pattern.compile("Security code")).fill("123");
        page.getByLabel("I accept the terms of sale").check();
    }

    private void chooseSize(String size) {
        page.locator("#sizes label", new Page.LocatorOptions().setHasText(Pattern.compile("^" + size + "$"))).click();
    }

    private Locator addToCart() {
        return page.getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName("Add to Cart"));
    }

    private Locator placeOrder() {
        return page.getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName("Place order"));
    }

    private Locator sendMessage() {
        return page.getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName("Send message"));
    }

    private Locator signInButton() {
        return page.getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName("Sign in"));
    }
}
