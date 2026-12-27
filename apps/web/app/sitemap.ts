import { pageAlternates } from '@repo/i18n/alternates';
import type { MetadataRoute } from 'next';

import { getAllPosts } from '#/lib/blog/api';
import { getRestaurants } from '#/lib/db/queries';
import { i18n } from '#/lib/i18n';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = new URL(process.env.NEXT_PUBLIC_HOST_URL!).origin;

  function entry(path: string, lastModified?: Date) {
    const { canonical, languages } = pageAlternates(
      i18n,
      i18n.defaultLocale,
      path,
      origin,
    );
    return {
      url: canonical,
      lastModified,
      alternates: { languages },
    };
  }

  const restaurants = await getRestaurants();

  return [
    entry('/'),
    entry('/follow-up'),
    entry('/blog'),
    ...restaurants.flatMap(({ ai_summarize, updated_at }) =>
      ai_summarize?.restaurantName
        ? [
            entry(
              `/follow-up/${encodeURIComponent(ai_summarize.restaurantName)}`,
              updated_at,
            ),
          ]
        : [],
    ),
    ...getAllPosts().map((post) =>
      entry(
        `/blog/posts/${encodeURIComponent(post.slug)}`,
        new Date(post.date),
      ),
    ),
  ];
}
