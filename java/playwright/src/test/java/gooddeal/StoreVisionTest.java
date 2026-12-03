package gooddeal;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import com.deltaqa.vision.sdk.CheckSettings;
import com.deltaqa.vision.sdk.PlaywrightVision;
import com.deltaqa.vision.sdk.VisionTest;
import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.junit.UsePlaywright;
import com.microsoft.playwright.options.AriaRole;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * The four journeys of a shopper through GoodDeal, with what the shopper should see at each step and a
 * Delta-QA Vision check of the page once it shows it. Closing the Vision test waits for Delta-QA's
 * verdict and fails the test when a difference awaits a judgment.
 *
 * <p>Playwright's JUnit integration ({@code @UsePlaywright}) gives each test a {@link Page} in a fresh
 * context. Elements are found as a shopper or a screen reader finds them: by role and accessible name,
 * or by label. Only the order and ticket numbers, which have neither, are found by id.
 */
@UsePlaywright(StoreOptions.class)
class StoreVisionTest {

    private Page page;

    @BeforeAll
    static void needsApiKey() {
        assumeTrue(VisionRun.enabled(), VisionRun.SKIPPED);
    }

    @BeforeEach
    void usePage(Page page) {
        this.page = page;
    }

    @Test
    @DisplayName("order a tracksuit, from the search to the confirmation")
    void orderTracksuit() {
        try (VisionTest vision = openVision("order-tracksuit", "Order a tracksuit")) {
            page.navigate("./");
            assertThat(page.getByRole(AriaRole.HEADING, new Page.GetByRoleOptions().setLevel(1))).hasText("Streetwear & Tracksuits (14)");
            vision.check("Home");

            Locator search = page.getByRole(AriaRole.SEARCHBOX, new Page.GetByRoleOptions().setName("Search products"));
            search.fill("tracksuit");
            search.press("Enter");
            assertThat(page.getByRole(AriaRole.STATUS)).containsText("for “tracksuit”");
            vision.check("Search results");

            page.getByRole(AriaRole.LINK, new Page.GetByRoleOptions().setName(Pattern.compile("Delta Tech Fleece Tracksuit"))).click();
            // The product page is drawn by its script: wait for the product before using its buttons.
            assertThat(productName()).hasText("Delta Tech Fleece Tracksuit");
            addToCart().click(); // no size chosen yet
            assertThat(page.getByText("Please select a size.")).isVisible();
            vision.check("Product, size missing");

            chooseSize("M");
            page.getByLabel("Quantity", new Page.GetByLabelOptions().setExact(true)).fill("2");
            addToCart().click();
            assertThat(page.getByRole(AriaRole.STATUS)).containsText("Added 2 × Delta Tech Fleece Tracksuit");
            vision.check("Product, added to the cart");

            page.getByRole(AriaRole.LINK, new Page.GetByRoleOptions().setName("View your cart")).click();
            page.getByLabel("Promo code").fill("DEMO10");
            page.getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName("Apply")).click();
            assertThat(page.getByRole(AriaRole.STATUS)).containsText("DEMO10 applied");
            assertThat(page.getByText("Discount (DEMO10)")).isVisible();
            vision.check("Cart with the promo code");

            page.getByRole(AriaRole.LINK, new Page.GetByRoleOptions().setName("Proceed to checkout")).click();
            placeOrder().click(); // nothing filled in
            assertErrorsListed();
            vision.check("Checkout, every error shown");

            fillCheckout("4242 4242 4242 4242");
            assertThat(page.getByRole(AriaRole.ALERT)).isHidden();
            vision.check("Checkout, filled in");

            placeOrder().click();
            assertThat(page.getByRole(AriaRole.HEADING, new Page.GetByRoleOptions().setName("Thank you, Alex!"))).isVisible();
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
            assertThat(page.getByRole(AriaRole.ALERT)).containsText("Your card was declined.");
            vision.check("Card declined");
        }
    }

    @Test
    @DisplayName("send a message from the contact form")
    void contactForm() {
        try (VisionTest vision = openVision("contact-form", "Contact form")) {
            page.navigate("contact");
            assertThat(page.getByRole(AriaRole.HEADING, new Page.GetByRoleOptions().setName("Send us a message"))).isVisible();
            vision.check("Contact form");

            sendMessage().click(); // nothing filled in
            assertErrorsListed();
            vision.check("Contact form, every error shown");

            page.getByLabel("Your name").fill("Alex Martin");
            page.getByLabel("Email").fill("shopper@example.com");
            page.getByLabel("A return").check();
            page.getByLabel("Message", new Page.GetByLabelOptions().setExact(true)).fill("I would like to return my tracksuit: the size is too small.");
            sendMessage().click();
            assertThat(page.getByRole(AriaRole.STATUS)).containsText("your message is ticket");
            // The details of the message: "Topic" is the first term of the list, its value the first definition.
            assertThat(page.getByRole(AriaRole.DEFINITION).first()).hasText("A return");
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
            assertThat(page.getByRole(AriaRole.HEADING, new Page.GetByRoleOptions().setName("Sign in").setLevel(1))).isVisible();
            vision.check("Sign-in form");

            signInButton().click(); // nothing filled in
            assertErrorsListed();
            vision.check("Sign-in form, every error shown");

            page.getByLabel("Email").fill("demo@gooddeal.test");
            page.getByLabel("Password", new Page.GetByLabelOptions().setExact(true)).fill("Demo1234");
            signInButton().click();
            // Signed in, the store goes back to its home page and names the account in its header.
            assertThat(page.getByRole(AriaRole.LINK, new Page.GetByRoleOptions().setName("Account, signed in as demo@gooddeal.test"))).isVisible();
            assertThat(page.getByRole(AriaRole.HEADING, new Page.GetByRoleOptions().setLevel(1))).hasText("Streetwear & Tracksuits (14)");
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
        assertThat(productName()).hasText("Delta Tech Fleece Tracksuit");
        chooseSize("M");
        addToCart().click();
        assertThat(page.getByRole(AriaRole.STATUS)).containsText("Added");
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

    /** The error summary of an empty form: an alert that lists at least one error. */
    private void assertErrorsListed() {
        Locator summary = page.getByRole(AriaRole.ALERT);
        assertThat(summary).isVisible();
        assertThat(summary.getByRole(AriaRole.LISTITEM)).not().hasCount(0);
    }

    private void chooseSize(String size) {
        page.getByRole(AriaRole.RADIO, new Page.GetByRoleOptions().setName(size).setExact(true)).check();
    }

    private Locator productName() {
        return page.getByRole(AriaRole.HEADING, new Page.GetByRoleOptions().setLevel(1));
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
