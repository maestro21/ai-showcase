// Texts of the page. English is the source; Russian lives only in its own file.
const known = ['en', 'ru'];
let texts = {}, language = 'en', plural = new Intl.PluralRules('en');

export function firstLanguage() {
  const saved = localStorage.getItem('citytime.lang');
  if (known.includes(saved)) return saved;
  return navigator.language?.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

export async function setLanguage(next) {
  language = known.includes(next) ? next : 'en';
  const answer = await fetch(`i18n/${language}.json`);
  if (!answer.ok) throw new Error(`No texts for ${language}`);
  texts = await answer.json();
  plural = new Intl.PluralRules(language);
  localStorage.setItem('citytime.lang', language);
  document.documentElement.lang = language;
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-label]')) {
    node.setAttribute('aria-label', t(node.dataset.i18nLabel));
    if (node.matches('button')) node.title = t(node.dataset.i18nLabel);
  }
  return language;
}

export const currentLanguage = () => language;
export const has = (key) => key in texts;

// `{name}` is replaced from `values`; a text with plural forms is chosen by `values.n`.
export function t(key, values = {}) {
  let text = texts[key];
  if (text === undefined) return key;
  if (typeof text === 'object') text = text[plural.select(values.n)] ?? text.other;
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? `{${name}}`);
}

export const number = (value, digits = 0) => new Intl.NumberFormat(language, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
export const date = (iso) => new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
