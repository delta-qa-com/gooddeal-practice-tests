/*
 * The four journeys of the store with Delta-QA Vision: each test opens a Vision test with cy.visionOpen,
 * plays the journey, sends the page to Delta-QA at each step with cy.visionCheck, once the page shows what
 * the assertions expect, and closes the Vision test with cy.visionClose: it waits for Delta-QA's verdict and
 * fails the test when a difference awaits a judgment. A journey that fails before its end has its Vision
 * test closed after it.
 *
 * Skipped without DELTAQA_API_KEY. Chrome only: run with --browser chrome.
 */
import '@delta-qa/vision/cypress';
import { account, cards, changing, contact, product, promoCode, shopper } from '../../../shared/data.cjs';

const firstName = shopper.fullName.split(' ')[0];

/** Chooses the size and the quantity on the product page, and adds the product to the cart. */
function addToCart(quantity) {
  cy.contains('#sizes label', new RegExp(`^${product.size}$`)).click();
  // Select all, then type: emptied, the quantity field would put back 1.
  cy.get('#quantity').type(`{selectall}${quantity}`).should('have.value', String(quantity));
  cy.get('#add-to-cart').click();
  cy.get('#added').should('contain', `Added ${quantity} × ${product.name}`);
}

/** Fills the checkout with the made-up shopper and the given test card. */
function fillCheckout(cardNumber) {
  cy.get('#email').type(shopper.email);
  cy.get('#full-name').type(shopper.fullName);
  cy.get('#address').type(shopper.address);
  cy.get('#city').type(shopper.city);
  cy.get('#postal-code').type(shopper.postalCode);
  // The country list is drawn in the page, not a native <select>.
  cy.get('#country').click();
  cy.contains('#country-options li', shopper.country).click();
  cy.get('#card-name').type(shopper.fullName);
  cy.get('#card-number').type(cardNumber);
  cy.get('#card-expiry').type(shopper.cardExpiry);
  cy.get('#card-cvc').type(shopper.cardCvc);
  cy.get('#terms').check();
  cy.get('#country').should('have.text', shopper.country);
}

const visionEnabled = Cypress.expose('visionEnabled');
const suite = visionEnabled ? describe : describe.skip;

suite(visionEnabled ? 'GoodDeal journeys with Vision' : `GoodDeal journeys with Vision — ${Cypress.expose('visionSkipReason')}`, () => {
  /** Opens the Vision test of the journey before it, closes it after its last check. */
  const withVision = (journey, play) => () => {
    cy.visionOpen(Cypress.expose('visionSettings')[journey]);
    play();
    cy.visionClose();
  };

  it('orders a tracksuit, from the search to the confirmation', withVision('order', () => {
    cy.visit('index.html');
    cy.get('#product-grid a').should('have.length.greaterThan', 0);
    cy.visionCheck('Home');

    cy.get('#search').type(`${product.search}{enter}`);
    cy.get('#search-status').should('contain', `for “${product.search}”`);
    cy.visionCheck('Search results');

    cy.contains('#product-grid a', product.name).click();
    cy.get('#product-name').should('have.text', product.name);
    cy.get('#add-to-cart').click(); // no size chosen yet
    cy.get('#size-error').should('be.visible').and('have.text', 'Please select a size.');
    cy.visionCheck('Product, size missing');

    addToCart(product.quantity);
    cy.get('#size-error').should('not.be.visible');
    cy.visionCheck('Product, added to the cart');

    cy.get('#added a').click();
    cy.get('#promo').type(promoCode);
    cy.get('#promo-form button[type=submit]').click();
    cy.get('#promo-message').should('contain', `${promoCode} applied`);
    cy.get('#cart-discount-row').should('be.visible');
    cy.visionCheck('Cart with the promo code');

    cy.get('#cart-filled a[href="checkout.html"]').click();
    cy.get('#place-order').click(); // nothing filled in
    cy.get('#error-count').should('have.text', '11 fields');
    cy.visionCheck('Checkout, every error shown');

    fillCheckout(cards.accepted);
    cy.get('#error-summary').should('not.be.visible');
    cy.visionCheck('Checkout, filled in');

    cy.get('#place-order').click();
    cy.get('#order-title').should('have.text', `Thank you, ${firstName}!`);
    // The order number changes with every order, on purpose: check its shape, and leave it out of the comparison.
    cy.get(changing.orderNumber).invoke('text').should('match', /^GD-\d{5}$/);
    cy.visionCheck('Order confirmed', { ignore: [changing.orderNumber] });
  }));

  it('keeps the shopper on the checkout when the card is declined', withVision('declined', () => {
    cy.visit(`product.html?id=${product.id}`);
    addToCart(1);
    cy.visit('checkout.html');
    fillCheckout(cards.declined);
    cy.get('#place-order').click();
    cy.get('#payment-declined').should('be.visible').and('contain', 'Your card was declined');
    cy.location('pathname').should('contain', 'checkout');
    cy.visionCheck('Card declined');
  }));

  it('sends a message from the contact form', withVision('contact', () => {
    cy.visit('contact.html');
    cy.get('h1').should('have.text', 'Contact us');
    cy.visionCheck('Contact form');

    cy.get('#contact-form button[type=submit]').click(); // nothing filled in
    cy.get('#error-count').should('have.text', '4 fields');
    cy.visionCheck('Contact form, every error shown');

    cy.get('#contact-name').type(shopper.fullName);
    cy.get('#contact-email').type(shopper.email);
    cy.get(`input[name="topic"][value="${contact.topic}"]`).check();
    cy.get('#contact-message').type(contact.message);
    cy.get('#contact-form button[type=submit]').click();
    cy.get('#contact-sent .message').should('be.visible').and('contain', `Thank you, ${firstName}`);
    // The ticket number changes with every message, on purpose: check its shape, and leave it out of the comparison.
    cy.get(changing.ticketNumber).invoke('text').should('match', /^GD-T-\d+$/);
    cy.visionCheck('Message sent', { ignore: [changing.ticketNumber] });
  }));

  it('signs in with the demo account', withVision('signIn', () => {
    cy.visit('login.html');
    cy.get('#signed-out h1').should('have.text', 'Sign in');
    cy.visionCheck('Sign-in form');

    cy.get('#login-form button[type=submit]').click(); // nothing filled in
    cy.get('#error-count').should('have.text', '2 fields');
    cy.visionCheck('Sign-in form, every error shown');

    cy.get('#login-email').type(account.email);
    cy.get('#login-password').type(account.password);
    cy.get('#login-form button[type=submit]').click();
    // Signed in, the store goes back to its home page and names the account in its header.
    cy.get('[data-account-link]').should('have.text', account.email);
    cy.get('#product-grid a').should('have.length.greaterThan', 0);
    cy.visionCheck('Home, signed in');
  }));
});
