import type { MarqueeLogo } from '../components/ui/LogoMarquee';
import amstelBright from '../assets/logos/amstel-bright.webp';
import bingoBengo from '../assets/logos/bingo-bengo.webp';
import changes from '../assets/logos/changes.webp';
import freshMarket from '../assets/logos/fresh-market.webp';
import kordle from '../assets/logos/kordle.webp';
import vanDenTweel from '../assets/logos/van-den-tweel.webp';
import ydk from '../assets/logos/ydk.webp';

/**
 * Partner logos for the rolling banner, in display order.
 *
 * The files in src/assets/logos are white-on-transparent conversions of the
 * partners' original artwork, all 176px tall (2x). `width`/`height` are the
 * file's pixel size; `displayHeight` is tuned per logo so compact marks and
 * wide wordmarks carry a similar visual weight.
 */
export const partners: readonly MarqueeLogo[] = [
  { name: 'Changes', src: changes, width: 215, height: 176, displayHeight: 64 },
  { name: 'Amstel Bright', src: amstelBright, width: 619, height: 176, displayHeight: 50 },
  { name: 'Bingo Bengo', src: bingoBengo, width: 354, height: 176, displayHeight: 72 },
  { name: 'Fresh Market Curaçao', src: freshMarket, width: 436, height: 176, displayHeight: 58 },
  { name: 'Kordle', src: kordle, width: 501, height: 176, displayHeight: 48 },
  { name: 'Van den Tweel Supermarket', src: vanDenTweel, width: 205, height: 176, displayHeight: 72 },
  { name: 'YDK', src: ydk, width: 434, height: 176, displayHeight: 50 },
];
