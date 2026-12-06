/**
 * Le parcours « commande » de vision.spec.ts dans la boutique en français (/playground/fr/) :
 * mêmes étapes et mêmes assertions, avec les libellés de la boutique traduite et des noms d'étapes
 * en français. Ignoré sans DELTAQA_API_KEY.
 */
import { expect, type Page } from '@playwright/test';
import { test } from '@delta-qa/vision/fixture';
import { cards, changing, product, promoCode, shopper } from '../../shared/data.cjs';
import { baseUrl, skipReason, visionEnabled, visionSettings } from '../../shared/run.cjs';

test.use({ baseURL: `${baseUrl}fr/` });

async function fillCheckout(page: Page, cardNumber: string) {
  await page.getByLabel('E-mail').fill(shopper.email);
  await page.getByLabel('Nom complet').fill(shopper.fullName);
  await page.getByLabel('Numéro et rue', { exact: true }).fill(shopper.address);
  await page.getByLabel('Ville', { exact: true }).fill(shopper.city);
  await page.getByLabel('Code postal', { exact: true }).fill(shopper.postalCode);
  // Le pays est une liste dessinée dans la page, pas un <select> natif.
  await page.getByRole('button', { name: /Pays/ }).click();
  await page.getByRole('option', { name: 'France' }).click();
  await page.getByLabel('Nom sur la carte').fill(shopper.fullName);
  await page.getByLabel('Numéro de carte').fill(cardNumber);
  await page.getByLabel(/Date d'expiration/).fill(shopper.cardExpiry);
  await page.getByLabel(/Code de sécurité/).fill(shopper.cardCvc);
  await page.getByLabel("J'accepte les conditions de vente").check();
  await expect(page.getByRole('button', { name: /Pays/ })).toContainText('France');
}

test.describe('Vision', { tag: '@vision' }, () => {
  test.skip(!visionEnabled, skipReason);

  test('commander un survêtement, de la recherche à la confirmation', async ({ page, vision }) => {
    const order = await vision.open(page, visionSettings('orderFr'));
    await page.goto('index.html');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Streetwear & survêtements (14)');
    await order.check('Accueil');

    const words = 'survêtement';
    const search = page.getByRole('searchbox', { name: 'Rechercher des produits' });
    await search.fill(words);
    await search.press('Enter');
    await expect(page.getByRole('status')).toContainText(`pour « ${words} »`);
    await order.check('Résultats de recherche');

    await page.getByRole('link', { name: new RegExp(product.name) }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(product.name);
    await page.getByRole('button', { name: 'Ajouter au panier' }).click(); // pas encore de taille choisie
    await expect(page.getByText('Veuillez sélectionner une taille.')).toBeVisible();
    await order.check('Article, taille manquante');

    await page.getByRole('radio', { name: product.size, exact: true }).check();
    await page.getByLabel('Quantité', { exact: true }).fill(String(product.quantity));
    await page.getByRole('button', { name: 'Ajouter au panier' }).click();
    await expect(page.getByRole('status')).toContainText(`Ajout de ${product.quantity} × ${product.name}`);
    await expect(page.getByText('Veuillez sélectionner une taille.')).toBeHidden();
    await order.check('Article, ajouté au panier');

    await page.getByRole('link', { name: 'Voir votre panier' }).click();
    await page.getByLabel('Code promo').fill(promoCode);
    await page.getByRole('button', { name: 'Appliquer' }).click();
    await expect(page.getByRole('status')).toContainText(`${promoCode} appliqué`);
    await expect(page.getByText(`Remise (${promoCode})`)).toBeVisible();
    await order.check('Panier avec le code promo');

    await page.getByRole('link', { name: 'Valider la commande' }).click();
    await page.getByRole('button', { name: 'Passer la commande' }).click(); // rien n'est rempli
    await expect(page.getByRole('alert').getByRole('heading')).toHaveText('Veuillez vérifier 11 champs');
    await order.check('Paiement, toutes les erreurs');

    await fillCheckout(page, cards.accepted);
    await expect(page.getByRole('alert')).toBeHidden();
    await order.check('Paiement, rempli');

    await page.getByRole('button', { name: 'Passer la commande' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Merci, ${shopper.fullName.split(' ')[0]} !`);
    // Le numéro de commande change à chaque commande, exprès : on vérifie sa forme et on l'exclut de la comparaison.
    await expect(page.locator(changing.orderNumber)).toHaveText(/^GD-\d{5}$/);
    await order.check('Commande confirmée', { ignore: [page.locator(changing.orderNumber)] });
  });
});
