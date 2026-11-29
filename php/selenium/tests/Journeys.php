<?php

declare(strict_types=1);

namespace GoodDeal\Tests;

use DeltaQa\Vision\CheckSettings;
use DeltaQa\Vision\VisionTest;
use Facebook\WebDriver\Remote\RemoteWebDriver;
use Facebook\WebDriver\Remote\RemoteWebElement;
use Facebook\WebDriver\WebDriverBy;
use Facebook\WebDriver\WebDriverExpectedCondition;
use Facebook\WebDriver\WebDriverKeys;
use PHPUnit\Framework\Assert;

/**
 * The four journeys of the GoodDeal store, each a Vision test.
 *
 * Each journey walks the store as a shopper would and asserts what the shopper sees. At each step worth a
 * picture, once the page shows what the assertions expect, it calls `$vision->check(name)`: the page goes to
 * Delta-QA. `ignore` lists the zones that change on every run, as CSS selectors.
 */
final class Journeys
{
    public const ACCEPTED_CARD = '4242 4242 4242 4242';
    public const DECLINED_CARD = '4000 0000 0000 0002';

    /** What Vision names each journey: the method, the id that recognises it across runs, the name shown. */
    public const ALL = [
        'order-tracksuit' => ['orderTracksuit', 'Order a tracksuit'],
        'declined-card' => ['declinedCard', 'Declined card'],
        'contact-form' => ['contactForm', 'Contact form'],
        'sign-in' => ['signIn', 'Sign in'],
    ];

    public function __construct(private readonly RemoteWebDriver $driver, private readonly string $baseUrl)
    {
    }

    private function visible(string $id): RemoteWebElement
    {
        return $this->driver->wait(10)->until(WebDriverExpectedCondition::visibilityOfElementLocated(WebDriverBy::id($id)));
    }

    /** The text of the element, once it contains `$part`. */
    private function textOf(string $id, string $part): string
    {
        $this->driver->wait(10)->until(WebDriverExpectedCondition::elementTextContains(WebDriverBy::id($id), $part));
        return $this->driver->findElement(WebDriverBy::id($id))->getText();
    }

    private function find(WebDriverBy $by): RemoteWebElement
    {
        return $this->driver->findElement($by);
    }

    private function clickIntoView(RemoteWebElement $element): void
    {
        $this->driver->executeScript("arguments[0].scrollIntoView({block: 'center'})", [$element]);
        $element->click();
    }

    /** Puts one Delta Tech Fleece Tracksuit, size M, in the cart, from its product page. */
    private function addTracksuitToCart(): void
    {
        $this->driver->get($this->baseUrl . 'product?id=tech-fleece-tracksuit');
        $this->textOf('product-name', 'Delta Tech Fleece Tracksuit');
        $this->find(WebDriverBy::cssSelector('input[name="size"][value="M"]'))->click();
        $this->find(WebDriverBy::id('add-to-cart'))->click();
        $this->textOf('added', 'Added 1 × Delta Tech Fleece Tracksuit');
    }

    /** Fills the checkout with a made-up address and the given test card. */
    private function fillCheckout(string $cardNumber): void
    {
        $fields = [
            'email' => 'shopper@example.com', 'full-name' => 'Alex Martin', 'address' => '12 Rue de la Paix',
            'city' => 'Paris', 'postal-code' => '75002', 'card-name' => 'Alex Martin', 'card-number' => $cardNumber,
            'card-expiry' => '12 / 30', 'card-cvc' => '123',
        ];
        foreach ($fields as $id => $value) {
            $this->find(WebDriverBy::id($id))->clear()->sendKeys($value);
        }
        // The country is a list drawn in the page, not a native <select>.
        $this->clickIntoView($this->find(WebDriverBy::id('country')));
        $this->driver->wait(10)->until(WebDriverExpectedCondition::elementToBeClickable(
            WebDriverBy::xpath('//*[@role="option"][normalize-space()="France"]')
        ))->click();
        Assert::assertSame('France', $this->find(WebDriverBy::id('country'))->getText());
        $this->clickIntoView($this->find(WebDriverBy::id('terms')));
    }

    private function placeOrder(): void
    {
        $this->clickIntoView($this->find(WebDriverBy::id('place-order')));
    }

