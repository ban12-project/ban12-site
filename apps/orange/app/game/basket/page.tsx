import { pageMetadata, Schema } from '../../metadata';
import Game from '../game';

export const metadata = pageMetadata('/game/basket');

export default function Basket() {
  return (
    <>
      <Schema path="/game/basket" />
      <Game />
    </>
  );
}
