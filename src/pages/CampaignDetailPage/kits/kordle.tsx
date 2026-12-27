import type { CSSProperties, ReactNode } from 'react';
import iconCalendar from '../../../assets/campaigns/kordle-icon-calendar.webp';
import iconShare from '../../../assets/campaigns/kordle-icon-share.webp';
import iconTrophy from '../../../assets/campaigns/kordle-icon-trophy.webp';
import iconUser from '../../../assets/campaigns/kordle-icon-user.webp';
import logo from '../../../assets/campaigns/kordle-logo.webp';
import hill from '../../../assets/campaigns/kordle-hill.webp';
import dolphin from '../../../assets/campaigns/kordle-mascot-dolphin.webp';
import goat from '../../../assets/campaigns/kordle-mascot-goat.webp';
import iguana from '../../../assets/campaigns/kordle-mascot-iguana.webp';
import trupial from '../../../assets/campaigns/kordle-mascot-trupial.webp';
import type { CSSVariables } from '../../../lib/cssVars';
import { cx } from '../../../lib/cx';
import type { GameplayControlProps } from '../GameplayDemo';
import { Arrow, DrawnSketch, Fill, Ink, LEFT_PAGE, RIGHT_PAGE, Word, boxes, phone, roundRect, trophy } from './DrawnSketch';
import styles from './kits.module.css';
import type { CampaignKit } from './types';

/*
 * Kòrdle's kit. The game is the island's own, so its page stands in Curaçao (owner, 2026-12-23,
 * with two illustrations of their own): the whole first screen is the Queen Juliana bridge over
 * the bay (`banner: 'full'`, the theme's `--first-screen`; no bulbs and no ring behind the
 * phone, `lights: false` and `ring: false`), ending in a wave; 01's scene is the island's green
 * hill on a big square tile like the game's (`scene: 'framed'`; the owner's mock-up of the
 * chapter, 2026-12-24; the Handelskade, first on the tile, is the gallery's screen). Nothing on the page is borrowed from the supermarket's (no bulbs, no
 * hanging store sign, no slider, no receipt printer): 03 is played on the game's board, where
 * "Purba" solves the word (`GameplayControl`), 04 shows the game's own kind of results, numbered tiles with bars
 * (`ResultsVisual`).
 *
 * The game's own artwork (owner, 2026-12-24; src/assets/campaigns/kordle-*): its logo is the
 * banner's title (`logo`) and heads 01's card, the game's board; its icons lead the banner's facts
 * (`factIcons`) and its cup is on 04's card; its animals stand about: the dolphin coming out
 * from behind the phone, the trupial on 01's number (`MarkPerch`), the goat behind 04's card,
 * the iguana on the call to action's button (`CtaVisual`).
 * The letter tiles and cards are drawn here (CSS) after the game's own look: white tiles with
 * blue letters, its light blue and its yellow. The words on them are the game's own (its name,
 * and the recording's game: "DANSA" guessed first, then "DUSHI", the word).
 */

/** A letter tile, `--s` wide. */
function Tile({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <span className={cx(styles.tile, className)} style={style}>
      {children}
    </span>
  );
}

/** The word solved in the recording. */
const SOLVED = ['D', 'U', 'S', 'H', 'I'] as const;

/**
 * Round the phone: three big tiles of the game's name behind it (K and R white, Ò on the game's
 * yellow) and the game's dolphin coming out from behind the phone on the right (its head and
 * fins; the rest of it is behind the phone). No solved word here (owner, 2026-12-24): the word is
 * solved further down the page.
 */
function BannerProps() {
  return (
    <>
      <Tile className={cx(styles.prop, styles.slide, styles.kBigK)} style={{ '--i': 0 } as CSSVariables}>
        K
      </Tile>
      <Tile className={cx(styles.prop, styles.slide, styles.tileNear, styles.kBigO)} style={{ '--i': 1 } as CSSVariables}>
        Ò
      </Tile>
      <Tile className={cx(styles.prop, styles.slide, styles.kBigR)} style={{ '--i': 2 } as CSSVariables}>
        R
      </Tile>
      <span className={cx(styles.prop, styles.slide, styles.kDolphin)} style={{ '--i': 3 } as CSSVariables}>
        <img src={dolphin} alt="" width={575} height={232} decoding="async" />
      </span>
    </>
  );
}

