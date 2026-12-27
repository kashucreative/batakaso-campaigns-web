import vdtCoin from '../assets/vdt/vdt-coin.webp';
import type { CoinTossCoin } from '../components/ui/CoinToss';
import { partners } from './partners';

/*
 * The coin between the Batakaso and Week Knallers sections (CoinToss, at the top of
 * WeekKnallersShowcase): tossed up as the Batakaso section ends, it lands Van den Tweel side up
 * and stays there as the divider.
 *
 * The front is the owner's coin: `src/assets/vdt/vdt-coin.webp` (231 x 244, WebP quality 90
 * with alpha, about 22 kB, about twice its size on screen), made from the owner's 1536 x 1024
 * PNG: alpha below 20 dropped (a faint halo), cropped to the coin, resized with premultiplied
 * alpha (Pillow, LANCZOS). It is shown exactly as it is while the coin rests; while it spins,
 * the 3D coin wears the same image, its face un-squashed into a circle.
 *
 * To use another image: encode it the same way, import it here and set `front.src`, `width`
 * and `height` (its pixel size) and `face` (where the coin's face is in it, see CoinFace).
 * Without `src` the front is drawn: gold, with the store's logo embossed. The back is drawn
 * (Batakaso's "B." on the same gold) unless `back.src` is set.
 */

const STORE = 'Van den Tweel Supermarket';

const storeLogo = partners.find((partner) => partner.name === STORE);
if (!storeLogo) throw new Error(`coinDivider: no partner "${STORE}"`);

export const coinDivider: CoinTossCoin = {
  front: {
    // The owner's coin (received 2026-12-18). A later version goes here.
    src: vdtCoin,
    width: 231,
    height: 244,
    /** The face in this image: seen a little from the right (its milled edge shows there), so
        it is an ellipse, 0.88 times as wide as it is tall (the coin turned about 28 degrees). */
    face: { x: 0.465, y: 0.4995, rx: 0.464, ry: 0.4995 },
    /** For the drawn face (without `src`): the store's logo, white on transparent. */
    logo: { src: storeLogo.src, width: storeLogo.width, height: storeLogo.height },
  },
  back: {},
};
