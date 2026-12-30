import type { Metadata, ResolvingMetadata } from 'next';

import HomeHeader from '#/components/home-header';
import HomeLanding from '#/components/home-landing';
import R3fEntry from '#/components/r3f-entry';
import { getDictionary, type Locale } from '#/lib/i18n';

export async function generateMetadata(
  { params }: PageProps<'/[lang]'>,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { lang } = await params;
  const messages = await getDictionary(lang as Locale);
  const description = messages.home.sceneDescription;

  return {
    description,
    openGraph: { ...(await parent).openGraph, description },
  };
}

export default function HomePage() {
  return (
    <>
      <HomeHeader variant="immersive" />
      <main className="relative h-dvh w-screen overflow-hidden">
        <HomeLanding />
      </main>
      <R3fEntry />
    </>
  );
}