/**
 * 01's scene: the island's green hill (the owner's illustration, 2026-12-24) on a big square
 * tile like the game's. The Handelskade, which was on the tile before, is the game's screen in
 * the campaigns gallery (`tileImage` in campaigns.ts).
 */
function Scene() {
  return (
    <div className={styles.kScene}>
      <div className={styles.kSceneTile}>
        <span className={styles.kSceneFace}>
          <img className={styles.kHill} src={hill} alt="" width={1600} height={1000} loading="lazy" decoding="async" />
        </span>
      </div>
    </div>
  );
}

/** On 01's number: the game's trupial, turned to face the text. */
function MarkPerch() {
  return <img className={styles.kPerch} src={trupial} alt="" width={449} height={433} loading="lazy" decoding="async" />;
}

/** The recording's first guess, as the game marks it: the letter, how it did, the game's sign for that. */
const FIRST_GUESS = [
  ['D', 'hit', '\u2713'],
  ['A', 'miss', '\u00d7'],
  ['N', 'miss', '\u00d7'],
  ['S', 'near', '\u2194\ufe0e'],
  ['A', 'miss', '\u00d7'],
] as const;

/** The tile for each mark. */
const TILE_OF = { hit: 'tileHit', near: 'tileNear', miss: 'tileMiss' } as const;

/** Tries in a game (as in the recording), and how many are left after the first guess. */
const TRIES = 7;
const TRIES_LEFT = 6;

/**
 * 01's printed piece: the game's board in the middle of a game (owner, 2026-12-24: "game-play
 * alike"), as in the recording: the tries left, the first guess with its marks, the next word
 * typed in, the game's yellow button. The words on it are the game's own.
 */
function Print() {
  return (
    <div className={styles.play}>
      <div className={styles.playHead}>
        <img src={logo} alt="" width={919} height={338} loading="lazy" decoding="async" />
      </div>
      <div className={styles.playLeft}>
        <span>{TRIES_LEFT} intento ta sobra</span>
        <span className={styles.playPills}>
          {Array.from({ length: TRIES }, (_, index) => (
            <i key={index} className={cx(index >= TRIES_LEFT && styles.playSpent)} />
          ))}
        </span>
      </div>
      <div className={styles.playRow}>
        {FIRST_GUESS.map(([letter, mark, sign], index) => (
          <span key={index} className={styles[mark]}>
            <b>{letter}</b>
            <small>{sign}</small>
          </span>
        ))}
      </div>
      <span className={styles.playInput}>{SOLVED.join('')}</span>
      <span className={styles.playButton}>
        Purba <span>{'\u2192'}</span>
      </span>
    </div>
  );
}

