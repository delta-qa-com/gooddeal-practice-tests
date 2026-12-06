#!/usr/bin/env node
/**
 * Checks that each translated order test (tests/vision.order.<lang>.spec.ts) speaks the language of its store.
 *
 * For each language:
 *  (a) it reads the texts of the test: role names, labels, expected texts, the test title and the names of
 *      the Vision steps (`check`);
 *  (b) it fails when one of them is the English of the source test (tests/vision.spec.ts) or an English
 *      text of the store, except the few texts that no language translates (ALLOWED below);
 *  (c) it fails when a label or an expected text is not in the published translations of the store, read
 *      online (PLAYGROUND_URL, or https://delta-qa.com/playground/): the script strings in i18n/<lang>.js
 *      and the pages of /<lang>/. A translation of the store that changes is seen here;
 *  (d) it fails when the steps are not the same as in English: the same calls in the same order, and so the
 *      same number of Vision steps, at the same places.
 *
 * No dependency: Node 22 or later (its fetch). Run with `npm run check:languages`.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const testsDir = join(root, 'tests');
const sourceFile = join(testsDir, 'vision.spec.ts');
const sourceTitle = 'order a tracksuit, from the search to the confirmation';
const store = (process.env.PLAYGROUND_URL?.trim() || 'https://delta-qa.com/playground/').replace(/\/?$/, '/');
/** The store pages the order journey goes through. */
const pages = ['index.html', 'product.html', 'cart.html', 'checkout.html', 'confirmation.html'];

/**
 * Texts that may be the same as in English, per language (`*` for all). Each one says why.
 */
const ALLOWED = {
  '*': [
    '^GD-\\d{5}$', // the shape of the order number: not a word of any language
  ],
  fr: [
    'France', // the name of the country is the same in French
  ],
};

// ---------------------------------------------------------------------------------------------------------
// Reading a test file: a small tokenizer for the subset of TypeScript the tests use.

/**
 * Splits a source into tokens: `{ kind: 'id' | 'punct' | 'str' | 'tpl' | 're', value, line }`.
 * Comments are dropped. A template keeps its static parts (`parts`) and replaces each `${…}` with `{}` in `value`.
 */
function tokenize(source) {
  const tokens = [];
  let i = 0;
  let line = 1;
  const push = (kind, value, extra = {}) => tokens.push({ kind, value, line, ...extra });
  const regexCanStart = () => {
    const last = tokens.at(-1);
    return !last || (last.kind === 'punct' && !/[)\]}]/.test(last.value)) || (last.kind === 'id' && /^(return|typeof)$/.test(last.value));
  };
  while (i < source.length) {
    const c = source[i];
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (source.startsWith('//', i)) { i = source.indexOf('\n', i); if (i < 0) break; continue; }
    if (source.startsWith('/*', i)) {
      const end = source.indexOf('*/', i + 2);
      line += (source.slice(i, end).match(/\n/g) ?? []).length;
      i = end + 2;
      continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1, value = '';
      while (source[j] !== c) { if (source[j] === '\\') { value += source[j + 1]; j += 2; } else value += source[j++]; }
      push('str', value);
      i = j + 1;
      continue;
    }
    if (c === '`') {
      const startLine = line;
      let j = i + 1, part = '';
      const parts = [];
      while (source[j] !== '`') {
        if (source[j] === '\\') { part += source[j + 1]; j += 2; continue; }
        if (source.startsWith('${', j)) {
          parts.push(part); part = '';
          let depth = 1; j += 2;
          while (depth > 0) {
            if (source[j] === "'" || source[j] === '"') { const q = source[j]; j++; while (source[j] !== q) j++; }
            else if (source[j] === '{') depth++;
            else if (source[j] === '}') depth--;
            j++;
          }
          continue;
        }
        if (source[j] === '\n') line++;
        part += source[j++];
      }
      parts.push(part);
      tokens.push({ kind: 'tpl', value: parts.join('{}'), parts, line: startLine });
      i = j + 1;
      continue;
    }
    if (c === '/' && regexCanStart()) {
      let j = i + 1, inClass = false;
      while (source[j] !== '/' || inClass) {
        if (source[j] === '\\') j++;
        else if (source[j] === '[') inClass = true;
        else if (source[j] === ']') inClass = false;
        j++;
      }
      push('re', source.slice(i + 1, j));
      j++;
      while (/[a-z]/.test(source[j])) j++;
      i = j;
      continue;
    }
    const word = /^[\p{L}\p{N}_$]+/u.exec(source.slice(i));
    if (word) { push('id', word[0]); i += word[0].length; continue; }
    push('punct', c);
    i++;
  }
  return tokens;
}

/** The tokens from `start` to the token that closes the bracket opened at or after `start`, included. */
function block(tokens, start, open = '(') {
  const close = { '(': ')', '{': '}' }[open];
  let depth = 0;
  for (let k = start; k < tokens.length; k++) {
    if (tokens[k].kind !== 'punct') continue;
    if (tokens[k].value === open) depth++;
    else if (tokens[k].value === close && --depth === 0) return tokens.slice(start, k + 1);
  }
  throw new Error('unbalanced brackets');
}

