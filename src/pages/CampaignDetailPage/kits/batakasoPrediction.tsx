import { useEffect, useRef, useState } from 'react';
import fog from '../../../assets/batakaso/prediction-fog.webp';
import heroArt from '../../../assets/batakaso/prediction-hero.webp';
import orb from '../../../assets/batakaso/prediction-orb.webp';
import rimLight from '../../../assets/batakaso/prediction-rim.webp';
import smoke from '../../../assets/batakaso/prediction-smoke.webp';
import tunnel from '../../../assets/batakaso/prediction-tunnel.webp';
import type { CSSVariables } from '../../../lib/cssVars';
import { CampaignTile } from '../../../components/campaigns/CampaignTile/CampaignTile';
import { findCampaign } from '../../../content/campaigns';
import { cx } from '../../../lib/cx';
import type { GameplayControlProps } from '../GameplayDemo';
import { Arrow, DrawnSketch, Ink, LEFT_PAGE, RIGHT_PAGE, Word, boxes, circle, roundRect, star, trophy } from './DrawnSketch';
import styles from './kits.module.css';
import type { CampaignKit } from './types';

/*
 * Batakaso Prediction's own things, after the owner's mock-ups. Its first screen (2026-12-25): a
 * magician's hands round a crystal ball with the match in it, on a pitch drawn in light. 01
 * (2026-12-26): the players' tunnel, out on to the floodlit pitch, the campaign's screen from the
 * gallery on its wall. 03 (2026-12-26): the game to try, in three views (predict, confirmed with
 * the leaderboard, the group's standings). The flags are drawn here (SVG).
 * TODO(owner): the sketch (02) is a stand-in until there is artwork of your own.
 */

/**
 * Sparks round the ball: where each starts (in % of the picture), its size (in hundredths of the
 * picture's width), how far it drifts sideways, how long one rise takes and when it starts.
 */
const SPARKS: readonly { x: number; y: number; size: number; drift: number; time: number; delay: number }[] = [
  { x: 51.5, y: 33, size: 0.5, drift: -0.6, time: 5.2, delay: 0 },
  { x: 49.2, y: 55, size: 0.36, drift: 0.5, time: 4.4, delay: 1.7 },
  { x: 54.5, y: 70, size: 0.44, drift: -0.4, time: 5.8, delay: 3.1 },
  { x: 61, y: 79, size: 0.34, drift: 0.6, time: 4.8, delay: 0.9 },
  { x: 69, y: 81, size: 0.5, drift: -0.5, time: 5.4, delay: 2.4 },
  { x: 77.5, y: 74, size: 0.38, drift: 0.4, time: 4.6, delay: 3.8 },
  { x: 82.5, y: 57, size: 0.46, drift: 0.7, time: 5.6, delay: 1.2 },
  { x: 83.5, y: 40, size: 0.34, drift: -0.5, time: 4.2, delay: 2.9 },
  { x: 79, y: 26, size: 0.42, drift: 0.5, time: 5, delay: 0.5 },
  { x: 60.5, y: 19, size: 0.36, drift: -0.6, time: 4.7, delay: 3.4 },
  { x: 56, y: 47, size: 0.3, drift: -0.7, time: 5.1, delay: 4.3 },
  { x: 72, y: 17.5, size: 0.3, drift: 0.6, time: 4.5, delay: 2 },
];

/**
 * The first screen's picture, from the owner's mock-up, in layers, so that it can move: the
 * hands on the pitch (the ball taken out of the picture), the light on their edges and on the
 * pitch's lines (it swells and fades with the ball's glow), mist drifting past the hands, the
 * ball (it hovers between the hands; mist turns inside it and smoke rises through it, thickening
 * over the match and clearing again; a light runs round its rim, the score to predict glimmers)
 * and sparks rising round it. Reduced motion: the picture, still.
 */
