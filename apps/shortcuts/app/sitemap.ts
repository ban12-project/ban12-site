import { pageAlternates } from '@repo/i18n/alternates';
import type { MetadataRoute } from 'next';
import { getAlbums, getCollections, getShortcuts } from '#/lib/db/queries';
import { i18n } from '#/lib/i18n';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = new URL(process.env.NEXT_PUBLIC_HOST_URL!).origin;
  const [shortcuts, collections, albums] = await Promise.all([
    getShortcuts(),
    getCollections(),
    getAlbums(),
  ]);

  function entry(path: string, updatedAt?: string) {
    const { canonical, languages } = pageAlternates(
      i18n,
      i18n.defaultLocale,
      path,
      origin,
    );
    return {
      url: canonical,
      ...(updatedAt && { lastModified: new Date(updatedAt) }),
      alternates: { languages },
    };
  }

  return [
    entry(''),
    ...shortcuts.map(({ uuid, updatedAt }) => entry(`/get/${uuid}`, updatedAt)),
    ...collections.map(({ id, updatedAt }) =>
      entry(`/collection/${id}`, updatedAt),
    ),
    ...albums.map(({ id, updatedAt }) => entry(`/album/${id}`, updatedAt)),
  ];
}