    /** From the search to the confirmation: size M × 2, the promo code DEMO10, the accepted card. */
    public function orderTracksuit(VisionTest $vision): void
    {
        $this->driver->get($this->baseUrl);
        Assert::assertSame('Streetwear & Tracksuits (14)', $this->textOf('listing-title', '(14)'));
        $vision->check('Home');

        $this->find(WebDriverBy::id('search'))->sendKeys('tracksuit' . WebDriverKeys::ENTER);
        Assert::assertSame('2 results for “tracksuit”.', $this->textOf('search-status', 'result'));
        $vision->check('Search results');

        $this->find(WebDriverBy::partialLinkText('Delta Tech Fleece Tracksuit'))->click();
        $this->textOf('product-name', 'Delta Tech Fleece Tracksuit');
        $this->find(WebDriverBy::id('add-to-cart'))->click(); // no size chosen yet
        Assert::assertSame('Please select a size.', $this->visible('size-error')->getText());
        $vision->check('Product, size missing');

        // Size M, quantity 2: the radio sits on top of its label, so the input itself is clicked.
        $this->find(WebDriverBy::cssSelector('input[name="size"][value="M"]'))->click();
        $this->find(WebDriverBy::cssSelector('[aria-label="Increase quantity"]'))->click();
        Assert::assertSame('2', $this->find(WebDriverBy::id('quantity'))->getAttribute('value'));
        $this->find(WebDriverBy::id('add-to-cart'))->click();
        Assert::assertStringContainsString('Added 2 × Delta Tech Fleece Tracksuit (Black, M) to your cart.', $this->visible('added')->getText());
        $vision->check('Product, added to the cart');

        $this->find(WebDriverBy::linkText('View your cart'))->click();
        $this->visible('promo')->sendKeys('DEMO10');
        $this->find(WebDriverBy::cssSelector('#promo-form button[type="submit"]'))->click();
        Assert::assertSame('DEMO10 applied: 10% off your products.', $this->textOf('promo-message', 'DEMO10'));
        Assert::assertSame('$324.00', $this->find(WebDriverBy::id('cart-total'))->getText());
        $vision->check('Cart with the promo code');

        $this->find(WebDriverBy::linkText('Proceed to checkout'))->click();
        $this->placeOrder(); // nothing filled in
        Assert::assertStringStartsWith('Please check 11 fields', $this->visible('error-summary')->getText());
        $vision->check('Checkout, every error shown');

        $this->fillCheckout(self::ACCEPTED_CARD);
        Assert::assertSame('Place order — $324.00', $this->find(WebDriverBy::id('place-order'))->getText());
        $vision->check('Checkout, filled in');

        $this->placeOrder();
        $this->visible('order');
        Assert::assertSame('Thank you, Alex!', $this->find(WebDriverBy::id('order-title'))->getText());
        // The order number changes with every order, on purpose: its shape is checked, and Vision leaves it out.
        Assert::assertMatchesRegularExpression('/\AGD-\d{5}\z/', $this->find(WebDriverBy::id('order-number'))->getText());
        $vision->check('Order confirmed', new CheckSettings(ignore: ['#order-number']));
    }

    /** A declined card keeps the shopper on the checkout. */
    public function declinedCard(VisionTest $vision): void
    {
        $this->addTracksuitToCart();
        $this->driver->get($this->baseUrl . 'checkout');
        $this->visible('email');
        $this->fillCheckout(self::DECLINED_CARD);
        $this->placeOrder();
        Assert::assertStringStartsWith('Your card was declined. Nothing was charged', $this->visible('payment-declined')->getText());
        Assert::assertStringEndsWith('/checkout', $this->driver->getCurrentURL());
        $vision->check('Card declined');
    }

    /** Sends a message from the contact form. */
    public function contactForm(VisionTest $vision): void
    {
        $this->driver->get($this->baseUrl . 'contact');
        $this->visible('contact-form');
        $vision->check('Contact form');

        $send = $this->find(WebDriverBy::cssSelector('#contact-form button[type="submit"]'));
        $this->clickIntoView($send); // nothing filled in
        Assert::assertStringStartsWith('Please check 4 fields', $this->visible('error-summary')->getText());
        $vision->check('Contact form, every error shown');

        $this->find(WebDriverBy::id('contact-name'))->sendKeys('Alex Martin');
        $this->find(WebDriverBy::id('contact-email'))->sendKeys('shopper@example.com');
        $this->clickIntoView($this->find(WebDriverBy::cssSelector('input[name="topic"][value="A return"]')));
        $this->find(WebDriverBy::id('contact-message'))->sendKeys('I would like to return my tracksuit: the size is too small.');
        $this->clickIntoView($send);
        $this->visible('contact-sent');
        Assert::assertSame('Alex', $this->find(WebDriverBy::id('sent-name'))->getText());
        // The ticket number changes with every message, on purpose: its shape is checked, and Vision leaves it out.
        Assert::assertMatchesRegularExpression('/\AGD-T-\d{4}\z/', $this->find(WebDriverBy::id('ticket-number'))->getText());
        $vision->check('Message sent', new CheckSettings(ignore: ['#ticket-number']));
    }

    /** Signs in with the demo account. */
    public function signIn(VisionTest $vision): void
    {
        $this->driver->get($this->baseUrl . 'login');
        $this->visible('login-form');
        $vision->check('Sign-in form');

        $submit = $this->find(WebDriverBy::cssSelector('#login-form button[type="submit"]'));
        $submit->click(); // nothing filled in
        Assert::assertStringStartsWith('Please check 2 fields', $this->visible('error-summary')->getText());
        $vision->check('Sign-in form, every error shown');

        $this->find(WebDriverBy::id('login-email'))->sendKeys('demo@gooddeal.test');
        $this->find(WebDriverBy::id('login-password'))->sendKeys('Demo1234');
        $submit->click();
        // Signed in, the store goes back to its home page and names the account in its header.
        $this->driver->wait(10)->until(WebDriverExpectedCondition::elementTextIs(WebDriverBy::cssSelector('[data-account-link]'), 'demo@gooddeal.test'));
        Assert::assertSame('Streetwear & Tracksuits (14)', $this->textOf('listing-title', '(14)'));
        $vision->check('Home, signed in');
    }
}
