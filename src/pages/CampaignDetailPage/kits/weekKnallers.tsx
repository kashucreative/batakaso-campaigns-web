import marketPhoto from '../../../assets/vdt/vdt-store-market.webp';
import flyer from '../../../assets/vdt/week-knallers-flyer.webp';
import page from '../CampaignDetailPage.module.css';
import { IdeaSketch } from '../IdeaSketch';
import styles from './kits.module.css';
import type { CampaignKit } from './types';
import { Groceries, ScannerIcon, StorePhoto, StoreSign } from './vdt';

/**
 * The weekly flyer the game grew out of, in the Opportunity chapter: a real Week Knallers flyer
 * of Van den Tweel's (the owner's image, 2026-12-24; the week of 6 to 12 November), the whole
 * page of it.
 */
function Flyer() {
  return <img className={styles.wFlyer} src={flyer} alt="" width={800} height={1006} loading="lazy" decoding="async" />;
}

/**
 * Week Knallers (Van den Tweel Supermarket): the page all the others follow (owner). The game's
 * purple and orange; the week's groceries in a basket and the game's "???" price card round the
 * phone; the store with the supermarket's advertising and one of its weekly flyers; the
 * owner's own sketch of the idea, drawn as you watch.
 */
export const weekKnallersKit: CampaignKit = {
  BannerProps: () => (
    <Groceries>
      <span className={page.priceCard}>???</span>
    </Groceries>
  ),
  Scene: () => <StorePhoto src={marketPhoto} />,
  Sign: StoreSign,
  Print: Flyer,
  mark: 'barcode',
  Sketch: IdeaSketch,
  stops: [
    { label: 'Guess the price', still: 'Guess the price' },
    { label: 'Your result', still: 'Your receipt' },
    { label: 'Rankings', still: 'Leaderboard' },
  ],
  ResultsIcon: ScannerIcon,
  paperBrand: ['Week', 'Knallers'],
};
