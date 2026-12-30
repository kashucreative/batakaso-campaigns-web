import type { ComponentType } from 'react';
import type { GameplayControlProps } from '../GameplayDemo';

/** How chapter 01's number is shown: on a product sticker, on letter tiles, on a scoreboard, or on a ticket. */
export type ChapterMark = 'barcode' | 'tiles' | 'score' | 'ticket';

/**
 * What a campaign brings to its page (CampaignDetailPage.tsx). The page's structure is the same
 * for every campaign, and its colours come from its theme (src/components/campaigns/themes); a
 * kit fills the places where the campaign's own things stand. Everything a kit renders is
 * decorative (the page hides it from assistive technology).
 */
export interface CampaignKit {
  /**
   * The banner's bulbs, round the board and on the ring behind the screen. `false` for a campaign
   * whose board is a picture of its own (its theme's `--board-texture`): no bulbs, a plain ring.
   * Default: true.
   */
  lights?: boolean;
  /** The ring behind the banner's screen. `false`: no ring (owner, for Kòrdle). Default: true. */
  ring?: boolean;
  /**
   * The banner's shape. `board` (default): a board flush with the screen's left edge, on the
   * first screen's dark gradient. `full`: no board; the whole first screen, header included, is
   * the campaign's picture (its theme's `--first-screen`), at least as tall as the screen.
   */
  banner?: 'board' | 'full';
  /**
   * The first screen's own picture (optional, for a `banner: 'full'` kit): it lies behind the
   * header and the banner and fills the first screen. With it the banner shows no game screen and
   * no props (the picture is the product shot); stacked, the theme's `--backdrop-room` keeps room
   * for it under the copy.
   */
  Backdrop?: ComponentType;
  /**
   * The banner's fact stickers. `false`: left out (the campaign's copy says them). `'line'`: no
   * stickers; the three facts in one line under the banner's copy. Default: true.
   */
  facts?: boolean | 'line';
  /** The banner's title as the campaign's own logo (optional), instead of its name in text. */
  logo?: { src: string; width: number; height: number };
  /**
   * The banner's facts with an icon each (optional): for the client, the game type and the
   * channel, in that order. With them the facts stand under the title, a line each, instead of
   * on stickers in the banner's top right corner.
   */
  factIcons?: readonly [string, string, string];
  /**
   * The pictures over the banner's steps (the campaign's `intro.steps`), in the same order
   * (optional). Decorative: the step's words stand under each.
   */
  stepIcons?: readonly { src: string; width: number; height: number }[];
  /** The banner's product shot: what stands round the game's screen (not with a `Backdrop`). */
  BannerProps?: ComponentType;
  /** 01: the scene behind the chapter (a photo, or a drawn one). It fills its box. */
  Scene: ComponentType;
  /**
   * 01: how the scene stands. `bleed` (default): from the screen's right edge, fading out toward
   * the text and at its top and bottom. `framed`: the box is the room right of the text, with no
   * fade and no light on it; the kit's `Scene` places a picture with a frame of its own in it.
   * `picture`: the box is the whole chapter, behind the text, with no fade and no light on it; the
   * kit's `Scene` is the chapter's picture and fades it itself.
   */
  scene?: 'bleed' | 'framed' | 'picture';
  /** 01 (optional): the sign in the scene, hanging on two wires. */
  Sign?: ComponentType;
  /** 01 (optional): something standing on the chapter's number. */
  MarkPerch?: ComponentType;
  /** 01 (optional): the printed piece standing in front of the scene (on the page's sheet of paper). */
  Print?: ComponentType;
  /** 01: how the chapter's number is shown. */
  mark: ChapterMark;
  /** 02: the idea sketched in the notebook. */
  Sketch: ComponentType<{ className?: string }>;
  /**
   * 03: the slider's three stops, in the game's order: the name under the slider, and the still
   * it shows (its caption in the campaign's `gameplay.stills`, campaigns.ts).
   */
  stops: readonly { label: string; still: string }[];
  /**
   * 03 (optional): the campaign's own control for choosing a stop, instead of the slider. It
   * must be usable with the keyboard (buttons).
   */
  GameplayControl?: ComponentType<GameplayControlProps>;
  /** 03 (optional): something of the campaign's under the chapter's copy (the game's steps, say). */
  GameplayAside?: ComponentType;
  /**
   * 03 (optional): the campaign's own picture of the game, to play with, in place of the three
   * screens on their ring. With it `stops` can be empty: then there is no slider either.
   */
  GameplayStage?: ComponentType;
  /** 04: the icon before the chapter's number. */
  ResultsIcon: ComponentType<{ className?: string }>;
  /** 04: the campaign's name on the printed receipt, on two lines (not needed with `ResultsVisual`). */
  paperBrand?: readonly [string, string];
  /** 04 (optional): the campaign's own picture of results, instead of the receipt printer. */
  ResultsVisual?: ComponentType;
  /**
   * 04 (optional). `plain`: no picture at all; the heading on the left, the copy on the right, a
   * rule, then the figures.
   */
  results?: 'plain';
  /** The call to action (optional): something of the campaign's standing beside it. */
  CtaVisual?: ComponentType;
}
