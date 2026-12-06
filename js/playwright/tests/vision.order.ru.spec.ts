/**
 * Сценарий «заказ» из vision.spec.ts в русской версии магазина (/playground/ru/): те же шаги и те же
 * проверки, с текстами переведённого магазина и названиями шагов на русском.
 * Пропускается без DELTAQA_API_KEY.
 */
import { expect, type Page } from '@playwright/test';
import { test } from '@delta-qa/vision/fixture';
import { cards, changing, product, promoCode, shopper } from '../../shared/data.cjs';
import { baseUrl, skipReason, visionEnabled, visionSettings } from '../../shared/run.cjs';

test.use({ baseURL: `${baseUrl}ru/` });

async function fillCheckout(page: Page, cardNumber: string) {
  await page.getByLabel('E-mail').fill(shopper.email);
  await page.getByLabel('Имя и фамилия').fill(shopper.fullName);
  await page.getByLabel('Улица и дом', { exact: true }).fill(shopper.address);
  await page.getByLabel('Город', { exact: true }).fill(shopper.city);
  await page.getByLabel('Почтовый индекс', { exact: true }).fill(shopper.postalCode);
  // Страна — список, нарисованный на странице, а не нативный <select>.
  await page.getByRole('button', { name: /Страна/ }).click();
  await page.getByRole('option', { name: 'Франция' }).click();
  await page.getByLabel('Имя на карте').fill(shopper.fullName);
  await page.getByLabel('Номер карты').fill(cardNumber);
  await page.getByLabel(/Срок действия/).fill(shopper.cardExpiry);
  await page.getByLabel(/Код безопасности/).fill(shopper.cardCvc);
  await page.getByLabel('Я принимаю условия продажи').check();
  await expect(page.getByRole('button', { name: /Страна/ })).toContainText('Франция');
}

test.describe('Vision', { tag: '@vision' }, () => {
  test.skip(!visionEnabled, skipReason);

  test('заказать спортивный костюм: от поиска до подтверждения', async ({ page, vision }) => {
    const order = await vision.open(page, visionSettings('orderRu'));
    await page.goto('index.html');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Уличная одежда и спортивные костюмы (14)');
    await order.check('Главная');

    const words = 'костюм';
    const search = page.getByRole('searchbox', { name: 'Поиск товаров' });
    await search.fill(words);
    await search.press('Enter');
    await expect(page.getByRole('status')).toContainText(`по запросу «${words}»`);
    await order.check('Результаты поиска');

    await page.getByRole('link', { name: new RegExp(product.name) }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(product.name);
    await page.getByRole('button', { name: 'Добавить в корзину' }).click(); // размер ещё не выбран
    await expect(page.getByText('Выберите размер.')).toBeVisible();
    await order.check('Товар, не выбран размер');

    await page.getByRole('radio', { name: product.size, exact: true }).check();
    await page.getByLabel('Количество', { exact: true }).fill(String(product.quantity));
    await page.getByRole('button', { name: 'Добавить в корзину' }).click();
    await expect(page.getByRole('status')).toContainText(`Добавлено в корзину: ${product.quantity} × ${product.name}`);
    await expect(page.getByText('Выберите размер.')).toBeHidden();
    await order.check('Товар, добавлен в корзину');

    await page.getByRole('link', { name: 'Перейти в корзину' }).click();
    await page.getByLabel('Промокод').fill(promoCode);
    await page.getByRole('button', { name: 'Применить' }).click();
    await expect(page.getByRole('status')).toContainText(`Код ${promoCode} применён`);
    await expect(page.getByText(`Скидка (${promoCode})`)).toBeVisible();
    await order.check('Корзина с промокодом');

    await page.getByRole('link', { name: 'Перейти к оформлению' }).click();
    await page.getByRole('button', { name: 'Подтвердить заказ' }).click(); // ничего не заполнено
    await expect(page.getByRole('alert').getByRole('heading')).toHaveText('Проверьте: 11 полей');
    await order.check('Оформление, все ошибки');

    await fillCheckout(page, cards.accepted);
    await expect(page.getByRole('alert')).toBeHidden();
    await order.check('Оформление, всё заполнено');

    await page.getByRole('button', { name: 'Подтвердить заказ' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Спасибо, ${shopper.fullName.split(' ')[0]}!`);
    // Номер заказа намеренно меняется с каждым заказом: проверяем его формат и исключаем из сравнения.
    await expect(page.locator(changing.orderNumber)).toHaveText(/^GD-\d{5}$/);
    await order.check('Заказ подтверждён', { ignore: [page.locator(changing.orderNumber)] });
  });
});
