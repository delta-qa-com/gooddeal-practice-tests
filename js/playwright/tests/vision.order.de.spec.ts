/**
 * Der Ablauf „Bestellung“ aus vision.spec.ts im deutschen Shop (/playground/de/): dieselben Schritte
 * und dieselben Prüfungen, mit den Texten des übersetzten Shops und deutschen Schrittnamen.
 * Ohne DELTAQA_API_KEY übersprungen.
 */
import { expect, type Page } from '@playwright/test';
import { test } from '@delta-qa/vision/fixture';
import { cards, changing, product, promoCode, shopper } from '../../shared/data.cjs';
import { baseUrl, skipReason, visionEnabled, visionSettings } from '../../shared/run.cjs';

test.use({ baseURL: `${baseUrl}de/` });

async function fillCheckout(page: Page, cardNumber: string) {
  await page.getByLabel('E-Mail').fill(shopper.email);
  await page.getByLabel('Vollständiger Name').fill(shopper.fullName);
  await page.getByLabel('Straße und Hausnummer', { exact: true }).fill(shopper.address);
  await page.getByLabel('Stadt', { exact: true }).fill(shopper.city);
  await page.getByLabel('Postleitzahl', { exact: true }).fill(shopper.postalCode);
  // Das Land ist eine in der Seite gezeichnete Liste, kein natives <select>.
  await page.getByRole('button', { name: /Land/ }).click();
  await page.getByRole('option', { name: 'Frankreich' }).click();
  await page.getByLabel('Name auf der Karte').fill(shopper.fullName);
  await page.getByLabel('Kartennummer').fill(cardNumber);
  await page.getByLabel(/Ablaufdatum/).fill(shopper.cardExpiry);
  await page.getByLabel(/Sicherheitscode/).fill(shopper.cardCvc);
  await page.getByLabel('Ich akzeptiere die Verkaufsbedingungen').check();
  await expect(page.getByRole('button', { name: /Land/ })).toContainText('Frankreich');
}

test.describe('Vision', { tag: '@vision' }, () => {
  test.skip(!visionEnabled, skipReason);

  test('einen Trainingsanzug bestellen, von der Suche bis zur Bestätigung', async ({ page, vision }) => {
    const order = await vision.open(page, visionSettings('orderDe'));
    await page.goto('index.html');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Streetwear & Trainingsanzüge (14)');
    await order.check('Startseite');

    const words = 'Trainingsanzug';
    const search = page.getByRole('searchbox', { name: 'Produkte suchen' });
    await search.fill(words);
    await search.press('Enter');
    await expect(page.getByRole('status')).toContainText(`für „${words}“`);
    await order.check('Suchergebnisse');

    await page.getByRole('link', { name: new RegExp(product.name) }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(product.name);
    await page.getByRole('button', { name: 'In den Warenkorb' }).click(); // noch keine Größe gewählt
    await expect(page.getByText('Bitte wähle eine Größe.')).toBeVisible();
    await order.check('Artikel, Größe fehlt');

    await page.getByRole('radio', { name: product.size, exact: true }).check();
    await page.getByLabel('Menge', { exact: true }).fill(String(product.quantity));
    await page.getByRole('button', { name: 'In den Warenkorb' }).click();
    await expect(page.getByRole('status')).toContainText(`${product.quantity} × ${product.name} (Schwarz, ${product.size}) in den Warenkorb gelegt`);
    await expect(page.getByText('Bitte wähle eine Größe.')).toBeHidden();
    await order.check('Artikel, im Warenkorb');

    await page.getByRole('link', { name: 'Warenkorb ansehen' }).click();
    await page.getByLabel('Promo-Code').fill(promoCode);
    await page.getByRole('button', { name: 'Einlösen' }).click();
    await expect(page.getByRole('status')).toContainText(`${promoCode} eingelöst`);
    await expect(page.getByText(`Rabatt (${promoCode})`)).toBeVisible();
    await order.check('Warenkorb mit Promo-Code');

    await page.getByRole('link', { name: 'Zur Kasse' }).click();
    await page.getByRole('button', { name: 'Bestellung aufgeben' }).click(); // nichts ausgefüllt
    await expect(page.getByRole('alert').getByRole('heading')).toHaveText('Bitte prüfe 11 Felder');
    await order.check('Kasse, alle Fehler');

    await fillCheckout(page, cards.accepted);
    await expect(page.getByRole('alert')).toBeHidden();
    await order.check('Kasse, ausgefüllt');

    await page.getByRole('button', { name: 'Bestellung aufgeben' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Danke, ${shopper.fullName.split(' ')[0]}!`);
    // Die Bestellnummer ändert sich absichtlich bei jeder Bestellung: Wir prüfen ihre Form und lassen sie beim Vergleich aus.
    await expect(page.locator(changing.orderNumber)).toHaveText(/^GD-\d{5}$/);
    await order.check('Bestellung bestätigt', { ignore: [page.locator(changing.orderNumber)] });
  });
});
