/**
 * El recorrido «pedido» de vision.spec.ts en la tienda en español (/playground/es/): los mismos
 * pasos y las mismas aserciones, con los textos de la tienda traducida y nombres de pasos en español.
 * Se omite sin DELTAQA_API_KEY.
 */
import { expect, type Page } from '@playwright/test';
import { test } from '@delta-qa/vision/fixture';
import { cards, changing, product, promoCode, shopper } from '../../shared/data.cjs';
import { baseUrl, skipReason, visionEnabled, visionSettings } from '../../shared/run.cjs';

test.use({ baseURL: `${baseUrl}es/` });

async function fillCheckout(page: Page, cardNumber: string) {
  await page.getByLabel('Correo electrónico').fill(shopper.email);
  await page.getByLabel('Nombre completo').fill(shopper.fullName);
  await page.getByLabel('Calle y número', { exact: true }).fill(shopper.address);
  await page.getByLabel('Ciudad', { exact: true }).fill(shopper.city);
  await page.getByLabel('Código postal', { exact: true }).fill(shopper.postalCode);
  // El país es una lista dibujada en la página, no un <select> nativo.
  await page.getByRole('button', { name: /País/ }).click();
  await page.getByRole('option', { name: 'Francia' }).click();
  await page.getByLabel('Nombre en la tarjeta').fill(shopper.fullName);
  await page.getByLabel('Número de tarjeta').fill(cardNumber);
  await page.getByLabel(/Fecha de caducidad/).fill(shopper.cardExpiry);
  await page.getByLabel(/Código de seguridad/).fill(shopper.cardCvc);
  await page.getByLabel('Acepto las condiciones de venta').check();
  await expect(page.getByRole('button', { name: /País/ })).toContainText('Francia');
}

test.describe('Vision', { tag: '@vision' }, () => {
  test.skip(!visionEnabled, skipReason);

  test('pedir un chándal, de la búsqueda a la confirmación', async ({ page, vision }) => {
    const order = await vision.open(page, visionSettings('orderEs'));
    await page.goto('index.html');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ropa urbana y chándales (14)');
    await order.check('Inicio');

    const words = 'chándal';
    const search = page.getByRole('searchbox', { name: 'Buscar productos' });
    await search.fill(words);
    await search.press('Enter');
    await expect(page.getByRole('status')).toContainText(`para «${words}»`);
    await order.check('Resultados de búsqueda');

    await page.getByRole('link', { name: new RegExp(product.name) }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(product.name);
    await page.getByRole('button', { name: 'Añadir al carrito' }).click(); // aún sin talla
    await expect(page.getByText('Selecciona una talla.')).toBeVisible();
    await order.check('Artículo, falta la talla');

    await page.getByRole('radio', { name: product.size, exact: true }).check();
    await page.getByLabel('Cantidad', { exact: true }).fill(String(product.quantity));
    await page.getByRole('button', { name: 'Añadir al carrito' }).click();
    await expect(page.getByRole('status')).toContainText(`Se han añadido ${product.quantity} × ${product.name}`);
    await expect(page.getByText('Selecciona una talla.')).toBeHidden();
    await order.check('Artículo, añadido al carrito');

    await page.getByRole('link', { name: 'Ver tu carrito' }).click();
    await page.getByLabel('Código promocional').fill(promoCode);
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByRole('status')).toContainText(`${promoCode} aplicado`);
    await expect(page.getByText(`Descuento (${promoCode})`)).toBeVisible();
    await order.check('Carrito con el código promocional');

    await page.getByRole('link', { name: 'Ir a finalizar la compra' }).click();
    await page.getByRole('button', { name: 'Realizar pedido' }).click(); // nada rellenado
    await expect(page.getByRole('alert').getByRole('heading')).toHaveText('Revisa 11 campos');
    await order.check('Pago, todos los errores');

    await fillCheckout(page, cards.accepted);
    await expect(page.getByRole('alert')).toBeHidden();
    await order.check('Pago, completado');

    await page.getByRole('button', { name: 'Realizar pedido' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`¡Gracias, ${shopper.fullName.split(' ')[0]}!`);
    // El número de pedido cambia en cada pedido, a propósito: se comprueba su forma y se deja fuera de la comparación.
    await expect(page.locator(changing.orderNumber)).toHaveText(/^GD-\d{5}$/);
    await order.check('Pedido confirmado', { ignore: [page.locator(changing.orderNumber)] });
  });
});