/** 02's sketch: a word a day in five boxes; on a phone, guess by guess; a grid to share; a leaderboard. */
function Sketch({ className }: { className?: string }) {
  return (
    <DrawnSketch className={className}>
      <g transform={LEFT_PAGE}>
        <Word x={28} y={64} at={0} size={31} rotate={-2} tone="pen" w={257}>
          Word of the day
        </Word>
        <Ink d="M30 80C110 90 210 76 300 84" at={150} ms={300} tone="pen2" bold />
        <Ink d={boxes(26, 118, 56, 10, 5)} at={350} ms={700} />
        {[0, 1, 2, 3, 4].map((i) => (
          <Word key={i} x={44 + i * 66} y={160} at={900 + i * 60} size={34}>
            ?
          </Word>
        ))}
        <Word x={30} y={226} at={1150} size={23} w={100}>
          5 letters
        </Word>
        {/* A calendar's page: every day a new one. */}
        <Ink d={`${roundRect(34, 262, 74, 78, 8)}M34 286h74M54 252v20M88 252v20`} at={1250} ms={420} />
        <Word x={60} y={328} at={1500} size={32} tone="pen">
          1
        </Word>
        <Word x={126} y={312} at={1550} size={24} w={126}>
          every day,
        </Word>
        <Word x={126} y={342} at={1600} size={24} w={145}>
          a new word
        </Word>
      </g>
      <Arrow d="M405 318C440 286 470 280 506 284" head="M506 284l-17-10M506 284l-13 15" at={1700} />
      <g transform={RIGHT_PAGE}>
        <Ink d={phone(28, 52)} at={1850} ms={520} bold />
        <Ink d={boxes(48, 104, 26, 6, 5)} at={2150} ms={260} />
        <Ink d={boxes(48, 136, 26, 6, 5)} at={2280} ms={260} />
        <Ink d={boxes(48, 168, 26, 6, 5)} at={2410} ms={260} />
        <Fill x={48} y={104} size={26} at={2550} tone="pen" />
        <Fill x={144} y={104} size={26} at={2600} tone="pen2" />
        {[0, 1, 2, 3, 4].map((i) => (
          <Fill key={i} x={48 + i * 32} y={136} size={26} at={2650 + i * 40} tone="pen" />
        ))}
        <Ink d={roundRect(48, 226, 156, 34, 10)} at={2500} ms={260} tone="pen2" bold />
        <Ink d="M52 300h18m8 0h18m8 0h18m8 0h18m8 0h18M62 328h18m8 0h18m8 0h18m8 0h18M78 356h18m8 0h18m8 0h18" at={2560} ms={360} />
        <Word x={262} y={84} at={2700} size={27} rotate={-3} tone="pen" w={118}>
          Share it!
        </Word>
        <Ink d={boxes(268, 106, 22, 5, 5)} at={2760} ms={220} />
        <Ink d={boxes(268, 133, 22, 5, 5)} at={2840} ms={220} />
        <Fill x={268} y={106} size={22} at={2950} tone="pen" />
        <Fill x={349} y={106} size={22} at={2980} tone="pen2" />
        <Fill x={295} y={106} size={22} at={2990} tone="grey" />
        {[0, 1, 2, 3, 4].map((i) => (
          <Fill key={i} x={268 + i * 27} y={133} size={22} at={3000 + i * 30} tone="pen" />
        ))}
        <Word x={262} y={236} at={3050} size={25} w={159}>
          Leaderboard
        </Word>
        <Word x={266} y={276} at={3120} size={22}>
          1.
        </Word>
        <Word x={266} y={310} at={3170} size={22}>
          2.
        </Word>
        <Word x={266} y={344} at={3220} size={22}>
          3.
        </Word>
        <Ink d="M298 268h96M298 302h78M298 336h64" at={3150} ms={300} />
        <Ink d={trophy(430, 296)} at={3250} ms={420} tone="pen2" bold />
        <Word x={270} y={420} at={3400} size={27} rotate={-4} tone="pen" w={232}>
          Keep your streak
        </Word>
        <Ink d="M272 436C330 446 400 438 462 430" at={3500} ms={260} tone="pen2" bold />
      </g>
    </DrawnSketch>
  );
}

/**
 * 03's control, instead of the slider: the game itself, played (owner, 2026-12-24). The board is
 * the recording's game after its first guess: "DANSA" marked, "DUSHI" already written in the
 * field. The yellow button, "Purba" (try), solves it: the word's tiles turn over one after the
 * other to the game's light blue, the board becomes the game's "Bo tin'é!" and the phones turn
 * to the next screen. The same button then goes on to the leaderboard ("Mira klasifikashon") and
 * back to the start; under the board the stops' names choose a screen directly. The board is
 * solved whenever a later stop than the first is in front, so the two never disagree. The words
 * on the board are the game's own, from the recording.
 */
