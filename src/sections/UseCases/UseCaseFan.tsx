import type { CSSProperties } from 'react';
import { PhoneScreen } from '../../components/ui/PhoneScreen';
import { useCases, type UseCase } from '../../content/useCases';
import { cx } from '../../lib/cx';
import styles from './UseCaseFan.module.css';

/** Largest turn of the outermost phones, in degrees. */
const MAX_TILT = 18;

/**
 * Above this many phones only the outermost two carry a caption card, on their inner top
 * corner (as in the reference); with fewer, every phone has one on its outer corner.
 */
const CAPTION_ALL_UP_TO = 3;

// TEMPORARY (owner request): the three use cases plus two repeats make five phones, to judge
// the fan. The captioned outer phones are different partners (Kòrdle left, Summer Pick'n Win
// right). Remove this and use `useCases` directly once there are enough real ones.
const bySlug = (slug: string) => useCases.find((useCase) => useCase.slug === slug);
const temporaryFive = ['kordle', 'summer-pick-n-win', 'week-knallers', 'kordle', 'summer-pick-n-win'].map(bySlug);
export const fanUseCases: readonly UseCase[] = temporaryFive.every((useCase) => useCase !== undefined)
  ? (temporaryFive as UseCase[])
  : useCases;

// TEMPORARY (owner request): a brand logo for every phone of the mockups hero, to judge how
// five logos look. Not related to the recordings shown. Partner names from partners.ts, one
// per phone of `fanUseCases`; remove this (the phones then use `UseCase.partner`) once there
// are enough real use cases.
export const fanLogoPartners: readonly (string | undefined)[] = [
  'Kordle',
  'Bingo Bengo',
  'Amstel Bright',
  'Fresh Market Curaçao',
  'Van den Tweel Supermarket',
];

export interface UseCaseFanProps {
  className?: string;
}

/**
 * Use cases as a fan of phones playing their screen recordings: the middle upright, the
 * outer ones turned in towards it, with caption cards (see `CAPTION_ALL_UP_TO`). Below 640px
 * it becomes a sideways-scrolling row. Used by the "What we've built" section; the mockups
 * hero shows the same phones (`fanUseCases`) in its own peeking row (Hero/HeroPhones).
 */
export function UseCaseFan({ className }: UseCaseFanProps) {
  const half = (fanUseCases.length - 1) / 2;
  const crowded = fanUseCases.length > CAPTION_ALL_UP_TO;

  return (
    <ul className={cx(styles.fan, className)} style={{ '--count': fanUseCases.length } as CSSProperties}>
      {fanUseCases.map((useCase, index) => {
        // -1 (leftmost) .. 0 (middle) .. 1 (rightmost)
        const offset = half === 0 ? 0 : (index - half) / half;
        const side = offset < 0 ? 'left' : offset > 0 ? 'right' : 'middle';
        const captioned = !crowded || Math.abs(offset) === 1;
        const style = {
          '--tilt': `${offset * MAX_TILT}deg`,
          '--depth': Math.abs(offset),
        } as CSSProperties;

        return (
          <li key={`${useCase.slug}-${index}`} className={styles.item} style={style}>
            <figure className={styles.figure}>
              <div className={styles.turn}>
                <PhoneScreen clip={useCase.clip} />
              </div>
              {captioned ? (
                <figcaption className={cx(styles.badge, styles[side], crowded && styles.inner)}>
                  <span className={cx('t-label', styles.client)}>{useCase.client}</span>
                  <span className={styles.name}>{useCase.title}</span>
                  <span className={styles.category}>{useCase.category}</span>
                </figcaption>
              ) : (
                <figcaption className="visually-hidden">
                  {useCase.title}, {useCase.client}
                </figcaption>
              )}
            </figure>
          </li>
        );
      })}
    </ul>
  );
}
