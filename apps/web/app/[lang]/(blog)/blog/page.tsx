import { pageAlternates } from '@repo/i18n/alternates';
import type { Metadata } from 'next';

import PostList from '#/components/blog/post-list';
import { getAllPosts } from '#/lib/blog/api';
import { HOME_OG_IMAGE_URL } from '#/lib/blog/constants';
import { getDictionary, i18n, type Locale } from '#/lib/i18n';

export default async function BlogPage() {
  const posts = await getAllPosts();

  return <PostList posts={posts} />;
}

export async function generateMetadata({
  params,
}: PageProps<'/[lang]/blog'>): Promise<Metadata> {
  const { lang } = await params;
  const { blog } = await getDictionary(lang as Locale);

  return {
    ...blog,
    alternates: pageAlternates(i18n, lang, '/blog'),
    openGraph: { ...blog, images: [HOME_OG_IMAGE_URL] },
  };
}