function Backdrop() {
  return (
    <div className={styles.bStage} style={{ '--fog': `url("${fog}")`, '--smoke': `url("${smoke}")` } as CSSVariables}>
      <img className={styles.bArt} src={heroArt} alt="" width={1671} height={941} decoding="async" fetchPriority="high" />
      <img className={styles.bRim} src={rimLight} alt="" width={1671} height={941} decoding="async" />
      <span className={cx(styles.bMist, styles.bMistHigh)} />
      <span className={styles.bAura} />
      <span className={styles.bOrb}>
        <img className={styles.bOrbArt} src={orb} alt="" width={507} height={507} decoding="async" />
        <span className={styles.bFog} />
        <span className={styles.bSmoke} />
        <span className={styles.bAsk} />
        <span className={styles.bGlint} />
      </span>
      <span className={cx(styles.bMist, styles.bMistLow)} />
      {SPARKS.map((spark, index) => (
        <span
          key={index}
          className={styles.bSpark}
          style={
            {
              '--x': `${spark.x}%`,
              '--y': `${spark.y}%`,
              '--s': spark.size,
              '--dx': spark.drift,
              '--t': `${spark.time}s`,
              '--d': `${spark.delay}s`,
            } as CSSVariables
          }
        />
      ))}
    </div>
  );
}

type Team = 'ARG' | 'FRA' | 'MAR' | 'CAN';

/** Argentina's sun: a disc with sixteen rays. */
const SUN = Array.from({ length: 32 }, (_, index) => {
  const radius = index % 2 ? 3.3 : 5.5;
  const angle = (index * Math.PI) / 16;
  return `${(20 + radius * Math.sin(angle)).toFixed(2)},${(20 - radius * Math.cos(angle)).toFixed(2)}`;
}).join(' ');

/** A team's flag, round, as in the game (drawn simply: bands, and each flag's one emblem). */
function Flag({ team, className }: { team: Team; className?: string }) {
  return (
    <svg className={cx(styles.bFlag, className)} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      {team === 'ARG' && (
        <>
          <rect width="40" height="40" fill="#74acdf" />
          <rect y="13.33" width="40" height="13.34" fill="#fff" />
          <polygon points={SUN} fill="#f6b40e" />
          <circle cx="20" cy="20" r="2.9" fill="#f6b40e" stroke="#c98a0a" strokeWidth="0.5" />
        </>
      )}
      {team === 'FRA' && (
        <>
          <rect width="40" height="40" fill="#fff" />
          <rect width="13.33" height="40" fill="#0055a4" />
          <rect x="26.67" width="13.33" height="40" fill="#ef4135" />
        </>
      )}
      {team === 'MAR' && (
        <>
          <rect width="40" height="40" fill="#c1272d" />
          <path d="M20 13L24.41 26.57L12.87 18.18H27.13L15.59 26.57z" fill="none" stroke="#006233" strokeWidth="1.3" strokeLinejoin="round" />
        </>
      )}
      {team === 'CAN' && (
        <>
          <rect width="40" height="40" fill="#fff" />
          <rect width="10" height="40" fill="#d52b1e" />
          <rect x="30" width="10" height="40" fill="#d52b1e" />
          <path
            fill="#d52b1e"
            d="M20 10l1.6 3.2l2.6-.9l-.9 4.4l2.3-1.6l.7 1.6l2.7-.5l-1 3l1.3.8l-4.4 3.6l.6 2l-4.6-.7v3.8h-1.8v-3.8l-4.6.7l.6-2l-4.4-3.6l1.3-.8l-1-3l2.7.5l.7-1.6l2.3 1.6l-.9-4.4l2.6.9z"
          />
        </>
      )}
    </svg>
  );
}

/** This campaign, for its screen from the gallery. */
const OWN = findCampaign('batakaso-prediction');

/**
 * 01's scene, the chapter's whole picture (`scene: 'picture'`; the owner's mock-ups, 2026-12-26):
 * the players' tunnel, out on to the floodlit pitch, and on its right wall the campaign's screen
 * from the gallery (`CampaignTile`, as a picture). The tunnel is cut from the mock-up (its text
 * and its screen taken out). The screen is not drawn askew by eye: it stands in the picture's own
 * space (CSS 3D), a plane at a right angle to the picture, the eye at the tunnel's vanishing
 * point, so its edges run to that point as the wall's own lines do (`.bWall` in
 * kits.module.css has the measurements). It comes on when the chapter is seen; the floodlights
 * glow, slowly. Reduced motion: the picture, still.
 */
