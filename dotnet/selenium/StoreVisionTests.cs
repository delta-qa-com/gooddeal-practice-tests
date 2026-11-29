using System.Text.RegularExpressions;
using DeltaQa.Vision;
using OpenQA.Selenium;
using OpenQA.Selenium.Support.UI;
using Xunit;

namespace GoodDeal;

/// <summary>
/// The four journeys of a shopper through GoodDeal, with what the shopper should see at each step and a
/// Delta-QA Vision check of the page once it shows it. Closing the Vision test waits for Delta-QA's verdict
/// and fails the test when a difference awaits a judgment.
/// </summary>
public sealed class StoreVisionTests : IDisposable
{
    private IWebDriver _driver = null!;
    private WebDriverWait _wait = null!;

    public void Dispose() => _driver?.Quit();

    [Fact(DisplayName = "order a tracksuit, from the search to the confirmation")]
    public void OrderTracksuit()
    {
        VisionTest vision = OpenVision("order-tracksuit", "Order a tracksuit");
        Open("");
        Assert.Equal("Streetwear & Tracksuits (14)", Visible(By.Id("listing-title")).Text);
        vision.Check("Home");

        Visible(By.Id("search")).SendKeys("tracksuit" + Keys.Enter);
        _wait.Until(d => d.FindElement(By.Id("search-status")).Text.Contains("for “tracksuit”"));
        vision.Check("Search results");

        Click(By.PartialLinkText("Delta Tech Fleece Tracksuit"));
        Click(By.Id("add-to-cart")); // no size chosen yet
        Assert.Equal("Please select a size.", Visible(By.Id("size-error")).Text);
        vision.Check("Product, size missing");

        ChooseSize("M");
        Click(By.CssSelector("[aria-label='Increase quantity']"));
        Assert.Equal("2", _driver.FindElement(By.Id("quantity")).GetDomProperty("value"));
        Click(By.Id("add-to-cart"));
        Assert.StartsWith("Added 2 × Delta Tech Fleece Tracksuit", Visible(By.Id("added")).Text);
        vision.Check("Product, added to the cart");

        Click(By.LinkText("View your cart"));
        Visible(By.Id("promo")).SendKeys("DEMO10");
        Click(By.CssSelector("#promo-form button[type='submit']"));
        _wait.Until(d => d.FindElement(By.Id("promo-message")).Text.Contains("DEMO10 applied"));
        Assert.True(_driver.FindElement(By.Id("cart-discount-row")).Displayed);
        vision.Check("Cart with the promo code");

        Click(By.LinkText("Proceed to checkout"));
        Click(By.Id("place-order")); // nothing filled in
        Visible(By.Id("error-summary"));
        Assert.NotEmpty(_driver.FindElements(By.CssSelector("#error-list li")));
        vision.Check("Checkout, every error shown");

        FillCheckout("4242 4242 4242 4242");
        Assert.False(_driver.FindElement(By.Id("error-summary")).Displayed);
        vision.Check("Checkout, filled in");

        Click(By.Id("place-order"));
        Visible(By.Id("order"));
        // The order number changes with every order: check its shape, and leave it out of the comparison.
        Assert.Matches(new Regex(@"^GD-\d{5}$"), _driver.FindElement(By.Id("order-number")).Text);
        vision.Check("Order confirmed", new CheckSettings { Ignore = ["#order-number"] });
        // At the end of the test, never in a finally: a failed verdict fails the test.
        vision.Close();
    }

    [Fact(DisplayName = "a declined card keeps the shopper on the checkout")]
    public void DeclinedCard()
    {
        VisionTest vision = OpenVision("declined-card", "Declined card");
        AddTracksuitToCart();
        Open("checkout");
        FillCheckout("4000 0000 0000 0002");
        Click(By.Id("place-order"));
        Assert.StartsWith("Your card was declined.", Visible(By.Id("payment-declined")).Text);
        vision.Check("Card declined");
        // At the end of the test, never in a finally: a failed verdict fails the test.
        vision.Close();
    }

    [Fact(DisplayName = "send a message from the contact form")]
    public void ContactForm()
    {
        VisionTest vision = OpenVision("contact-form", "Contact form");
        Open("contact");
        Visible(By.Id("contact-form"));
        vision.Check("Contact form");

        Click(By.CssSelector("#contact-form button[type='submit']")); // nothing filled in
        Visible(By.Id("error-summary"));
        Assert.NotEmpty(_driver.FindElements(By.CssSelector("#error-list li")));
        vision.Check("Contact form, every error shown");

        _driver.FindElement(By.Id("contact-name")).SendKeys("Alex Martin");
        _driver.FindElement(By.Id("contact-email")).SendKeys("shopper@example.com");
        Click(By.CssSelector("input[name='topic'][value='A return']"));
        _driver.FindElement(By.Id("contact-message")).SendKeys("I would like to return my tracksuit: the size is too small.");
        Click(By.CssSelector("#contact-form button[type='submit']"));
        Visible(By.Id("contact-sent"));
        Assert.Equal("A return", _driver.FindElement(By.Id("sent-topic")).Text);
        // The ticket number changes with every message: check its shape, and leave it out of the comparison.
        Assert.Matches(new Regex(@"^GD-T-\d{4}$"), _driver.FindElement(By.Id("ticket-number")).Text);
        vision.Check("Message sent", new CheckSettings { Ignore = ["#ticket-number"] });
        // At the end of the test, never in a finally: a failed verdict fails the test.
        vision.Close();
    }

