import type { CSSProperties, FocusEventHandler, MouseEventHandler, Ref } from 'react';
import { PhoneScreen } from '../../ui/PhoneScreen';
import type { Campaign } from '../../../content/campaigns';
import { cx } from '../../../lib/cx';
import type { CSSVariables } from '../../../lib/cssVars';
import styles from './CampaignTile.module.css';

export interface CampaignTileProps {
  campaign: Campaign;
  /** Play the recording (the gallery's nearest tile). Otherwise the phone holds its first frame. */
  live?: boolean;
  /** 'depth': a screen in the corridor (it fills the unit the gallery places); 'flat': a grid card. */
  variant: 'depth' | 'flat';
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLAnchorElement>;
  /** The tile's index, read by the gallery's handlers. */
  index?: number;
  /**
   * Not a link: the billboard alone, as a picture (hidden from assistive technology; no hover).
   * For showing a campaign's screen somewhere else than the gallery (its own page).
   */
  decorative?: boolean;
  onFocus?: FocusEventHandler<HTMLAnchorElement>;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}

/** The campaign's colours as the custom properties the tile and its glow use. */
export function campaignColourVars(campaign: Campaign): CSSVariables {
  const { from, to, accent, ink } = campaign.colours;
  return {
    '--c-from': from,
    '--c-to': to,
    '--c-accent': accent,
    '--c-ink': ink === 'dark' ? '#0a0a0a' : '#ffffff',
    '--c-ink-soft': ink === 'dark' ? 'rgb(10 10 10 / 0.72)' : 'rgb(255 255 255 / 0.8)',
  };
}

/**
 * One campaign as a framed billboard: its gradient with soft shapes (or its own picture,
 * `tileImage`), the title in heavy display type (or the game's own logo, `tileLogo`), the
 * client under it, or the client's logo over it (`tileClientLogo`; no client at all when it is
 * the title itself, as for a game that is its own brand), and the game in a phone (or a screen, for
 * a landscape recording). No category chip (owner, 2026-12-24); the category is still in the
 * link's name. The whole tile is a link to the detail page.
 */
export function CampaignTile({
  campaign,
  live = false,
  variant,
  className,
  style,
  ref,
  index,
  decorative = false,
  onFocus,
  onClick,
}: CampaignTileProps) {
  const landscape = campaign.clip.width > campaign.clip.height;
  const billboard = (
      <span className={styles.frame}>
        <span className={cx(styles.board, landscape && styles.landscape)}>
          {campaign.tileImage ? (
            <img className={styles.backdrop} src={campaign.tileImage} alt="" decoding="async" />
          ) : (
            <span className={styles.shapes} aria-hidden="true" />
          )}
          <span className={cx(styles.copy, campaign.tileClientLogo && styles.lockup)}>
            {campaign.tileClientLogo && (
              <img
                className={styles.clientLogo}
                src={campaign.tileClientLogo.src}
                alt=""
                width={campaign.tileClientLogo.width}
                height={campaign.tileClientLogo.height}
                decoding="async"
              />
            )}
            {campaign.tileLogo ? (
              <img
                className={styles.logo}
                src={campaign.tileLogo.src}
                alt=""
                width={campaign.tileLogo.width}
                height={campaign.tileLogo.height}
                decoding="async"
              />
            ) : (
              <span className={styles.title}>{campaign.title}</span>
            )}
            {campaign.client !== campaign.title && !campaign.tileClientLogo && (
              <span className={styles.client}>{campaign.client}</span>
            )}
          </span>
          <span className={styles.device}>
            <PhoneScreen clip={campaign.clip} hold={!live} className={styles.phone} />
          </span>
          <span className={styles.light} aria-hidden="true" />
        </span>
      </span>
  );
  if (decorative) {
    return (
      <span className={cx(styles.tile, styles[variant], styles.picture, className)} style={{ ...campaignColourVars(campaign), ...style }} aria-hidden="true">
        {billboard}
      </span>
    );
  }
  return (
    <a
      ref={ref}
      href={`/campaigns/${campaign.slug}`}
      className={cx(styles.tile, styles[variant], className)}
      style={{ ...campaignColourVars(campaign), ...style }}
      aria-label={`${campaign.client === campaign.title ? campaign.title : `${campaign.title}, ${campaign.client}`}: ${campaign.category}`}
      data-index={index}
      onFocus={onFocus}
      onClick={onClick}
    >
      {billboard}
    </a>
  );
}