function Scene() {
  return (
    <div className={styles.bTunnel}>
      <div className={styles.bTunnelStage}>
        <img className={styles.bTunnelArt} src={tunnel} alt="" width={1354} height={780} loading="lazy" decoding="async" />
        <span className={styles.bTunnelLight} />
        {OWN && (
          <div className={styles.bWall}>
            <span className={styles.bWallWash} />
            <div className={styles.bWallScreen}>
              <CampaignTile campaign={OWN} variant="depth" decorative />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** 03's three views, in the order of the screens on the ring. */
const VIEW = { predict: 0, confirmed: 1, standings: 2 } as const;

/** The demo's leaderboard (the owner's mock-up): made-up players, and you. */
const RANKS = [
  { rank: 1, initials: 'JM', name: 'J. Martis', points: 84, you: false },
  { rank: 2, initials: 'SM', name: 'S. Martina', points: 78, you: false },
  { rank: 3, initials: 'YO', name: 'You', points: 76, you: true },
] as const;

/** The demo's group (the owner's mock-up); the first two go through. */
const GROUP: readonly { team: Team; name: string; played: number; points: number; through: boolean }[] = [
  { team: 'ARG', name: 'Argentina', played: 3, points: 7, through: true },
  { team: 'FRA', name: 'France', played: 3, points: 6, through: true },
  { team: 'MAR', name: 'Morocco', played: 3, points: 4, through: false },
  { team: 'CAN', name: 'Canada', played: 3, points: 0, through: false },
];

const MOST_GOALS = 9;

/** One team's goals: the number, and a button for one more and one fewer. */
function Goals({ team, value, set }: { team: string; value: number; set: (value: number) => void }) {
  return (
    <span className={styles.bGoals} role="group" aria-label={`Goals for ${team}`}>
      <output className={styles.bGoalsValue}>{value}</output>
      <span className={styles.bGoalsKeys}>
        <button type="button" aria-label={`One more for ${team}`} aria-disabled={value >= MOST_GOALS} onClick={() => set(Math.min(MOST_GOALS, value + 1))}>
          <svg viewBox="0 0 16 10" aria-hidden="true" focusable="false">
            <path d="M2 8l6-6l6 6" />
          </svg>
        </button>
        <button type="button" aria-label={`One fewer for ${team}`} aria-disabled={value <= 0} onClick={() => set(Math.max(0, value - 1))}>
          <svg viewBox="0 0 16 10" aria-hidden="true" focusable="false">
            <path d="M2 2l6 6l6-6" />
          </svg>
        </button>
      </span>
    </span>
  );
}

/**
 * 03's control, instead of the slider: the game to try, in three views (the owner's mock-ups,
 * 2026-12-26). Predict the score of Argentina against France and confirm it; the prediction is
 * confirmed (in this demo it always comes true: +10 points) and you stand in the leaderboard;
 * from there, the group's standings, and back. Each view brings its own screen to the front of
 * the ring (`choose`). The three lie in one place, the one in front showing, so the place is as
 * high as the highest; the others are inert. When a view changes by one of its buttons, its
 * title takes the focus, so the keyboard and a screen reader follow. The players and the group
 * are made up (the titles say "demo").
 */
function GameplayControl({ front, choose }: GameplayControlProps) {
  const [home, setHome] = useState(2);
  const [away, setAway] = useState(1);
  const titles = useRef<(HTMLHeadingElement | null)[]>([]);
  const moved = useRef(false);

  const go = (view: number) => {
    moved.current = true;
    choose(view);
  };

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    titles.current[front]?.focus({ preventScroll: true });
  }, [front]);

  return (
    <div className={styles.bPlay}>
      <div className={cx(styles.bView, styles.bPredict)} data-on={front === VIEW.predict} inert={front !== VIEW.predict}>
        <h3
          ref={(node) => {
            titles.current[VIEW.predict] = node;
          }}
          className={styles.bPlayTitle}
          tabIndex={-1}
        >
          Make your prediction
        </h3>
        <div className={styles.bMatch}>
          <span className={styles.bTeam}>
            <Flag team="ARG" />
            Argentina
          </span>
          <Goals team="Argentina" value={home} set={setHome} />
          <i aria-hidden="true">-</i>
          <Goals team="France" value={away} set={setAway} />
          <span className={styles.bTeam}>
            <Flag team="FRA" />
            France
          </span>
        </div>
        <button type="button" className={styles.bConfirm} onClick={() => go(VIEW.confirmed)}>
          Confirm prediction
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M4 12h15M13 6l6 6l-6 6" />
          </svg>
        </button>
      </div>

      <div className={styles.bView} data-on={front === VIEW.confirmed} inert={front !== VIEW.confirmed}>
        <h3
          ref={(node) => {
            titles.current[VIEW.confirmed] = node;
          }}
          className={styles.bDone}
          tabIndex={-1}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          Prediction confirmed
        </h3>
        <p className={styles.bResult}>
          <Flag team="ARG" />
          <span>Argentina</span>
          <b>
            {home} {'\u2013'} {away}
          </b>
          <span>France</span>
          <Flag team="FRA" />
          <em>+10 pts</em>
        </p>
        <div className={styles.bListHead}>
          <p>Demo leaderboard</p>
          <button type="button" className={styles.bLink} onClick={() => go(VIEW.predict)}>
            Try again
          </button>
        </div>
        <ol className={styles.bRanks} role="list">
          {RANKS.map((row) => (
            <li key={row.rank} className={cx(row.you && styles.bYou)}>
              <span>{row.rank}</span>
              <i aria-hidden="true">{row.initials}</i>
              <span>{row.name}</span>
              <span>{row.points} pts</span>
            </li>
          ))}
        </ol>
        <div className={styles.bLinks}>
          <button type="button" className={styles.bLink} onClick={() => go(VIEW.standings)}>
            Group standings
          </button>
        </div>
      </div>

      <div className={styles.bView} data-on={front === VIEW.standings} inert={front !== VIEW.standings}>
        <h3
          ref={(node) => {
            titles.current[VIEW.standings] = node;
          }}
          className={styles.bGroupTitle}
          tabIndex={-1}
        >
          Group standings
        </h3>
        <p className={styles.bGroupNote}>Demo group</p>
        <table className={styles.bGroup}>
          <thead>
            <tr>
              <th scope="col">Team</th>
              <th scope="col">Played</th>
              <th scope="col">Pts</th>
            </tr>
          </thead>
          <tbody>
            {GROUP.map((row) => (
              <tr key={row.team} className={cx(row.through && styles.bThrough)}>
                <th scope="row">
                  <Flag team={row.team} />
                  {row.name}
                </th>
                <td>{row.played}</td>
                <td>{row.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={styles.bLinks}>
          <button type="button" className={styles.bLink} onClick={() => go(VIEW.predict)}>
            Predict another match
          </button>
          <button type="button" className={styles.bLink} onClick={() => go(VIEW.confirmed)}>
            Back to rankings
          </button>
        </div>
      </div>
    </div>
  );
}

/** 02's sketch: a match and a score to predict; on a screen, the pool; points, a ranking, prizes. */
function Sketch({ className }: { className?: string }) {
  return (
    <DrawnSketch className={className}>
      <g transform={LEFT_PAGE}>
        <Word x={28} y={66} at={0} size={32} rotate={-2} tone="pen" w={172}>
          World Cup
        </Word>
        <Ink d="M30 82C90 90 160 80 214 84" at={150} ms={260} tone="pen2" bold />
        {/* A ball. */}
        <Ink d={circle(330, 52, 24)} at={200} ms={320} bold />
        <Ink d="M330 40l12 9l-5 14h-14l-5-14zM330 40v-12M342 49l11-4M337 63l7 10M323 63l-7 10M318 49l-11-4" at={480} ms={320} />
        {/* A match: two teams, a score to fill in. */}
        <Ink d={roundRect(28, 116, 312, 150, 14)} at={650} ms={480} bold />
        <Ink d={circle(84, 176, 26)} at={1050} ms={260} tone="pen" />
        <Ink d={circle(284, 176, 26)} at={1180} ms={260} tone="pen2" />
        <Ink d={`${boxes(138, 154, 40, 14, 2)}M180 176h10`} at={1300} ms={320} />
        <Word x={150} y={186} at={1500} size={30} tone="pen">
          ?
        </Word>
        <Word x={204} y={186} at={1550} size={30} tone="pen">
          ?
        </Word>
        <Word x={60} y={238} at={1500} size={16} w={52}>
          HOME
        </Word>
        <Word x={260} y={238} at={1550} size={16} w={50}>
          AWAY
        </Word>
        <Word x={44} y={308} at={1650} size={26} rotate={-2} w={222}>
          Predict the score
        </Word>
        <Word x={206} y={400} at={1800} size={24} rotate={-3} tone="pen" w={185}>
          before kick-off!
        </Word>
      </g>
      <Arrow d="M405 300C440 268 470 262 506 266" head="M506 266l-17-10M506 266l-13 15" at={1900} />
      <g transform={RIGHT_PAGE}>
        {/* The pool on a wide screen: its bar, three match cards. */}
        <Ink d={`${roundRect(24, 48, 300, 196, 14)}M24 78h300`} at={2050} ms={520} bold />
        <Ink d="M42 63h6m8 0h6m8 0h6" at={2500} ms={160} />
        <Ink d={boxes(44, 100, 74, 18, 3)} at={2550} ms={420} />
        <Ink d="M58 130h46M150 130h46M242 130h46M58 152h30M150 152h30M242 152h30" at={2900} ms={260} tone="pen" />
        <Ink d={star(398, 112, 50, 24)} at={2950} ms={420} tone="pen" bold />
        <Word x={368} y={124} at={3250} size={26} tone="pen2">
          +10
        </Word>
        <Word x={362} y={196} at={3300} size={22} w={67}>
          points
        </Word>
        <Word x={36} y={298} at={3350} size={26} w={107}>
          Ranking
        </Word>
        <Word x={40} y={338} at={3420} size={22}>
          1.
        </Word>
        <Word x={40} y={372} at={3470} size={22}>
          2.
        </Word>
        <Word x={40} y={406} at={3520} size={22}>
          3.
        </Word>
        <Ink d="M72 330h120M72 364h96M72 398h78" at={3450} ms={300} />
        <Ink d={trophy(330, 340)} at={3550} ms={420} tone="pen" bold />
        <Word x={288} y={428} at={3850} size={27} rotate={-3} tone="pen" w={88}>
          Prizes!
        </Word>
      </g>
    </DrawnSketch>
  );
}

/** A football, for 04's number. */
function BallIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 36" aria-hidden="true" focusable="false">
      <path
        fillRule="evenodd"
        d="M24 1a17 17 0 1 1 0 34a17 17 0 0 1 0-34zm0 9.5-7 5.1 2.7 8.2h8.6l2.7-8.2zM24 3.8l-4.6 3.3L24 10.5l4.6-3.4zM8.5 13.2l-1 5.6 4.2 3.9 2.6-7.1zm31 0-5.8 2.4 2.6 7.1 4.2-3.9zM13.8 28.7l5 2.9 2.4-5.3-5.2-1.6zm20.4 0-2.2-4-5.2 1.6 2.4 5.3z"
      />
    </svg>
  );
}

/**
 * Batakaso Prediction: our own World Cup prediction game. Its first screen is the owner's
 * picture, whole (`banner: 'full'` with a `Backdrop`): no board, bulbs, ring, game screen or fact
 * stickers; the copy is the mock-up's headline. 01 is the owner's picture too (`scene:
 * 'picture'`): no sign and no printed piece. 03 is the game to try (`GameplayControl`); its
 * three screens are the pool from the recording, and a leaderboard and a knockout stage drawn
 * after the mock-ups (the recording shows only the pool).
 */
export const batakasoPredictionKit: CampaignKit = {
  banner: 'full',
  lights: false,
  ring: false,
  facts: false,
  Backdrop,
  Scene,
  scene: 'picture',
  mark: 'score',
  Sketch,
  stops: [
    { label: 'The matches', still: 'Predict the score' },
    { label: 'The leaderboard', still: 'The leaderboard' },
    { label: 'The knockout stage', still: 'The knockout stage' },
  ],
  GameplayControl,
  ResultsIcon: BallIcon,
  paperBrand: ['Batakaso', 'Prediction'],
};