    [Fact(DisplayName = "sign in with the demo account")]
    public void SignIn()
    {
        VisionTest vision = OpenVision("sign-in", "Sign in");
        Open("login");
        Visible(By.Id("login-form"));
        vision.Check("Sign-in form");

        Click(By.CssSelector("#login-form button[type='submit']")); // nothing filled in
        Visible(By.Id("error-summary"));
        Assert.NotEmpty(_driver.FindElements(By.CssSelector("#error-list li")));
        vision.Check("Sign-in form, every error shown");

        _driver.FindElement(By.Id("login-email")).SendKeys("demo@gooddeal.test");
        _driver.FindElement(By.Id("login-password")).SendKeys("Demo1234");
        Click(By.CssSelector("#login-form button[type='submit']"));
        // Signed in, the store goes back to its home page and names the account in its header.
        _wait.Until(d => d.FindElement(By.CssSelector("[data-account-link]")).GetAttribute("aria-label") == "Account, signed in as demo@gooddeal.test");
        Visible(By.Id("product-grid"));
        vision.Check("Home, signed in");
        // At the end of the test, never in a finally: a failed verdict fails the test.
        vision.Close();
    }

    /// <summary>Starts Chrome and opens the Vision test of a journey; skipped without a Delta-QA API key.</summary>
    private VisionTest OpenVision(string id, string name)
    {
        Assert.SkipUnless(VisionRun.Enabled, VisionRun.Skipped);
        _driver = Browser.Chrome();
        _wait = Waiting(_driver);
        return Vision.Open(_driver, VisionRun.Settings(id, name));
    }

    /// <summary>Puts the tracksuit, size M, in the cart from its product page.</summary>
    private void AddTracksuitToCart()
    {
        Open("product?id=tech-fleece-tracksuit");
        ChooseSize("M");
        Click(By.Id("add-to-cart"));
        Visible(By.Id("added"));
    }

    /// <summary>Fills the checkout with a made-up address and the given test card.</summary>
    private void FillCheckout(string cardNumber)
    {
        Visible(By.Id("email")).SendKeys("shopper@example.com");
        _driver.FindElement(By.Id("full-name")).SendKeys("Alex Martin");
        _driver.FindElement(By.Id("address")).SendKeys("12 Rue de la Paix");
        _driver.FindElement(By.Id("city")).SendKeys("Paris");
        _driver.FindElement(By.Id("postal-code")).SendKeys("75002");
        // The country is a list drawn in the page, not a native <select>.
        Click(By.Id("country"));
        Click(By.XPath("//*[@role='option'][normalize-space()='France']"));
        _driver.FindElement(By.Id("card-name")).SendKeys("Alex Martin");
        _driver.FindElement(By.Id("card-number")).SendKeys(cardNumber);
        _driver.FindElement(By.Id("card-expiry")).SendKeys("12 / 30");
        _driver.FindElement(By.Id("card-cvc")).SendKeys("123");
        Click(By.Id("terms"));
    }

    /// <summary>A size is a radio hidden inside its label: the shopper clicks the label.</summary>
    private void ChooseSize(string size)
    {
        Click(By.XPath($"//*[@id='sizes']//label[.//input[@name='size' and @value='{size}']]"));
        Assert.True(_driver.FindElement(By.CssSelector($"input[name='size'][value='{size}']")).Selected);
    }

    /// <summary>Waits up to 10 seconds, through a page that is still being drawn.</summary>
    private static WebDriverWait Waiting(IWebDriver driver)
    {
        var wait = new WebDriverWait(driver, TimeSpan.FromSeconds(10));
        wait.IgnoreExceptionTypes(typeof(NoSuchElementException), typeof(StaleElementReferenceException));
        return wait;
    }

    private void Open(string path) => _driver.Navigate().GoToUrl(Browser.StoreUrl + path);

    private IWebElement Visible(By locator) => _wait.Until(d =>
    {
        IWebElement element = d.FindElement(locator);
        return element.Displayed ? element : null;
    })!;

    /// <summary>Clicks an element once it can be clicked, scrolled to the middle of the window first.</summary>
    private void Click(By locator)
    {
        IWebElement element = _wait.Until(d =>
        {
            IWebElement found = d.FindElement(locator);
            return found.Displayed && found.Enabled ? found : null;
        })!;
        ((IJavaScriptExecutor)_driver).ExecuteScript("arguments[0].scrollIntoView({block: 'center'})", element);
        element.Click();
    }
}
