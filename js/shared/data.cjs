/**
 * The test data of the GoodDeal store (https://delta-qa.com/playground/), shared by every tool folder of js/.
 * Nothing in it is real: no order is placed, no payment is taken, no message is sent.
 */
"use strict";

/** The product every order journey buys. */
const product = {
  id: "tech-fleece-tracksuit",
  name: "Delta Tech Fleece Tracksuit",
  search: "tracksuit",
  size: "M",
  quantity: 2,
};

/** The promo code of the store: 10% off. */
const promoCode = "DEMO10";

/** The two test cards of the store. */
const cards = {
  accepted: "4242 4242 4242 4242",
  declined: "4000 0000 0000 0002",
};

/** A made-up shopper, the address and the card details typed at the checkout. */
const shopper = {
  email: "shopper@example.com",
  fullName: "Alex Martin",
  address: "12 Rue de la Paix",
  city: "Paris",
  postalCode: "75002",
  country: "France",
  cardExpiry: "12 / 30",
  cardCvc: "123",
};

/** The message sent from the contact form. */
const contact = {
  topic: "A return",
  message: "I would like to return my tracksuit: the size is too small.",
};

/** The demo account of the store. */
const account = {
  email: "demo@gooddeal.test",
  password: "Demo1234",
};

/** The four journeys, as Vision names them: `id` recognises the test, `name` is shown. */
const journeys = {
  order: { id: "order-tracksuit", name: "Order a tracksuit" },
  declined: { id: "declined-card", name: "Declined card" },
  contact: { id: "contact-form", name: "Contact form" },
  signIn: { id: "sign-in", name: "Sign in" },
  // The order journey in the other languages of the store (js/playwright/tests/vision.order.<lang>.spec.ts):
  // a Vision test of its own in each language, so that no language shares the references of another.
  orderFr: { id: "order-tracksuit-fr", name: "Commander un survêtement" },
  orderEs: { id: "order-tracksuit-es", name: "Pedir un chándal" },
  orderPt: { id: "order-tracksuit-pt", name: "Comprar um agasalho" },
  orderRu: { id: "order-tracksuit-ru", name: "Заказать спортивный костюм" },
  orderAr: { id: "order-tracksuit-ar", name: "طلب بدلة رياضية" },
  orderZh: { id: "order-tracksuit-zh", name: "订购运动套装" },
  orderDe: { id: "order-tracksuit-de", name: "Einen Trainingsanzug bestellen" },
};

/** The two values that change on every visit, on purpose: the Vision checks ignore them. */
const changing = {
  orderNumber: "#order-number",
  ticketNumber: "#ticket-number",
};

/** The size of the browser window of every test, and the two sizes each Vision check is taken at. */
const viewport = { width: 1280, height: 800 };
const sizes = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
];

module.exports = { product, promoCode, cards, shopper, contact, account, journeys, changing, viewport, sizes };
