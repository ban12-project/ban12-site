import { pageMetadata, Schema } from '../metadata';
import Adventure from './ascent/adventure';

export const metadata = pageMetadata('/game');

export default function Page() {
  return (
    <>
      <Schema path="/game" />
      <Adventure />
    </>
  );
}
