import { SiteLink } from './campaign';
import { FruitFilm } from './film';
import Journey from './journey';
import { pageMetadata, Schema } from './metadata';
import Product from './product';
import { Questions } from './questions';
import { Footer } from './shell';

export const metadata = pageMetadata('/');
export default function Page() {
  return (
    <>
      <SiteLink
        className="fixed top-2.5 left-2.5 z-20 -translate-y-[160%] bg-surface p-3 focus:translate-y-0"
        href="#shop"
      >
        跳至选购
      </SiteLink>
      <main>
        <link
          rel="preload"
          as="image"
          href="/kuimen.webp"
          media="(aspect-ratio > 1/1)"
        />
        <link
          rel="preload"
          as="image"
          href="/kuimen-mobile.webp"
          media="(aspect-ratio <= 1/1)"
        />
        <Schema path="/" />
        <Journey />
        <FruitFilm />
        <Product />
        <Questions home />
      </main>
      <Footer />
    </>
  );
}
