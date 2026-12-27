import { PhoneScreen } from '../../components/ui/PhoneScreen';
import { cx } from '../../lib/cx';
import { fanUseCases } from '../UseCases';
import styles from './HeroPhones.module.css';

/** Sizes of the phones from left to right, as on scratcher.io: small, medium, large in the middle. */
const SIZES = ['sm', 'md', 'lg', 'md', 'sm'] as const;

/**
 * The mockups hero's stage, after the headline: a row of five phones playing the use cases
 * of the "What we've built" fan, arranged like scratcher.io's (sizes, flat tilts, the outer
 * phones raised a little, a fade over their bottoms). Only their tops show in the first
 * screen; the rest comes into view on scrolling. No brand logos on the phones (owner,
 * 2026-12-21). Below 600px the row shows three phones (small, large, small), huddled together:
 * the large one in front, the small ones lower and tucked behind it.
 */
export function HeroPhones() {
  const last = fanUseCases.length - 1;
  const middle = Math.floor(last / 2);

  return (
    <div className={styles.stage}>
      <ul className={styles.row}>
        {fanUseCases.map((useCase, index) => {
          const size = SIZES[Math.round((index / Math.max(1, last)) * (SIZES.length - 1))] ?? 'md';
          return (
            <li
              key={`${useCase.slug}-${index}`}
              className={cx(
                styles.item,
                styles[size],
                styles[`at${index}`],
                index !== 0 && index !== middle && index !== last && styles.wideOnly,
              )}
            >
              <figure className={styles.figure}>
                <div className={styles.turn}>
                  <PhoneScreen clip={useCase.clip} />
                </div>
                <figcaption className="visually-hidden">
                  {useCase.title}, {useCase.client}
                </figcaption>
              </figure>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
