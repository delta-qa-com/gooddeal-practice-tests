using System.Text.RegularExpressions;
using DeltaQa.Vision;
using Microsoft.Playwright;
using Xunit;
using static Microsoft.Playwright.Assertions;

namespace GoodDeal;

/// <summary>
/// The four journeys of a shopper through GoodDeal, with what the shopper should see at each step and a
/// Delta-QA Vision check of the page once it shows it. Closing the Vision test waits for Delta-QA's verdict
/// and fails the test when a difference awaits a judgment. Elements are found as a shopper or a screen reader
/// finds them: by role and accessible name, or by label. Only the order and ticket numbers, which have neither,
/// are found by id.
/// </summary>
public sealed class StoreVisionTests(Browser browser) : IClassFixture<Browser>, IAsyncDisposable
{
    private IPage _page = null!;

    public async ValueTask DisposeAsync()
    {
        if (_page is not null)
        {
            await _page.Context.CloseAsync();
        }
    }

    [Fact(DisplayName = "order a tracksuit, from the search to the confirmation")]
    public async Task OrderTracksuit()
    {
        PlaywrightVisionTest vision = await OpenVisionAsync("order-tracksuit", "Order a tracksuit");
        await _page.GotoAsync("./");
        await Expect(_page.GetByRole(AriaRole.Heading, new() { Level = 1 })).ToHaveTextAsync("Streetwear & Tracksuits (14)");
        await vision.CheckAsync("Home");

        ILocator search = _page.GetByRole(AriaRole.Searchbox, new() { Name = "Search products" });
        await search.FillAsync("tracksuit");
        await search.PressAsync("Enter");
        await Expect(_page.GetByRole(AriaRole.Status)).ToContainTextAsync("for “tracksuit”");
        await vision.CheckAsync("Search results");

        await _page.GetByRole(AriaRole.Link, new() { NameRegex = new Regex("Delta Tech Fleece Tracksuit") }).ClickAsync();
        // The product page is drawn by its script: wait for the product before using its buttons.
        await Expect(_page.GetByRole(AriaRole.Heading, new() { Level = 1 })).ToHaveTextAsync("Delta Tech Fleece Tracksuit");
        await AddToCart.ClickAsync(); // no size chosen yet
        await Expect(_page.GetByText("Please select a size.")).ToBeVisibleAsync();
        await vision.CheckAsync("Product, size missing");

        await ChooseSize("M");
        await _page.GetByLabel("Quantity", new() { Exact = true }).FillAsync("2");
        await AddToCart.ClickAsync();
        await Expect(_page.GetByRole(AriaRole.Status)).ToContainTextAsync("Added 2 × Delta Tech Fleece Tracksuit");
        await vision.CheckAsync("Product, added to the cart");

        await _page.GetByRole(AriaRole.Link, new() { Name = "View your cart" }).ClickAsync();
        await _page.GetByLabel("Promo code").FillAsync("DEMO10");
        await _page.GetByRole(AriaRole.Button, new() { Name = "Apply" }).ClickAsync();
        await Expect(_page.GetByRole(AriaRole.Status)).ToContainTextAsync("DEMO10 applied");
        await Expect(_page.GetByText("Discount (DEMO10)")).ToBeVisibleAsync();
        await vision.CheckAsync("Cart with the promo code");

        await _page.GetByRole(AriaRole.Link, new() { Name = "Proceed to checkout" }).ClickAsync();
        await PlaceOrder.ClickAsync(); // nothing filled in
        await ExpectErrorsListed();
        await vision.CheckAsync("Checkout, every error shown");

        await FillCheckout("4242 4242 4242 4242");
        await Expect(_page.GetByRole(AriaRole.Alert)).ToBeHiddenAsync();
        await vision.CheckAsync("Checkout, filled in");

        await PlaceOrder.ClickAsync();
        await Expect(_page.GetByRole(AriaRole.Heading, new() { Name = "Thank you, Alex!" })).ToBeVisibleAsync();
        // The order number changes with every order: check its shape, and leave it out of the comparison.
        await Expect(_page.Locator("#order-number")).ToHaveTextAsync(new Regex(@"^GD-\d{5}$"));
        await vision.CheckAsync("Order confirmed", new CheckSettings { Ignore = ["#order-number"] });
        // At the end of the test, never in a finally: a failed verdict fails the test.
        await vision.CloseAsync();
    }

    [Fact(DisplayName = "a declined card keeps the shopper on the checkout")]
    public async Task DeclinedCard()
    {
        PlaywrightVisionTest vision = await OpenVisionAsync("declined-card", "Declined card");
        await AddTracksuitToCart();
        await _page.GotoAsync("checkout");
        await FillCheckout("4000 0000 0000 0002");
        await PlaceOrder.ClickAsync();
        await Expect(_page.GetByRole(AriaRole.Alert)).ToContainTextAsync("Your card was declined.");
        await vision.CheckAsync("Card declined");
        // At the end of the test, never in a finally: a failed verdict fails the test.
        await vision.CloseAsync();
    }