function GameplayControl({ stops, front, choose }: GameplayControlProps) {
  const solved = front > 0;
  const atEnd = front === stops.length - 1;
  return (
    <div className={styles.kPlay}>
      <div className={cx(styles.kGame, solved && styles.kGameSolved)} lang="pap">
        <div className={styles.kGameHead}>
          <span>
            <b>{solved ? 'Bo tin\u2019\u00e9!' : 'K\u00f2rdle'}</b>
            <small>djaweps, 17 di desèmber</small>
          </span>
          {solved && <img src={iconTrophy} alt="" width={160} height={157} decoding="async" />}
        </div>
        <p className={styles.kGameStatus} aria-live="polite">
          {solved ? (
            <span className={styles.kGameDone}>Resolvé den 2 intento</span>
          ) : (
            <>
              <span>{TRIES_LEFT} intento ta sobra</span>
              <span className={styles.playPills} aria-hidden="true">
                {Array.from({ length: TRIES }, (_, index) => (
                  <i key={index} className={cx(index >= TRIES_LEFT && styles.playSpent)} />
                ))}
              </span>
            </>
          )}
        </p>
        <div className={styles.kGameRow} aria-hidden="true">
          {FIRST_GUESS.map(([letter, mark, sign], index) => (
            <Tile key={index} className={styles[TILE_OF[mark]]}>
              {letter}
              <small>{sign}</small>
            </Tile>
          ))}
        </div>
        <div className={cx(styles.kGameRow, styles.kGameWord)} role="img" aria-label={`${SOLVED.join('')}, ${solved ? 'solved' : 'written in'}`}>
          {SOLVED.map((letter, index) => (
            <Tile key={letter} style={{ '--i': index } as CSSVariables}>
              {letter}
              <small>{'\u2713'}</small>
            </Tile>
          ))}
        </div>
        <button
          type="button"
          className={cx(styles.kGameButton, atEnd && styles.kGameButtonLight)}
          onClick={() => choose((front + 1) % stops.length)}
        >
          {!solved ? (
            <>
              Purba <i>{'\u2192'}</i>
            </>
          ) : atEnd ? (
            <span lang="en">
              <i>{'\u21ba'}</i> Play again
            </span>
          ) : (
            <>
              Mira klasifikashon <i>{'\u2192'}</i>
            </>
          )}
        </button>
      </div>
      <div className={styles.kSteps} role="group" aria-label="Gameplay screen">
        {stops.map((label, index) => (
          <button
            key={label}
            type="button"
            className={cx(styles.kStep, index === front && styles.kStepOn)}
            aria-pressed={index === front}
            onClick={() => choose(index)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * 04's bars: how a day's games might spread over the tries (1 to 7, as in the recording), as
 * shares of the longest bar. Only a shape: the page's real figures are under it.
 */
const SPREAD = [0.1, 0.34, 0.66, 1, 0.76, 0.48, 0.22] as const;

/**
 * 04's picture, instead of the receipt printer: a card like the game's own results, the tries
 * as a row of numbered tiles, a bar over each, which rise when the chapter is seen; the longest
 * in the game's yellow. "Resultado" is the game's own word for it (its menu); the cup is the
 * game's, and its goat looks over the card's top edge.
 */
function ResultsVisual() {
  return (
    <div className={styles.kStats}>
      <img className={styles.kStatsMascot} src={goat} alt="" width={355} height={462} loading="lazy" decoding="async" />
      <div className={styles.kStatsCard}>
        <div className={styles.kStatsHead}>
          <b>Resultado</b>
          <img src={iconTrophy} alt="" width={160} height={157} loading="lazy" decoding="async" />
        </div>
        <div className={styles.kStatsBars}>
          {SPREAD.map((share, index) => (
            <div
              key={index}
              className={cx(styles.kStat, share === 1 && styles.kStatTop)}
              style={{ '--i': index, '--share': share } as CSSVariables}
            >
              <span className={styles.kBar} />
              <Tile className={cx(share === 1 && styles.tileNear)}>{index + 1}</Tile>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Beside the call to action: the game's iguana, waving. */
function CtaVisual() {
  return <img className={styles.kWave} src={iguana} alt="" width={389} height={456} loading="lazy" decoding="async" />;
}

/** A cup, for 04's number. */
function TrophyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 36" aria-hidden="true" focusable="false">
      <path d="M14 2h20v3h6a1 1 0 0 1 1 1v3a8 8 0 0 1-8 8h-.6A10 10 0 0 1 26 22.7V28h5a2 2 0 0 1 2 2v4H15v-4a2 2 0 0 1 2-2h5v-5.3A10 10 0 0 1 15.6 17H15a8 8 0 0 1-8-8V6a1 1 0 0 1 1-1h6zm-4 6v1a5 5 0 0 0 4.1 4.9A10 10 0 0 1 14 12V8zm24 0v4a10 10 0 0 1-.1 1.9A5 5 0 0 0 38 9V8z" />
    </svg>
  );
}

/**
 * Kòrdle: the daily word game in Papiamentu, standing in Curaçao: the bridge, the green hill,
 * the game's own logo, icons and animals, letter tiles for everything else.
 */
export const kordleKit: CampaignKit = {
  lights: false,
  // No ring behind the phone (owner, 2026-12-24).
  ring: false,
  banner: 'full',
  logo: { src: logo, width: 919, height: 338 },
  // Client, game type, channel.
  factIcons: [iconUser, iconCalendar, iconShare],
  BannerProps,
  Scene,
  scene: 'framed',
  Print,
  mark: 'tiles',
  MarkPerch,
  Sketch,
  stops: [
    { label: 'Guess the word', still: 'Guess the word' },
    { label: 'Read the colours', still: 'Read the colours' },
    { label: 'Leaderboard', still: 'Leaderboard' },
  ],
  GameplayControl,
  ResultsIcon: TrophyIcon,
  ResultsVisual,
  CtaVisual,
};