/** The tokens of the test whose title is `title` (or the only `test(…)` of the file), and of `fillCheckout`. */
function journey(tokens, title) {
  const isTest = (t, k) =>
    t.kind === 'id' && t.value === 'test' && tokens[k - 1]?.value !== '.' &&
    tokens[k + 1]?.value === '(' && ['str', 'tpl'].includes(tokens[k + 2]?.kind) &&
    (title === undefined || tokens[k + 2].value === title);
  const testStart = tokens.findIndex(isTest);
  if (testStart < 0) throw new Error(title ? `no test "${title}"` : 'no test');
  const helperStart = tokens.findIndex((t, k) => t.value === 'function' && tokens[k + 1]?.value === 'fillCheckout');
  if (helperStart < 0) throw new Error('no fillCheckout function');
  const bodyStart = tokens.findIndex((t, k) => k > helperStart && t.value === '{');
  return { test: block(tokens, testStart + 1), helper: [...tokens.slice(helperStart, bodyStart), ...block(tokens, bodyStart, '{')] };
}

/**
 * The texts of a journey: `{ kind, text, line, parts, regex }`. `kind` is title, step (a Vision check),
 * name (a role's accessible name), label, text (getByText) or expected (toHaveText, toContainText).
 */
function texts(tokens) {
  const found = [];
  const add = (kind, t) => {
    if (!t || !['str', 'tpl', 're'].includes(t.kind)) return; // a variable or an expression: data, not a text
    found.push({ kind, text: t.value, line: t.line, parts: t.kind === 'tpl' ? t.parts : [t.value], regex: t.kind === 're' });
  };
  tokens.forEach((t, k) => {
    if (t.kind !== 'id' || tokens[k + 1]?.value !== '(') return;
    const arg = tokens[k + 2];
    if (t.value === 'test' && tokens[k - 1]?.value !== '.') add('title', arg);
    else if (t.value === 'check' && tokens[k - 2]?.value === 'order') add('step', arg);
    else if (t.value === 'getByLabel') add('label', arg);
    else if (t.value === 'getByText') add('text', arg);
    else if (t.value === 'toHaveText' || t.value === 'toContainText') add('expected', arg);
    else if (t.value === 'getByRole') {
      const call = block(tokens, k + 1);
      const name = call.findIndex((n, j) => n.value === 'name' && call[j + 1]?.value === ':');
      if (name >= 0) add('name', call[name + 2]);
    }
  });
  return found;
}

/** The calls of a journey, in order: what it does, whatever its language. */
function calls(tokens) {
  return tokens.filter((t, k) => t.kind === 'id' && tokens[k + 1]?.value === '(').map((t) => t.value);
}

// ---------------------------------------------------------------------------------------------------------
// The published texts of the store.

const normalize = (text) => text.normalize('NFC').replace(/\s+/gu, ' ').trim();
const decode = (html) =>
  html
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');
const WILDCARD = '\u0000';

async function download(url) {
  const response = await fetch(url, { redirect: 'follow' });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
}

/** The script strings of a language: `{ english: [keys], translated: [values] }`, `{name}` kept as a wildcard. */
async function scriptStrings(lang) {
  const source = await download(`${store}i18n/${lang}.js`);
  const json = source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1);
  const { strings } = JSON.parse(json);
  const translated = Object.values(strings).flatMap((v) => (typeof v === 'string' ? [v] : Object.values(v)));
  return { english: Object.keys(strings), translated };
}

/** The texts of a page: one per element; an empty element (a number the script fills in) becomes a wildcard. */
function pageTexts(html) {
  const body = html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '')
    .replace(/<(\w+)[^>]*><\/\1>/g, WILDCARD)
    .replace(/\s(?:aria-label|placeholder|alt|title)="([^"]*)"/g, '>$1<')
    .replace(/<\/?(?:span|strong|em|b|i|abbr)\b[^>]*>/g, '')
    .replace(/<[^>]+>/g, '\n');
  return decode(body).split('\n').map(normalize).filter(Boolean);
}

/**
 * The store of a language: `published`, every text in its own words (`{placeholder}` and empty elements as
 * wildcards), and `english`, the English texts its translations are keyed by.
 */
async function readStore(lang) {
  const { english, translated } = await scriptStrings(lang);
  const fromPages = (await Promise.all(pages.map((page) => download(`${store}${lang}/${page}`)))).flatMap(pageTexts);
  const fromScript = translated.map((s) =>
    normalize(s.replace(/<(\w+)[^>]*><\/\1>/g, WILDCARD).replace(/<[^>]+>/g, '').replace(/\{\w+\}/g, WILDCARD)),
  );
  return { published: [...fromScript, ...fromPages], english: new Set(english.map(normalize)) };
}

/**
 * Whether a text of the test is in the published texts. The test writes values (a count, the product, the
 * promo code) into the store's sentences, so the text is cut at its values, numbers, brackets and commas:
 * each piece that has a letter must be a part of one published text. `null` for a real regular expression.
 */