    [Fact(DisplayName = "send a message from the contact form")]
    public async Task ContactForm()
    {
        PlaywrightVisionTest vision = await OpenVisionAsync("contact-form", "Contact form");
        await _page.GotoAsync("contact");
        await Expect(_page.GetByRole(AriaRole.Heading, new() { Name = "Send us a message" })).ToBeVisibleAsync();
        await vision.CheckAsync("Contact form");

        await SendMessage.ClickAsync(); // nothing filled in
        await ExpectErrorsListed();
        await vision.CheckAsync("Contact form, every error shown");

        await _page.GetByLabel("Your name").FillAsync("Alex Martin");
        await _page.GetByLabel("Email").FillAsync("shopper@example.com");
        await _page.GetByLabel("A return").CheckAsync();
        await _page.GetByLabel("Message", new() { Exact = true }).FillAsync("I would like to return my tracksuit: the size is too small.");
        await SendMessage.ClickAsync();
        await Expect(_page.GetByRole(AriaRole.Status)).ToContainTextAsync("your message is ticket");
        // The details of the message: "Topic" is the first term of the list, its value the first definition.
        await Expect(_page.GetByRole(AriaRole.Definition).First).ToHaveTextAsync("A return");
        // The ticket number changes with every message: check its shape, and leave it out of the comparison.
        await Expect(_page.Locator("#ticket-number")).ToHaveTextAsync(new Regex(@"^GD-T-\d{4}$"));
        await vision.CheckAsync("Message sent", new CheckSettings { Ignore = ["#ticket-number"] });
        // At the end of the test, never in a finally: a failed verdict fails the test.
        await vision.CloseAsync();
    }

    [Fact(DisplayName = "sign in with the demo account")]
    public async Task SignIn()
    {
        PlaywrightVisionTest vision = await OpenVisionAsync("sign-in", "Sign in");
        await _page.GotoAsync("login");
        await Expect(_page.GetByRole(AriaRole.Heading, new() { Name = "Sign in", Level = 1 })).ToBeVisibleAsync();
        await vision.CheckAsync("Sign-in form");

        await SignInButton.ClickAsync(); // nothing filled in
        await ExpectErrorsListed();
        await vision.CheckAsync("Sign-in form, every error shown");

        await _page.GetByLabel("Email").FillAsync("demo@gooddeal.test");
        await _page.GetByLabel("Password", new() { Exact = true }).FillAsync("Demo1234");
        await SignInButton.ClickAsync();
        // Signed in, the store goes back to its home page and names the account in its header.
        await Expect(_page.GetByRole(AriaRole.Link, new() { Name = "Account, signed in as demo@gooddeal.test" })).ToBeVisibleAsync();
        await Expect(_page.GetByRole(AriaRole.Heading, new() { Level = 1 })).ToHaveTextAsync("Streetwear & Tracksuits (14)");
        await vision.CheckAsync("Home, signed in");
        // At the end of the test, never in a finally: a failed verdict fails the test.
        await vision.CloseAsync();
    }

    /// <summary>Opens a page and the Vision test of a journey on it; skipped without a Delta-QA API key.</summary>
    private async Task<PlaywrightVisionTest> OpenVisionAsync(string id, string name)
    {
        Assert.SkipUnless(VisionRun.Enabled, VisionRun.Skipped);
        _page = await browser.NewPageAsync();
        return await PlaywrightVision.OpenAsync(_page, VisionRun.Settings(id, name));
    }

    /// <summary>Puts the tracksuit, size M, in the cart from its product page.</summary>
    private async Task AddTracksuitToCart()
    {
        await _page.GotoAsync("product?id=tech-fleece-tracksuit");
        await Expect(_page.GetByRole(AriaRole.Heading, new() { Level = 1 })).ToHaveTextAsync("Delta Tech Fleece Tracksuit");
        await ChooseSize("M");
        await AddToCart.ClickAsync();
        await Expect(_page.GetByRole(AriaRole.Status)).ToContainTextAsync("Added");
    }

    /// <summary>Fills the checkout with a made-up address and the given test card.</summary>
    private async Task FillCheckout(string cardNumber)
    {
        await _page.GetByLabel("Email").FillAsync("shopper@example.com");
        await _page.GetByLabel("Full name").FillAsync("Alex Martin");
        await _page.GetByLabel("Street address", new() { Exact = true }).FillAsync("12 Rue de la Paix");
        await _page.GetByLabel("City", new() { Exact = true }).FillAsync("Paris");
        await _page.GetByLabel("ZIP / Postal code", new() { Exact = true }).FillAsync("75002");
        // The country is a list drawn in the page, not a native <select>.
        await _page.GetByRole(AriaRole.Button, new() { NameRegex = new Regex("Country") }).ClickAsync();
        await _page.GetByRole(AriaRole.Option, new() { Name = "France" }).ClickAsync();
        await _page.GetByLabel("Name on card").FillAsync("Alex Martin");
        await _page.GetByLabel("Card number").FillAsync(cardNumber);
        await _page.GetByLabel(new Regex("Expiry date")).FillAsync("12 / 30");
        await _page.GetByLabel(new Regex("Security code")).FillAsync("123");
        await _page.GetByLabel("I accept the terms of sale").CheckAsync();
    }

    /// <summary>The error summary of an empty form: an alert that lists at least one error.</summary>
    private async Task ExpectErrorsListed()
    {
        ILocator summary = _page.GetByRole(AriaRole.Alert);
        await Expect(summary).ToBeVisibleAsync();
        await Expect(summary.GetByRole(AriaRole.Listitem)).Not.ToHaveCountAsync(0);
    }

    private Task ChooseSize(string size) =>
        _page.GetByRole(AriaRole.Radio, new() { Name = size, Exact = true }).CheckAsync();

    private ILocator AddToCart => _page.GetByRole(AriaRole.Button, new() { Name = "Add to Cart" });

    private ILocator PlaceOrder => _page.GetByRole(AriaRole.Button, new() { Name = "Place order" });

    private ILocator SendMessage => _page.GetByRole(AriaRole.Button, new() { Name = "Send message" });

    private ILocator SignInButton => _page.GetByRole(AriaRole.Button, new() { Name = "Sign in" });
}
