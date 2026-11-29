const addTracksuit = (size = 'M') => {
  cy.visit('product?id=tech-fleece-tracksuit');
  cy.get(`input[name="size"][value="${size}"]`).check();
  cy.get('#add-to-cart').click();
  cy.get('#added').should('be.visible');
};

describe('GoodDeal demo store', () => {
  it('asks for a size before adding to the cart', () => {
    cy.visit('product?id=tech-fleece-tracksuit');
    cy.get('#add-to-cart').click();
    cy.get('#size-error').should('be.visible');
  });

  it('takes 10% off with the promo code DEMO10', () => {
    addTracksuit();
    cy.visit('cart');
    cy.get('#promo').type('DEMO10{enter}');
    cy.get('#promo-message').should('contain', 'DEMO10 applied');
  });

  it('signs in with the demo account', () => {
    cy.visit('login');
    cy.get('#login-email').type('demo@gooddeal.test');
    cy.get('#login-password').type('Demo1234');
    cy.get('#login-form button[type="submit"]').click();
    cy.get('[data-account-link]').should('contain', 'demo@gooddeal.test');
  });

  it('confirms an order paid with the test card', () => {
    addTracksuit('S');
    cy.visit('checkout');
    cy.get('#email').type('alex@example.com');
    cy.get('#full-name').type('Alex Martin');
    cy.get('#address').type('12 Station Road');
    cy.get('#city').type('Leeds');
    cy.get('#postal-code').type('LS1 4DY');
    // The country list is drawn in the page, not a native <select>.
    cy.get('#country').click();
    cy.contains('[role="option"]', 'United Kingdom').click();
    cy.get('#card-name').type('Alex Martin');
    cy.get('#card-number').type('4242 4242 4242 4242');
    cy.get('#card-expiry').type('12 / 30');
    cy.get('#card-cvc').type('123');
    cy.get('#terms').check();
    cy.get('#place-order').click();
    // The order number changes at every order: check its shape, not its value.
    cy.get('#order-number').invoke('text').should('match', /^GD-\d{5}$/);
  });
});