function isPublished(item, published) {
  const plain = published.map((p) => normalize(p.replaceAll(WILDCARD, ' ')));
  if (item.regex && /[\\^$.*+?()[\]{}|]/.test(item.text.replace(/\\\//g, ''))) return null;
  const parts = item.regex ? [item.text.replace(/\\\//g, '/')] : item.parts;
  return parts
    .flatMap((part) => part.split(/[\d()（），,:：]+/u))
    .map(normalize)
    .filter((piece) => /\p{L}/u.test(piece))
    .every((piece) => plain.some((p) => p.includes(piece)));
}

// ---------------------------------------------------------------------------------------------------------

const errors = [];
const fail = (lang, file, line, message) => errors.push(`[${lang}] ${relative(process.cwd(), file)}:${line}  ${message}`);

const source = journey(tokenize(readFileSync(sourceFile, 'utf8')), sourceTitle);
const sourceTexts = texts([...source.helper, ...source.test]);
const sourceCalls = [...calls(source.helper), '|', ...calls(source.test)];
const sourceSteps = sourceTexts.filter((t) => t.kind === 'step');
const english = new Set(sourceTexts.map((t) => normalize(t.text)));

const files = readdirSync(testsDir).filter((f) => /^vision\.order\.[a-z]{2}\.spec\.ts$/.test(f)).sort();
if (files.length === 0) errors.push('No translated test: tests/vision.order.<lang>.spec.ts');
const { journeys } = createRequire(import.meta.url)('../../shared/data.cjs');
const journeysSeen = new Map();

for (const name of files) {
  const lang = name.split('.')[2];
  const file = join(testsDir, name);
  const content = readFileSync(file, 'utf8');
  let parsed;
  try {
    parsed = journey(tokenize(content), undefined);
  } catch (error) {
    fail(lang, file, 1, `cannot read the test: ${error.message}`);
    continue;
  }
  const items = texts([...parsed.helper, ...parsed.test]);
  const allowed = new Set([...(ALLOWED['*'] ?? []), ...(ALLOWED[lang] ?? [])]);

  // The store of the language, and the Vision test of its own.
  if (!content.includes('${baseUrl}' + lang + '/')) fail(lang, file, 1, `the test does not open the store in ${lang}: test.use({ baseURL: \`\${baseUrl}${lang}/\` })`);
  const settings = /visionSettings\('(\w+)'\)/.exec(content);
  if (!settings) fail(lang, file, 1, 'no visionSettings(…) call');
  else if (!(settings[1] in journeys)) fail(lang, file, 1, `the Vision journey "${settings[1]}" is not in shared/data.cjs (journeys)`);
  else if (settings[1] === 'order' || journeysSeen.has(settings[1])) fail(lang, file, 1, `the Vision journey "${settings[1]}" is shared with another test: give this language its own, in shared/data.cjs`);
  else journeysSeen.set(settings[1], lang);

  let shop;
  try {
    shop = await readStore(lang);
  } catch (error) {
    fail(lang, file, 1, `cannot read the published translations of the store: ${error.message}`);
  }

  for (const item of items) {
    const text = normalize(item.text);
    // (b) Not the English of the source test, nor an English text of the store.
    if (!allowed.has(text) && (english.has(text) || shop?.english.has(text))) {
      fail(lang, file, item.line, `${item.kind} "${item.text}" is still in English`);
    }
    // (c) The labels and expected texts are those of the published store.
    if (shop && ['name', 'label', 'text', 'expected'].includes(item.kind) && !allowed.has(text)) {
      if (isPublished(item, shop.published) === false) {
        fail(lang, file, item.line, `${item.kind} "${item.text}" is not in the published store (${store}i18n/${lang}.js, ${store}${lang}/)`);
      }
    }
  }

  // (d) The same steps: the same calls in the same order, so the same Vision steps at the same places.
  const steps = items.filter((t) => t.kind === 'step');
  const own = [...calls(parsed.helper), '|', ...calls(parsed.test)];
  if (steps.length !== sourceSteps.length) {
    fail(lang, file, steps[0]?.line ?? 1, `${steps.length} Vision steps, ${sourceSteps.length} in English (${sourceSteps.map((s) => s.text).join(' / ')})`);
  }
  if (own.join(' ') !== sourceCalls.join(' ')) {
    const at = own.findIndex((c, k) => c !== sourceCalls[k]);
    fail(lang, file, 1, `the steps differ from the English test at call ${at + 1}: "${own[at] ?? '(end)'}" instead of "${sourceCalls[at] ?? '(end)'}"`);
  }
  const duplicates = steps.filter((s, k) => steps.findIndex((o) => normalize(o.text) === normalize(s.text)) !== k);
  for (const d of duplicates) fail(lang, file, d.line, `Vision step "${d.text}" is named twice`);
}

if (errors.length > 0) {
  console.error(`check:languages: ${errors.length} problem(s)\n${errors.map((e) => `  ${e}`).join('\n')}`);
  process.exit(1);
}
console.log(`check:languages: ${files.length} languages (${files.map((f) => f.split('.')[2]).join(', ')}) — ${sourceSteps.length} Vision steps each, every text in its language and in the published store (${store}).`);
