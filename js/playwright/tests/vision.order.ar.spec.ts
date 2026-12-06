/**
 * مسار «الطلب» من vision.spec.ts في المتجر بالعربية (/playground/ar/): الخطوات نفسها والتحققات نفسها،
 * بنصوص المتجر المترجم وأسماء خطوات بالعربية. الصفحة باتجاه dir="rtl"، والمحددات لا تعتمد عليه.
 * يُتخطّى دون DELTAQA_API_KEY.
 */
import { expect, type Page } from '@playwright/test';
import { test } from '@delta-qa/vision/fixture';
import { cards, changing, product, promoCode, shopper } from '../../shared/data.cjs';
import { baseUrl, skipReason, visionEnabled, visionSettings } from '../../shared/run.cjs';

test.use({ baseURL: `${baseUrl}ar/` });

async function fillCheckout(page: Page, cardNumber: string) {
  await page.getByLabel('البريد الإلكتروني').fill(shopper.email);
  await page.getByLabel('الاسم الكامل').fill(shopper.fullName);
  await page.getByLabel('عنوان الشارع', { exact: true }).fill(shopper.address);
  await page.getByLabel('المدينة', { exact: true }).fill(shopper.city);
  await page.getByLabel('الرمز البريدي', { exact: true }).fill(shopper.postalCode);
  // الدولة قائمة مرسومة في الصفحة، وليست عنصر <select> أصليًا.
  await page.getByRole('button', { name: /الدولة/ }).click();
  await page.getByRole('option', { name: 'فرنسا' }).click();
  await page.getByLabel('الاسم على البطاقة').fill(shopper.fullName);
  await page.getByLabel('رقم البطاقة').fill(cardNumber);
  await page.getByLabel(/تاريخ الانتهاء/).fill(shopper.cardExpiry);
  await page.getByLabel(/رمز الأمان/).fill(shopper.cardCvc);
  await page.getByLabel('أوافق على شروط البيع').check();
  await expect(page.getByRole('button', { name: /الدولة/ })).toContainText('فرنسا');
}

test.describe('Vision', { tag: '@vision' }, () => {
  test.skip(!visionEnabled, skipReason);

  test('طلب بدلة رياضية، من البحث حتى التأكيد', async ({ page, vision }) => {
    const order = await vision.open(page, visionSettings('orderAr'));
    await page.goto('index.html');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('ملابس الشارع والبدلات الرياضية (14)');
    await order.check('الصفحة الرئيسية');

    const words = 'بدلة';
    const search = page.getByRole('searchbox', { name: 'ابحث في المنتجات' });
    await search.fill(words);
    await search.press('Enter');
    await expect(page.getByRole('status')).toContainText(`لـ «${words}»`);
    await order.check('نتائج البحث');

    await page.getByRole('link', { name: new RegExp(product.name) }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(product.name);
    await page.getByRole('button', { name: 'أضف إلى السلة' }).click(); // لم يُختر أي مقاس بعد
    await expect(page.getByText('يرجى اختيار المقاس.')).toBeVisible();
    await order.check('المنتج، المقاس غير محدد');

    await page.getByRole('radio', { name: product.size, exact: true }).check();
    await page.getByLabel('الكمية', { exact: true }).fill(String(product.quantity));
    await page.getByRole('button', { name: 'أضف إلى السلة' }).click();
    await expect(page.getByRole('status')).toContainText(`تمت إضافة ${product.quantity} × ${product.name}`);
    await expect(page.getByText('يرجى اختيار المقاس.')).toBeHidden();
    await order.check('المنتج، أُضيف إلى السلة');

    await page.getByRole('link', { name: 'عرض سلتك' }).click();
    await page.getByLabel('رمز الخصم').fill(promoCode);
    await page.getByRole('button', { name: 'تطبيق' }).click();
    await expect(page.getByRole('status')).toContainText(`تم تطبيق ${promoCode}`);
    await expect(page.getByText(`الخصم (${promoCode})`)).toBeVisible();
    await order.check('السلة مع رمز الخصم');

    await page.getByRole('link', { name: 'إتمام الشراء' }).click();
    await page.getByRole('button', { name: 'تأكيد الطلب' }).click(); // لم يُملأ أي حقل
    await expect(page.getByRole('alert').getByRole('heading')).toHaveText('يرجى مراجعة 11 حقلًا');
    await order.check('الدفع، كل الأخطاء');

    await fillCheckout(page, cards.accepted);
    await expect(page.getByRole('alert')).toBeHidden();
    await order.check('الدفع، الحقول مملوءة');

    await page.getByRole('button', { name: 'تأكيد الطلب' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`شكرًا لك، ${shopper.fullName.split(' ')[0]}!`);
    // يتغير رقم الطلب مع كل طلب عمدًا: نتحقق من شكله ونستبعده من المقارنة.
    await expect(page.locator(changing.orderNumber)).toHaveText(/^GD-\d{5}$/);
    await order.check('تم تأكيد الطلب', { ignore: [page.locator(changing.orderNumber)] });
  });
});
