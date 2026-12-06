/**
 * vision.spec.ts 中的“下单”流程，在中文版商店（/playground/zh/）中运行：步骤和断言完全相同，
 * 使用翻译后商店的文案和中文步骤名称。
 * 没有 DELTAQA_API_KEY 时跳过。
 */
import { expect, type Page } from '@playwright/test';
import { test } from '@delta-qa/vision/fixture';
import { cards, changing, product, promoCode, shopper } from '../../shared/data.cjs';
import { baseUrl, skipReason, visionEnabled, visionSettings } from '../../shared/run.cjs';

test.use({ baseURL: `${baseUrl}zh/` });

async function fillCheckout(page: Page, cardNumber: string) {
  await page.getByLabel('电子邮箱').fill(shopper.email);
  await page.getByLabel('姓名', { exact: true }).fill(shopper.fullName);
  await page.getByLabel('街道地址', { exact: true }).fill(shopper.address);
  await page.getByLabel('城市', { exact: true }).fill(shopper.city);
  await page.getByLabel('邮政编码', { exact: true }).fill(shopper.postalCode);
  // 国家/地区是页面中绘制的列表，不是原生 <select>。
  await page.getByRole('button', { name: /国家/ }).click();
  await page.getByRole('option', { name: '法国' }).click();
  await page.getByLabel('持卡人姓名').fill(shopper.fullName);
  await page.getByLabel('卡号').fill(cardNumber);
  await page.getByLabel(/有效期/).fill(shopper.cardExpiry);
  await page.getByLabel(/安全码/).fill(shopper.cardCvc);
  await page.getByLabel('我接受销售条款').check();
  await expect(page.getByRole('button', { name: /国家/ })).toContainText('法国');
}

test.describe('Vision', { tag: '@vision' }, () => {
  test.skip(!visionEnabled, skipReason);

  test('订购运动套装：从搜索到确认', async ({ page, vision }) => {
    const order = await vision.open(page, visionSettings('orderZh'));
    await page.goto('index.html');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('街头服饰 & 运动套装 (14)');
    await order.check('首页');

    const words = '运动套装';
    const search = page.getByRole('searchbox', { name: '搜索商品' });
    await search.fill(words);
    await search.press('Enter');
    await expect(page.getByRole('status')).toContainText(`“${words}”的搜索结果`);
    await order.check('搜索结果');

    await page.getByRole('link', { name: new RegExp(product.name) }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(product.name);
    await page.getByRole('button', { name: '加入购物车' }).click(); // 尚未选择尺码
    await expect(page.getByText('请选择尺码。')).toBeVisible();
    await order.check('商品，未选尺码');

    await page.getByRole('radio', { name: product.size, exact: true }).check();
    await page.getByLabel('数量', { exact: true }).fill(String(product.quantity));
    await page.getByRole('button', { name: '加入购物车' }).click();
    await expect(page.getByRole('status')).toContainText(`已将 ${product.quantity} × ${product.name}`);
    await expect(page.getByText('请选择尺码。')).toBeHidden();
    await order.check('商品，已加入购物车');

    await page.getByRole('link', { name: '查看购物车' }).click();
    await page.getByLabel('优惠码').fill(promoCode);
    await page.getByRole('button', { name: '使用' }).click();
    await expect(page.getByRole('status')).toContainText(`已使用 ${promoCode}`);
    await expect(page.getByText(`折扣（${promoCode}）`)).toBeVisible();
    await order.check('购物车，已用优惠码');

    await page.getByRole('link', { name: '前往结账' }).click();
    await page.getByRole('button', { name: '提交订单' }).click(); // 什么都没填
    await expect(page.getByRole('alert').getByRole('heading')).toHaveText('请检查 11 个字段');
    await order.check('结账，全部错误');

    await fillCheckout(page, cards.accepted);
    await expect(page.getByRole('alert')).toBeHidden();
    await order.check('结账，已填写');

    await page.getByRole('button', { name: '提交订单' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`谢谢，${shopper.fullName.split(' ')[0]}！`);
    // 订单号每次下单都会变化，这是有意为之：检查其格式，并将其排除在比较之外。
    await expect(page.locator(changing.orderNumber)).toHaveText(/^GD-\d{5}$/);
    await order.check('订单已确认', { ignore: [page.locator(changing.orderNumber)] });
  });
});
