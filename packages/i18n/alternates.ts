import type { I18nConfig } from './server';

// Match the unprefixed default locale used by the public routes. Sitemaps
// need absolute URLs, while page metadata resolves paths against metadataBase.
export function pageAlternates(
  i18n: I18nConfig,
  lang: string,
  path: string,
  origin = '',
) {
  const suffix = path === '/' ? '' : path;
  const languages = Object.fromEntries(
    Object.keys(i18n.locales).map((locale) => [
      locale,
      origin +
        (locale === i18n.defaultLocale ? suffix || '/' : `/${locale}${suffix}`),
    ]),
  );
  return { canonical: languages[lang], languages };
}
