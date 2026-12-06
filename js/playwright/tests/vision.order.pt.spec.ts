/**
 * O percurso "pedido" de vision.spec.ts na loja em português (/playground/pt/): os mesmos passos
 * e as mesmas asserções, com os textos da loja traduzida e nomes de etapas em português.
 * Ignorado sem DELTAQA_API_KEY.
 */
import { expect, type Page } from '@playwright/test';
import { test } from '@delta-qa/vision/fixture';
import { cards, changing, product, promoCode, shopper } from '../../shared/data.cjs';
import { baseUrl, skipReason, visionEnabled, visionSettings } from '../../shared/run.cjs';

test.use({ baseURL: `${baseUrl}pt/` });

async function fillCheckout(page: Page, cardNumber: string) {
  await page.getByLabel('E-mail').fill(shopper.email);
  await page.getByLabel('Nome completo').fill(shopper.fullName);
  await page.getByLabel('Endereço', { exact: true }).fill(shopper.address);
  await page.getByLabel('Cidade', { exact: true }).fill(shopper.city);
  await page.getByLabel('CEP / Código postal', { exact: true }).fill(shopper.postalCode);
  // O país é uma lista desenhada na página, não um <select> nativo.
  await page.getByRole('button', { name: /País/ }).click();
  await page.getByRole('option', { name: 'França' }).click();
  await page.getByLabel('Nome no cartão').fill(shopper.fullName);
  await page.getByLabel('Número do cartão').fill(cardNumber);
  await page.getByLabel(/Validade/).fill(shopper.cardExpiry);
  await page.getByLabel(/Código de segurança/).fill(shopper.cardCvc);
  await page.getByLabel('Aceito as condições de venda').check();
  await expect(page.getByRole('button', { name: /País/ })).toContainText('França');
}

test.describe('Vision', { tag: '@vision' }, () => {
  test.skip(!visionEnabled, skipReason);

  test('comprar um agasalho, da busca à confirmação', async ({ page, vision }) => {
    const order = await vision.open(page, visionSettings('orderPt'));
    await page.goto('index.html');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Streetwear e agasalhos (14)');
    await order.check('Início');

    const words = 'agasalho';
    const search = page.getByRole('searchbox', { name: 'Buscar produtos' });
    await search.fill(words);
    await search.press('Enter');
    await expect(page.getByRole('status')).toContainText(`para “${words}”`);
    await order.check('Resultados da busca');

    await page.getByRole('link', { name: new RegExp(product.name) }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(product.name);
    await page.getByRole('button', { name: 'Adicionar ao carrinho' }).click(); // nenhum tamanho escolhido ainda
    await expect(page.getByText('Selecione um tamanho.')).toBeVisible();
    await order.check('Produto, falta o tamanho');

    await page.getByRole('radio', { name: product.size, exact: true }).check();
    await page.getByLabel('Quantidade', { exact: true }).fill(String(product.quantity));
    await page.getByRole('button', { name: 'Adicionar ao carrinho' }).click();
    await expect(page.getByRole('status')).toContainText(`${product.quantity} × ${product.name} (Preto, ${product.size}) adicionado`);
    await expect(page.getByText('Selecione um tamanho.')).toBeHidden();
    await order.check('Produto, adicionado ao carrinho');

    await page.getByRole('link', { name: 'Ver seu carrinho' }).click();
    await page.getByLabel('Código promocional').fill(promoCode);
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByRole('status')).toContainText(`${promoCode} aplicado`);
    await expect(page.getByText(`Desconto (${promoCode})`)).toBeVisible();
    await order.check('Carrinho com o código promocional');

    await page.getByRole('link', { name: 'Ir para o checkout' }).click();
    await page.getByRole('button', { name: 'Finalizar pedido' }).click(); // nada preenchido
    await expect(page.getByRole('alert').getByRole('heading')).toHaveText('Verifique 11 campos');
    await order.check('Pagamento, todos os erros');

    await fillCheckout(page, cards.accepted);
    await expect(page.getByRole('alert')).toBeHidden();
    await order.check('Pagamento, preenchido');

    await page.getByRole('button', { name: 'Finalizar pedido' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Obrigado, ${shopper.fullName.split(' ')[0]}!`);
    // O número do pedido muda a cada pedido, de propósito: verificamos o formato e o deixamos fora da comparação.
    await expect(page.locator(changing.orderNumber)).toHaveText(/^GD-\d{5}$/);
    await order.check('Pedido confirmado', { ignore: [page.locator(changing.orderNumber)] });
  });
});
