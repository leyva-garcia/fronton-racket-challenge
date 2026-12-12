/* ==========================================================================
   FRONTON RACKET CHALLENGE
   Vanilla JavaScript + Canvas 2D. No libraries, no build step.
   The texts that the player reads are in translations.js: t('common.play').

   HOW THIS FILE IS ORGANISED
     1. CONFIG          every value you may want to tweak
     2. Helpers         small maths and canvas functions
     3. StorageManager  personal records and preferences (localStorage)
     4. AudioManager    sounds generated with the Web Audio API
     5. Camera          turns 3D world coordinates into screen pixels
     6. Physics         gravity, bounces and shot calculations
     7. Ball            ball state and drawing
     8. Paddle          paddle movement, swing and drawing
     9. Court           walls, floor, sky
    10. Effects         particles, floating numbers, screen shake
    11. InputManager    mouse, touch and keyboard
    12. ShareManager    sharing, clipboard, WhatsApp, PNG scorecard
    13. UIManager       menus and on-screen numbers (HTML)
    14. MatchManager    rules and score of "Partido individual"
    15. BotPlayer       the virtual rival
    16. Game            rules and main loop; connects everything above

   THE 3D WORLD (units are metres)
     x: horizontal. 0 is the court centre, negative is left.
     y: height. 0 is the floor.
     z: distance from the player. It grows towards the front wall.
   ========================================================================== */
'use strict';

/* ==========================================================================
   1. CONFIG
   ========================================================================== */
const CONFIG = {
  // ---- Brand and marketing links ----
  brand: {
    name: 'Fronton Racket',
    website: 'https://fronton-racket.vercel.app',
    whatsapp: 'https://wa.me/59899401543',
    courtsMap: 'https://www.google.com/maps/d/u/0/viewer?mid=1aMbGE5dS9cuW7yfaJRhR7vGQ77BaGfg&ll=-34.893402674433574%2C-56.1668677&z=13'
  },

  /* ---- Images ----
     Optimised copies made from the originals in the "images" folder. Paths are
     relative and case-sensitive. If one is missing, the game draws instead.
     The picture of each paddle is in its own block of "paddles".            */
  images: {
    logo: 'assets/optimized/fr-logo.webp',   // official logo, transparent
    wolf: 'assets/optimized/wolf.webp'       // howling wolf, transparent
  },

  // ---- Court dimensions (metres) ----
  court: {
    width: 9,
    depth: 11,          // z position of the front wall
    height: 6,
    redLine: 1.0,       // the ball must hit ABOVE this height
    nearEdge: -3        // how far behind the player the court is drawn
  },

  // ---- Physics ----
  physics: {
    gravity: 9.8,
    step: 1 / 120,          // fixed physics step, in seconds
    maxFrame: 0.1,          // longest frame accepted (avoids jumps after a lag)
    ballRadius: 0.14,
    ballSpeed: 13,          // speed towards the front wall, metres/second
    serveSpeed: 11.5,
    wallBounce: 0.82,       // share of speed kept after the front wall
    wallVariation: 0.08,    // random +/- change of the rebound, for variety
    // Balls that hit the wall high may come back "deep", ready to be volleyed.
    // Never below deepFrom metres; at deepAlways metres the chance is 100%.
    deepFrom: 2.2,
    deepAlways: 4.6,
    sideWallBounce: 0.96,   // left wall: keeps 96% of the sideways speed (4% loss)
    floorBounce: 0.76,
    floorFriction: 0.95
  },

  // ---- Aiming: how the contact point changes the shot ----
  aim: {
    height: 2.7,            // target height on the wall for a centred hit
    verticalRange: 1.9,     // extra height from hitting with the top/bottom
    horizontalRange: 2.9,   // extra side angle from hitting with the right side
    leftRange: 4.8,         // the same for the left side: wide enough to play off the wall
    keepSide: 0.55,         // 0 = always aim at the centre, 1 = straight ahead
    paddleSpeedX: 0.15,     // influence of the paddle's own movement
    paddleSpeedY: 0.06,
    maxPaddleInfluence: 1.1
  },

  // ---- Player ----
  player: {
    z: 1.0,                 // the paddle lives on this plane
    reachX: 3.6,
    minY: 0.35,
    maxY: 3.0,
    bladeSize: 0.37,        // one blade unit, in metres: the blade is 1.85 units wide
    hitTolerance: 0.1,      // the hitting area is the drawn blade plus this share (10%)
    zoneFront: 1.2,         // the hitting zone starts this far in front...
    zoneBack: 0.7,          // ...and ends this far behind the paddle
    swingWindow: 0.15,      // seconds in which a swing can hit the ball...
    swingBuffer: 0.15,      // ...plus this margin for slightly early swings
    swingCooldown: 0.36,
    swingAnimation: 0.32,
    swingForward: 0.5,      // metres the blade moves forward in the swing
    assistTolerance: 0.45   // replaces hitTolerance with beginner help
  },

  /* ---- Touch ----
     'relative': the paddle moves as much as the finger, which can rest anywhere
     and never covers it. 'absolute': the paddle stays above the finger,
     offsetY pixels higher.                                                  */
  touch: { mode: 'relative', sensitivity: 1.25, offsetY: 90 },

  /* ---- Performance ----
     On a slow device the picture loses some sharpness and particles. The
     physics never change. slowFrame: seconds per frame considered slow.     */
  performance: { adaptive: true, pixelRatios: [2, 1.5, 1], slowFrame: 0.024 },

  /* ---- Scoring ----
     One valid return = one point, in every mode and with every paddle. In
     "Partido individual", one rally won = one point. There are no bonuses.
     These streaks only show a message; they never give points.             */
  streakMessages: [5, 10, 20, 30, 40, 50, 75, 100],

  // ---- Difficulty ----
  difficulty: {
    returnsPerLevel: 5,
    rallyGain: 0.006        // small acceleration with every hit of a rally
  },

  /* ---- Game modes ----
     Their names and descriptions are in translations.js, under "modes".
     tempo       overall speed (1 = normal)
     tempoStep   speed added per level
     tempoMax    speed limit, so the game always stays playable
     spreadX     how far from the centre the ball may come back (metres)
     spreadStep  metres added to spreadX per level
     lives       null = unlimited;  duration: null = no clock
     restart     seconds between a mistake and the next serve
     hud         what is shown during the match                           */
  modes: {
    training: {
      lives: null, duration: null, alwaysAssist: true,
      tempo: 0.74, tempoStep: 0.015, tempoMax: 0.9, spreadX: 2.0, spreadStep: 0,
      restart: 1.1, hud: ['score', 'streak', 'bestStreak']
    },
    challenge: {
      lives: null, duration: 60, alwaysAssist: false,
      tempo: 1.0, tempoStep: 0.04, tempoMax: 1.5, spreadX: 2.4, spreadStep: 0.05,
      restart: 0.6, hud: ['score', 'time', 'best']
    },
    survival: {
      lives: 3, duration: null, alwaysAssist: false,
      tempo: 0.92, tempoStep: 0.055, tempoMax: 1.85, spreadX: 2.4, spreadStep: 0.08,
      restart: 1.1, hud: ['score', 'lives', 'best']
    }
  },

  /* ---- "Partido individual": a match against a virtual rival ----
     Values of each difficulty level (names in translations.js, "levels"):
       tempo, tempoMax   speed at the start of a rally, and its limit
       rallyGain         speed added by each return, so long rallies get harder
       spreadX           how far from the centre the ball may come back (metres)
       reaction          delay before the rival reacts (milliseconds, min-max)
       speed             top running speed (metres/second)
       acceleration      how fast it reaches that speed (metres/second²)
       positionError     typical error when placing the paddle (metres)
       mistakeChance     chance (0-1) of a clear mistake on each ball
       shotError         typical error of its shots (metres)
       leftWallChance    share of shots played off the left wall
       angledChance      share of shots sent away from the person
       volleyChance      how often it tries to hit before the bounce
       shotSpeed         shot speed multiplier (min-max)
       paddle            id of the model it uses                          */
  duel: {
    points: 11,
    lead: 2,
    serveTimeout: 6,        // seconds you have to serve before it is automatic
    countdownBeat: 0.5,     // length of each number between points (seconds)
    label: 'RIVAL',         // printed on the paddle of the rival, in every language
    bot: {
      home: { x: 1.9, z: 3.2 },   // where it waits (x changes side)
      minZ: 1.35, maxZ: 5.8,      // nearest and farthest place where it hits
      comfortZ: 3.0,
      forward: 0.35,              // distance from its body to its paddle
      hand: 0.4,
      armLeft: 0.7, armRight: 0.95, armSpeed: 4.5
    },
    levels: {
      easy: {
        tempo: 0.78, tempoMax: 1.05, rallyGain: 0.015, spreadX: 2.2,
        reaction: [450, 650], speed: 3.0, acceleration: 9,
        positionError: 0.27, mistakeChance: 0.18, shotError: 0.42,
        leftWallChance: 0.04, angledChance: 0.15, volleyChance: 0.15,
        shotSpeed: [0.85, 0.95], paddle: 'classic'
      },
      medium: {
        tempo: 0.95, tempoMax: 1.45, rallyGain: 0.025, spreadX: 2.7,
        reaction: [250, 400], speed: 4.2, acceleration: 14,
        positionError: 0.18, mistakeChance: 0.095, shotError: 0.3,
        leftWallChance: 0.18, angledChance: 0.42, volleyChance: 0.3,
        shotSpeed: [0.9, 1.05], paddle: 'control'
      },
      hard: {
        tempo: 1.12, tempoMax: 1.85, rallyGain: 0.035, spreadX: 3.2,
        reaction: [120, 250], speed: 5.4, acceleration: 20,
        positionError: 0.11, mistakeChance: 0.035, shotError: 0.2,
        leftWallChance: 0.3, angledChance: 0.5, volleyChance: 0.42,
        shotSpeed: [0.9, 1.2], paddle: 'fire'
      }
    }
  },

  /* ---- Paddle models ----
     name   = official name, the same in every language. The description is in
              translations.js: paddles.descriptions.<id>
     stats  = what the player sees (0-100). Fictional values.
     play   = what really changes in the game:
       power     ball speed multiplier
       blade     size of the blade: both the drawing and the hitting area
       error     random deviation of every shot, in metres
       follow    how quickly the paddle reaches your finger or mouse
     The paddle never changes the points: a return is worth 1 with all of them.
     art    = 'classic' | 'fire' | 'control' (drawing used without a photo)
     image  = null, or the path of a transparent picture of the paddle.
              See the README to adjust imageScale, imageX and imageY.
     prints = pictures of CONFIG.images printed on the blade. x, y = centre and
              width = size, in blade units: the blade is 1.85 wide and goes
              from y = -1.47 (top) to 2.05 (handle).
     label  = place and length of the word RIVAL, when the rival uses it    */
  paddles: [
    {
      id: 'classic', name: 'CLASSIC',
      stats: { power: 70, control: 70, agility: 75 },
      play: { power: 1.0, blade: 1.0, error: 0.3, follow: 24 },
      art: 'classic', image: 'assets/optimized/paddle-classic.webp', imageScale: 1, imageX: 0, imageY: 0,
      prints: [{ image: 'logo', x: 0, y: 0.5, width: 0.86 }],
      label: { y: 0.1, length: 1.95 }
    },
    {
      id: 'fire', name: 'FIRE',
      stats: { power: 95, control: 50, agility: 85 },
      play: { power: 1.14, blade: 0.97, error: 0.6, follow: 30 },
      art: 'fire', image: 'assets/optimized/paddle-fire.webp', imageScale: 1, imageX: 0, imageY: 0,
      prints: [{ image: 'logo', x: 0, y: 1, width: 0.56 }],
      label: { y: 0.34, length: 1.65 }
    },
    {
      id: 'control', name: 'CONTROL',
      stats: { power: 50, control: 95, agility: 60 },
      play: { power: 0.88, blade: 1.22, error: 0.12, follow: 18 },
      art: 'control', image: 'assets/optimized/paddle-control.webp', imageScale: 1, imageX: 0, imageY: 0,
      prints: [{ image: 'wolf', x: 0, y: -0.42, width: 0.74 }, { image: 'logo', x: 0, y: 0.96, width: 0.56 }],
      label: { y: 0.1, length: 1.95 }
    }
  ],

  // ---- Colours used on the canvas (the interface colours are in style.css) ----
  colors: {
    charcoal: '#121212',
    orange: '#FF6B00',
    white: '#FFFFFF',
    wall: '#1f6b46',
    sideWall: '#1a5a3c',
    redLine: '#e5281e',
    floor: '#8d8a84',
    ball: '#fff2b8',
    hittable: '#6fe39a'
  },

  // ---- Camera ----
  camera: { z: -3.2, y: 1.75, horizon: 0.44, zoom: 1.4, zoomPortrait: 1.44 },

  /* Saved data. The records have their own key with a version, because the
     points of the first scoring system cannot be compared with these ones.
     The old records are kept, untouched, inside storageKey.                */
  storageKey: 'fronton-racket-challenge',
  recordsKey: 'fronton_scoring_v2'
};

/* ==========================================================================
   2. HELPERS
   ========================================================================== */
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (a, b, t) => a + (b - a) * t;
const randomBetween = (min, max) => min + Math.random() * (max - min);
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const $ = (selector, root = document) => root.querySelector(selector);

const FONT_DISPLAY = '"Avenir Next Condensed","Bahnschrift","Roboto Condensed","sans-serif-condensed","Arial Narrow","Helvetica Neue",Arial,sans-serif';

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/** Random numbers that repeat on every visit, so textures always look alike. */
function seededRandom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** Adds grain to a canvas, so that flat colours look like concrete. */
function addGrain(canvas, strength, seed) {
  const ctx = canvas.getContext('2d');
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const random = seededRandom(seed);
  for (let i = 0; i < image.data.length; i += 4) {
    const noise = (random() - 0.5) * strength;
    image.data[i] += noise;
    image.data[i + 1] += noise;
    image.data[i + 2] += noise;
  }
  ctx.putImageData(image, 0, 0);
}

/** Distance from point P to the segment A-B (2D). */
function pointToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared ? clamp(((px - ax) * dx + (py - ay) * dy) / lengthSquared, 0, 1) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** Is the point inside the polygon? Counts how many edges a ray crosses. */
function pointInPolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Distance from the path A-B to a polygon. 0 = the path touches or enters it. */
function pathToPolygon(a, b, points) {
  if (pointInPolygon(a.x, a.y, points) || pointInPolygon(b.x, b.y, points)) return 0;
  const side = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
  let distance = Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const p = points[j], q = points[i];
    const crosses = side(p, q, a.x, a.y) * side(p, q, b.x, b.y) < 0 &&
      side([a.x, a.y], [b.x, b.y], p[0], p[1]) * side([a.x, a.y], [b.x, b.y], q[0], q[1]) < 0;
    if (crosses) return 0;
    distance = Math.min(distance,
      pointToSegment(a.x, a.y, p[0], p[1], q[0], q[1]), pointToSegment(b.x, b.y, p[0], p[1], q[0], q[1]),
      pointToSegment(p[0], p[1], a.x, a.y, b.x, b.y), pointToSegment(q[0], q[1], a.x, a.y, b.x, b.y));
  }
  return distance;
}

/**
 * Loads each picture once and keeps it. The game never waits for them: until
 * a picture arrives (or if it is missing) the drawings made by code are used.
 */
const Assets = {
  images: new Map(),
  isEnabled: true,

  load(onReady) {
    const paths = [...Object.values(CONFIG.images), ...CONFIG.paddles.map((model) => model.image)];
    for (const path of new Set(paths.filter(Boolean))) {
      const image = new Image();
      image.onload = () => {
        this.images.set(path, image);
        onReady(path);
      };
      image.onerror = () => console.warn(`Could not load ${path}; using the drawing instead.`);
      image.src = path;
    }
  },

  /** The picture, or undefined if it is not available (yet). */
  get(path) { return this.isEnabled ? this.images.get(path) : undefined; }
};

/** True when the device asks for less animation. Read live, it can change. */
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const prefersReducedMotion = () => reducedMotionQuery.matches;

/* ==========================================================================
   3. STORAGE MANAGER
   localStorage can be missing, full, blocked or contain damaged data. Each
   access is protected, and the game keeps working with values in memory.
   ========================================================================== */
class StorageManager {
  constructor() {
    this.data = this.sanitize(this.read(CONFIG.storageKey), this.read(CONFIG.recordsKey));
  }

  read(key) {
    try {
      return JSON.parse(window.localStorage.getItem(key)) || {};
    } catch (error) {
      return {};
    }
  }

  /** Rebuilds the data field by field; anything invalid gets its default. */
  sanitize(raw, rawRecords) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const current = (rawRecords && rawRecords.records) || {};
    const number = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
    const records = {};
    const oldRecords = {}; // from the first scoring system: kept, never used
    for (const mode of Object.keys(CONFIG.modes)) {
      records[mode] = number(current[mode]);
      oldRecords[mode] = number(source.records && source.records[mode]);
    }
    const duel = {};
    for (const level of Object.keys(CONFIG.duel.levels)) {
      const saved = (source.duel && source.duel[level]) || {};
      duel[level] = { played: number(saved.played), won: number(saved.won), lost: number(saved.lost) };
    }
    const paddleExists = CONFIG.paddles.some((paddle) => paddle.id === source.paddle);
    return {
      records,
      oldRecords,
      duel,
      longestRally: number(source.longestRally),
      gamesPlayed: number(source.gamesPlayed),
      paddle: paddleExists ? source.paddle : CONFIG.paddles[0].id,
      sound: typeof source.sound === 'boolean' ? source.sound : true,
      assist: typeof source.assist === 'boolean' ? source.assist : false
    };
  }

  save() {
    try {
      const { records, oldRecords, ...rest } = this.data;
      window.localStorage.setItem(CONFIG.storageKey, JSON.stringify({ ...rest, records: oldRecords }));
      window.localStorage.setItem(CONFIG.recordsKey, JSON.stringify({ records }));
    } catch (error) {
      // Private browsing or a full disk: records last until the tab is closed.
    }
  }

  set(key, value) {
    this.data[key] = value;
    this.save();
  }

  /** Stores a finished match. Returns true when the score is a new record. */
  saveMatch(modeId, score, longestRally) {
    const isRecord = score > this.data.records[modeId];
    if (isRecord) this.data.records[modeId] = score;
    this.data.longestRally = Math.max(this.data.longestRally, longestRally);
    this.data.gamesPlayed += 1;
    this.save();
    return isRecord;
  }

  /** Stores a finished match against the rival. */
  saveDuel(level, hasWon) {
    const stats = this.data.duel[level];
    stats.played += 1;
    stats[hasWon ? 'won' : 'lost'] += 1;
    this.data.gamesPlayed += 1;
    this.save();
  }
}

/* ==========================================================================
   4. AUDIO MANAGER
   Browsers only allow sound after the player interacts with the page, so the
   AudioContext is created in unlock(), called on the first click/touch/key.
   ========================================================================== */
class AudioManager {
  constructor(enabled) {
    this.enabled = enabled;
    this.context = null;
    this.isHeld = false;      // true while the game is paused
    this.isReleasing = false; // true while the sound is starting again
  }

  unlock() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      if (!this.context) {
        this.context = new AudioContextClass();
        this.master = this.context.createGain();
        this.master.gain.value = 0.55;
        this.master.connect(this.context.destination);
        this.noise = this.createNoise();
      }
      if (this.context.state !== 'running' && !this.isHeld) this.context.resume().catch(() => {});
    } catch (error) {
      this.context = null; // No audio available: the game simply stays silent.
    }
  }

  /** Pause: freezes every sound, including the ones still ringing. */
  hold() {
    this.isHeld = true;
    this.isReleasing = false;
    if (this.context) this.context.suspend().catch(() => {});
  }

  /** End of the pause. Sounds requested while it restarts are not lost. */
  release() {
    if (!this.isHeld) return;
    this.isHeld = false;
    if (!this.context) return;
    this.isReleasing = true;
    this.context.resume().catch(() => {}).then(() => { this.isReleasing = false; });
  }

  /** Half a second of white noise, reused by every impact sound. */
  createNoise() {
    const length = Math.floor(this.context.sampleRate * 0.5);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
    return buffer;
  }

  get ready() {
    return this.enabled && this.context && !this.isHeld &&
      (this.context.state === 'running' || this.isReleasing);
  }

  /** A note whose pitch slides from one frequency to another. */
  tone(from, to, duration, { type = 'sine', volume = 0.3, delay = 0 } = {}) {
    if (!this.ready) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  /** A short burst of filtered noise: the "knock" of an impact. */
  burst(frequency, duration, { type = 'bandpass', q = 1, volume = 0.4 } = {}) {
    if (!this.ready) return;
    const start = this.context.currentTime;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noise;
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(start);
    source.stop(start + duration);
  }

  melody(notes, spacing, options) {
    notes.forEach((note, index) => {
      this.tone(note, note, options.duration, { ...options, delay: index * spacing });
    });
  }

  swing() { this.burst(900, 0.12, { q: 0.6, volume: 0.07 }); }

  paddleHit(power) {
    this.burst(1500, 0.05, { q: 1.4, volume: 0.5 * power });
    this.tone(620, 300, 0.09, { type: 'triangle', volume: 0.55 * power });
    this.tone(190, 110, 0.1, { volume: 0.4 * power });
  }

  wallHit() {
    this.burst(480, 0.1, { type: 'lowpass', volume: 0.6 });
    this.tone(150, 70, 0.12, { volume: 0.4 });
  }

  /** Left wall: a drier, sharper knock than the front wall. strength: 0 to 1. */
  sideWallHit(strength) {
    const volume = 0.35 + strength * 0.65;
    this.burst(1150, 0.035, { q: 0.9, volume: 0.5 * volume });
    this.burst(380, 0.13, { type: 'lowpass', volume: 0.5 * volume });
    this.tone(205, 95, 0.1, { volume: 0.36 * volume });
  }

  floorBounce() {
    this.burst(300, 0.06, { type: 'lowpass', volume: 0.35 });
    this.tone(220, 120, 0.07, { volume: 0.25 });
  }

  point() { this.tone(880, 990, 0.1, { type: 'triangle', volume: 0.1 }); }
  cheer() { this.melody([784, 988, 1319], 0.07, { duration: 0.16, type: 'triangle', volume: 0.16 }); }
  lifeLost() { this.tone(330, 110, 0.4, { type: 'sawtooth', volume: 0.12 }); }
  count(last) { this.tone(last ? 880 : 440, last ? 880 : 440, last ? 0.3 : 0.12, { type: 'triangle', volume: 0.2 }); }
  gameOver() { this.melody([523, 440, 349, 262], 0.17, { duration: 0.28, type: 'triangle', volume: 0.22 }); }
  newRecord() { this.melody([523, 659, 784, 1047, 784, 1047], 0.11, { duration: 0.24, type: 'triangle', volume: 0.22 }); }
}

/* ==========================================================================
   5. CAMERA
   The perspective projection. Things twice as far away look half as big:
       scale = focalLength / distanceToCamera
   ========================================================================== */
class Camera {
  constructor() {
    this.x = 0;
    this.width = 1;
    this.height = 1;
  }

  resize(width, height) {
    const { zoom, zoomPortrait, horizon, z } = CONFIG.camera;
    this.width = width;
    this.height = height;
    this.centerX = width / 2;
    this.horizonY = height * (height > width ? horizon - 0.04 : horizon);
    this.focal = Math.min(height * zoom, width * zoomPortrait);
    this.paddleScale = this.focal / (CONFIG.player.z - z);

    // On narrow screens the whole court does not fit next to the player, so
    // the camera follows the paddle more closely.
    const visibleHalf = this.centerX / this.paddleScale;
    const reach = CONFIG.player.reachX;
    this.follow = clamp((reach + 0.5 - visibleHalf) / reach, 0.25, 0.8);
  }

  /** World (metres) -> screen (pixels). Returns the position and the scale. */
  project(x, y, z) {
    const distance = Math.max(0.15, z - CONFIG.camera.z);
    const scale = this.focal / distance;
    return {
      x: this.centerX + (x - this.x) * scale,
      y: this.horizonY - (y - CONFIG.camera.y) * scale,
      scale
    };
  }

  /** Screen -> world, on the plane where the paddle moves. */
  screenToPaddle(screenX, screenY) {
    return {
      x: (screenX - this.centerX) / (this.paddleScale * (1 - this.follow)),
      y: CONFIG.camera.y - (screenY - this.horizonY) / this.paddleScale
    };
  }
}

/* ==========================================================================
   6. PHYSICS
   Moves the ball and reports what it touched. It knows nothing about points
   or lives; the Game class applies the rules.
   ========================================================================== */
class Physics {
  /**
   * Advances the ball by one fixed step. Returns a list of events:
   *   'front' (above the line), 'low' (on or below it), 'left', 'floor', 'out'
   */
  static step(ball, dt) {
    const { court, physics } = CONFIG;
    const radius = physics.ballRadius;
    const events = [];
    const time = dt * ball.tempo; // a faster tempo plays the same shot quicker

    const startX = ball.x, startY = ball.y, startZ = ball.z;
    ball.x += ball.vx * time;
    ball.y += ball.vy * time - 0.5 * physics.gravity * time * time;
    ball.z += ball.vz * time;
    ball.vy -= physics.gravity * time;

    // We check whether the PATH crossed each wall, not only the final position,
    // so a fast ball can never go through. Each "time" says at which moment of
    // this step (0 = start, 1 = end) the ball touches the wall.
    const wallZ = court.depth - radius;
    const leftX = -court.width / 2 + radius; // the ball's edge touches, not its centre
    const hitsFront = ball.vz > 0 && startZ <= wallZ && ball.z >= wallZ;
    const frontTime = hitsFront ? (wallZ - startZ) / (ball.z - startZ) : 2;
    const hitsLeft = ball.vx < 0 && ball.x <= leftX;
    const leftTime = hitsLeft ? clamp((leftX - startX) / (ball.x - startX), 0, 1) : 2;

    // --- Left wall. Only the sideways speed changes: it is reversed and loses
    // a little energy. Forward and vertical speed stay exactly the same.
    // In the corner, the wall that was touched first is resolved first. ---
    let pathX = startX;   // where the sideways path begins...
    let pathTime = 0;     // ...and at which moment of the step
    if (hitsLeft && leftTime <= frontTime) {
      events.push({
        type: 'left',
        x: -court.width / 2,
        y: Math.max(radius, lerp(startY, ball.y, leftTime)),
        z: lerp(startZ, ball.z, leftTime),
        speed: -ball.vx
      });
      // The distance travelled "inside" the wall becomes distance away from it,
      // so the ball always ends the step on the playable side.
      ball.x = leftX + (leftX - Math.min(ball.x, leftX)) * physics.sideWallBounce;
      ball.vx *= -physics.sideWallBounce;
      pathX = leftX;
      pathTime = leftTime;
    }

    // --- Front wall ---
    if (hitsFront) {
      const t = frontTime;
      const hitX = pathTime < 1 ? lerp(pathX, ball.x, (t - pathTime) / (1 - pathTime)) : ball.x;
      const hitY = lerp(startY, ball.y, t);
      if (hitY > court.height || hitX > court.width / 2) {
        events.push({ type: 'out' });      // over the wall or past its right end
      } else {
        ball.x = hitX;
        ball.y = hitY;
        ball.z = wallZ;
        ball.vz *= -physics.wallBounce;
        ball.vx *= 0.6;
        ball.vy *= 0.8;
        events.push({ type: hitY > court.redLine ? 'front' : 'low', x: hitX, y: hitY, z: court.depth });
      }
    }

    // --- Floor ---
    if (ball.vy < 0 && ball.y <= radius) {
      ball.y = radius + (radius - ball.y) * physics.floorBounce;
      ball.vy *= -physics.floorBounce;
      ball.vx *= physics.floorFriction;
      ball.vz *= physics.floorFriction;
      events.push({ type: 'floor', x: ball.x, y: 0, z: ball.z });
    }

    // --- Open right side ---
    if (startX <= court.width / 2 + radius && ball.x > court.width / 2 + radius) {
      events.push({ type: 'out' });
    }
    return events;
  }

  /** Gives the ball the exact velocity needed to reach a point on the wall. */
  static launch(ball, targetX, targetY, speed) {
    const { court, physics } = CONFIG;
    const time = (court.depth - physics.ballRadius - ball.z) / speed;
    ball.vz = speed;
    ball.vx = (targetX - ball.x) / time;
    ball.vy = (targetY - ball.y + 0.5 * physics.gravity * time * time) / time;
  }

  /** Simulates a copy of the ball until it reaches the player. */
  static predict(ball) {
    const ghost = { x: ball.x, y: ball.y, z: ball.z, vx: ball.vx, vy: ball.vy, vz: ball.vz, tempo: 1 };
    const step = 1 / 120;
    let bounces = 0;
    let leftHits = 0;
    let time = 0;
    while (ghost.z > CONFIG.player.z && time < 4) {
      for (const event of Physics.step(ghost, step)) {
        if (event.type === 'floor') bounces++;
        if (event.type === 'left') leftHits++; // never counted as a floor bounce
      }
      time += step;
    }
    return { x: ghost.x, y: ghost.y, time, bounces, leftHits };
  }

  /** Probability (0 to 1) of a deep return, depending on the impact height. */
  static deepChance(height) {
    const { deepFrom, deepAlways } = CONFIG.physics;
    return clamp((height - deepFrom) / (deepAlways - deepFrom), 0, 1);
  }

  /** Gives the rebound the lift it needs to arrive without touching the floor. */
  static makeDeep(ball) {
    const { gravity } = CONFIG.physics;
    const time = (ball.z - CONFIG.player.z) / Math.abs(ball.vz);
    const arrivalHeight = randomBetween(1.0, 1.9);
    ball.vy = (arrivalHeight - ball.y + 0.5 * gravity * time * time) / time;
  }

  /**
   * Called just after the front wall. Adjusts the rebound so that it can
   * always be reached: no unfair balls that fly overhead or die too early.
   */
  static guideReturn(ball, spreadX) {
    const baseSpeed = ball.vz;
    let best = null;
    // Try the natural rebound first, then small corrections either way.
    for (const factor of [1, 1.06, 0.94, 1.12, 0.88, 1.2, 0.8, 1.3, 0.72, 1.42, 0.65, 1.55]) {
      ball.vz = baseSpeed * factor;
      const arrival = Physics.predict(ball);
      const tooHigh = Math.max(0, arrival.y - 2.4);
      const tooLow = Math.max(0, 0.55 - arrival.y);
      const penalty = tooHigh + tooLow + (arrival.bounces > 1 ? 10 : 0);
      if (!best || penalty < best.penalty) best = { factor, penalty };
      if (penalty === 0) break;
    }
    ball.vz = baseSpeed * best.factor;

    // Keep the arrival point between the left wall and the open side.
    for (let i = 0; i < 8; i++) {
      const arrival = Physics.predict(ball);
      const wanted = clamp(arrival.x, -spreadX, spreadX);
      if (Math.abs(wanted - arrival.x) < 0.05) break;
      // A rebound on the left wall works like a mirror: to arrive further to
      // the right, the ball has to leave with more speed to the LEFT.
      const mirror = arrival.leftHits % 2 === 1 ? -1 : 1;
      ball.vx += mirror * (wanted - arrival.x) / arrival.time;
    }
    return Physics.predict(ball);
  }
}

/* ==========================================================================
   7. BALL
   ========================================================================== */
class Ball {
  constructor() {
    this.trail = [];
    this.sprite = this.createSprite();
    this.reset();
  }

  reset() {
    Object.assign(this, {
      x: 0.8, y: 1.3, z: 2.2,
      vx: 0, vy: 0, vz: 0,
      tempo: 1,
      direction: 'out',       // 'out' = towards the wall, 'in' = coming back
      floorBounces: 0,
      leftWallHits: 0,        // left-wall rebounds since the last paddle strike
      fromPlayer: false,      // false for the automatic serve
      isVolley: false,
      arrival: null           // predicted arrival point, used by the helpers
    });
    this.trail.length = 0;
    this.remember();
  }

  /** Keeps the previous position to draw smoothly between physics steps. */
  remember() {
    this.prevX = this.x;
    this.prevY = this.y;
    this.prevZ = this.z;
  }

  /** The ball picture is painted once and then reused in every frame. */
  createSprite() {
    const size = 128;
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(48, 42, 4, 64, 64, 62);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.35, CONFIG.colors.ball);
    gradient.addColorStop(0.8, '#e9c45c');
    gradient.addColorStop(1, '#8f6a1d');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(64, 64, 61, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 24, 0, 0.75)';
    ctx.lineWidth = 5;
    ctx.stroke();
    return canvas;
  }

  addTrailPoint() {
    this.trail.push({ x: this.x, y: this.y, z: this.z });
    if (this.trail.length > 14) this.trail.shift();
  }

  /** Position between the last two physics steps (alpha goes from 0 to 1). */
  positionAt(alpha) {
    return {
      x: lerp(this.prevX, this.x, alpha),
      y: lerp(this.prevY, this.y, alpha),
      z: lerp(this.prevZ, this.z, alpha)
    };
  }

  drawShadow(ctx, camera, position) {
    const { court, physics } = CONFIG;
    if (position.z > court.depth || Math.abs(position.x) > court.width / 2 + 2) return;
    const ground = camera.project(position.x, 0, position.z);
    const spread = 1 + position.y * 0.22; // higher ball: wider, lighter shadow
    const radius = physics.ballRadius * 1.25 * ground.scale * spread;
    ctx.fillStyle = `rgba(0, 0, 0, ${clamp(0.6 - position.y * 0.1, 0.16, 0.6)})`;
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, radius, radius * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // A second shadow on the front wall helps to judge the distance.
    const gap = court.depth - position.z;
    if (gap < 2.5 && position.y < court.height) {
      const wall = camera.project(position.x + gap * 0.15, position.y - gap * 0.3, court.depth);
      const size = physics.ballRadius * wall.scale * (1 + gap * 0.4);
      ctx.fillStyle = `rgba(0, 0, 0, ${0.4 * (1 - gap / 2.5)})`;
      ctx.beginPath();
      ctx.arc(wall.x, wall.y, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawTrail(ctx, camera) {
    if (prefersReducedMotion()) return;
    ctx.fillStyle = CONFIG.colors.ball;
    this.trail.forEach((point, index) => {
      const strength = index / this.trail.length;
      const screen = camera.project(point.x, point.y, point.z);
      ctx.globalAlpha = strength * 0.22;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, this.radiusOnScreen(screen) * (0.35 + strength * 0.55), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  radiusOnScreen(screen) {
    return Math.max(4.5, CONFIG.physics.ballRadius * screen.scale);
  }

  draw(ctx, camera, position) {
    const screen = camera.project(position.x, position.y, position.z);
    const radius = this.radiusOnScreen(screen);
    ctx.drawImage(this.sprite, screen.x - radius, screen.y - radius, radius * 2, radius * 2);
  }
}

/* ==========================================================================
   8. PADDLE
   PaddleArt paints each model once on a hidden canvas (a "sprite").
   Paddle moves it, swings it and places it on the screen.
   ========================================================================== */
const PaddleArt = {
  UNIT: 220,                 // sprite pixels for one blade unit
  WIDTH: 2.3, HEIGHT: 5,     // sprite size, in those units
  CENTER_X: 1.15, CENTER_Y: 1.6, // where the blade centre is
  cache: new Map(),

  /**
   * The picture of a model. Smaller copies are kept too, and the one closest
   * to the size on the screen is used: it looks cleaner and costs less.
   * pixelsPerUnit: size it will have on the screen. isRival: without the FR logo.
   */
  get(model, isRival = false, pixelsPerUnit = Infinity) {
    const key = `${model.id}|${isRival}`;
    if (!this.cache.has(key)) {
      const sizes = [this.create(model, isRival)];
      for (let i = 0; i < 2; i++) sizes.push(this.half(sizes[i]));
      this.cache.set(key, sizes);
    }
    const sizes = this.cache.get(key);
    if (pixelsPerUnit <= this.UNIT / 4) return sizes[2];
    return pixelsPerUnit <= this.UNIT / 2 ? sizes[1] : sizes[0];
  },

  half(source) {
    const canvas = createCanvas(source.width / 2, source.height / 2);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  },

  create(model, isRival) {
    const canvas = createCanvas(this.WIDTH * this.UNIT, this.HEIGHT * this.UNIT);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const toUnits = () => {
      ctx.setTransform(this.UNIT, 0, 0, this.UNIT, this.CENTER_X * this.UNIT, this.CENTER_Y * this.UNIT);
    };
    // Thickness of the wood: the same outline, darker and slightly displaced
    toUnits();
    ctx.translate(0.035, 0.03);
    this.bladePath(ctx);
    ctx.fillStyle = '#3a2412';
    ctx.fill();

    const photo = model.image && Assets.get(model.image);
    if (photo) {
      // Fit the photo inside the sprite, then apply the manual adjustments.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const fit = Math.min(canvas.width / photo.width, canvas.height / photo.height) * model.imageScale;
      const width = photo.width * fit;
      const height = photo.height * fit;
      ctx.drawImage(photo,
        (canvas.width - width) / 2 + model.imageX,
        (canvas.height - height) / 2 + model.imageY, width, height);
    }
    toUnits();
    if (!photo) this.paint(ctx, model.art);

    if (isRival) {
      // Thin orange accent, inside the edge of the blade
      ctx.save();
      this.bladePath(ctx);
      ctx.clip();
      this.bladePath(ctx);
      ctx.strokeStyle = CONFIG.colors.orange;
      ctx.lineWidth = 0.085;
      ctx.stroke();
      ctx.restore();
    } else {
      this.paintPrints(ctx, model.prints || []);
    }
    return canvas;
  },

  /** Ink on the wood: the grain is still visible through it. */
  paintPrints(ctx, prints) {
    for (const print of prints) {
      const image = Assets.get(CONFIG.images[print.image]);
      ctx.save();
      ctx.globalAlpha = 0.9;
      if (image) {
        const height = (print.width * image.height) / image.width;
        ctx.drawImage(image, print.x - print.width / 2, print.y - height / 2, print.width, height);
      } else if (print.image === 'logo') {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#1a120b';
        ctx.font = `900 ${print.width * 0.72}px ${FONT_DISPLAY}`;
        ctx.fillText('FR', print.x, print.y);
      }
      ctx.restore();
    }
  },

  /**
   * Outline of the blade, traced from the photos of the real paddles. All the
   * models share it, so none has a better shape for hitting. Its area is the
   * same as in the first version of the game (4.25 square units).
   */
  bladePath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-0.203, 2.052);
    ctx.bezierCurveTo(-0.368, 1.276, -0.923, -0.439, -0.923, -0.627);
    ctx.bezierCurveTo(-0.923, -1.274, -0.314, -1.466, 0, -1.466);
    ctx.bezierCurveTo(0.314, -1.466, 0.923, -1.274, 0.923, -0.627);
    ctx.bezierCurveTo(0.923, -0.439, 0.368, 1.276, 0.203, 2.052);
    ctx.closePath();
  },

  /**
   * The same outline as a list of points, for the collisions. It is obtained
   * by "drawing" bladePath on an object that records the curves, so the
   * hitting area always matches the picture, even if you change the shape.
   */
  outline() {
    if (this.outlinePoints) return this.outlinePoints;
    const points = [];
    let last = [0, 0];
    this.bladePath({
      beginPath() {},
      closePath() {},
      moveTo(x, y) { last = [x, y]; points.push(last); },
      bezierCurveTo(x1, y1, x2, y2, x, y) {
        const from = last;
        for (let i = 1; i <= 16; i++) {
          const t = i / 16, u = 1 - t;
          const mix = (a, b, c, d) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
          points.push([mix(from[0], x1, x2, x), mix(from[1], y1, y2, y)]);
        }
        last = [x, y];
      }
    });
    this.outlinePoints = points;
    return points;
  },

  /** Drawing made by code, used while there is no photo. */
  paint(ctx, art) {
    const isFire = art === 'fire';
    const random = seededRandom(isFire ? 7 : art === 'control' ? 21 : 3);
    const wood = {
      fire: ['#d98445', '#bf6527', '#a4501b'],
      control: ['#eccf9a', '#dcb878', '#c39a5a'],
      classic: ['#dc9f75', '#c98659', '#b37146']
    }[art] || ['#dc9f75', '#c98659', '#b37146'];
    this.paintHandle(ctx, art, wood[1]);

    ctx.save();
    this.bladePath(ctx);
    ctx.clip();
    const base = ctx.createLinearGradient(-0.9, -1.4, 0.7, 2);
    wood.forEach((color, index) => base.addColorStop(index / 2, color));
    ctx.fillStyle = base;
    ctx.fillRect(-1, -1.5, 2, 3.6);
    // Wood grain: long, slightly slanted lines
    for (let i = 0; i < 60; i++) {
      const x = -1.25 + (i / 59) * 2.5 + (random() - 0.5) * 0.05;
      const bend = (random() - 0.5) * 0.1;
      ctx.strokeStyle = `rgba(84, 40, 12, ${0.06 + random() * 0.2})`;
      ctx.lineWidth = 0.006 + random() * 0.016;
      ctx.beginPath();
      ctx.moveTo(x + 0.2, -1.5);
      ctx.bezierCurveTo(x + 0.1 + bend, -0.4, x - bend, 0.9, x - 0.2, 2.1);
      ctx.stroke();
    }
    if (isFire) this.paintFlames(ctx);

    // Black band that protects the edge
    this.bladePath(ctx);
    ctx.strokeStyle = art === 'control' ? '#241a12' : '#17191c';
    ctx.lineWidth = isFire ? 0.06 : art === 'control' ? 0.11 : 0.16;
    ctx.stroke();
    // Soft light from the upper left
    const shine = ctx.createRadialGradient(-0.4, -0.9, 0.05, -0.2, -0.5, 2.4);
    shine.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
    shine.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
    shine.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
    ctx.fillStyle = shine;
    ctx.fillRect(-1, -1.5, 2, 3.6);
    ctx.restore();
  },

  /** As in the real paddle: black paint on top, with tongues of bare wood. */
  paintFlames(ctx) {
    ctx.fillStyle = '#262d31';
    ctx.beginPath();
    ctx.moveTo(-1, 0.45);
    ctx.lineTo(-1, -1.6);
    ctx.lineTo(1, -1.6);
    ctx.lineTo(1, 0.1);
    ctx.lineTo(0.76, 0.1);
    // Pairs of points: tip of a wooden tongue, then the dip of black paint
    const tongues = [[0.66, -0.98, 0.62, -0.5], [0.44, -1.22, 0.4, -0.78], [0.16, -1.3, 0.24, -0.46],
      [-0.1, -1.18, -0.12, -0.46], [-0.36, -1.02, -0.42, -0.44], [-0.6, -0.9, -0.52, -0.3],
      [-0.7, -0.42, -0.46, -0.06], [-0.66, -0.12, -0.5, 0.2]];
    let from = [0.76, 0.1];
    for (const [tipX, tipY, dipX, dipY] of tongues) {
      ctx.quadraticCurveTo(from[0] + 0.04, lerp(from[1], tipY, 0.6), tipX, tipY);
      ctx.quadraticCurveTo(tipX + 0.12, lerp(tipY, dipY, 0.45), dipX, dipY);
      from = [dipX, dipY];
    }
    ctx.closePath();
    ctx.fill();
  },

  /** Black tape, suede grip and the wooden end. */
  paintHandle(ctx, art, wood) {
    const half = 0.193, top = 1.98, grip = 2.3, butt = 3.12, bottom = 3.3;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-half, top);
    ctx.lineTo(half, top);
    ctx.lineTo(half, 3);
    ctx.lineTo(0.212, bottom);
    ctx.lineTo(-0.212, bottom);
    ctx.lineTo(-half, 3);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = wood;
    ctx.fillRect(-1, top, 2, 2);
    ctx.fillStyle = art === 'control' ? '#54514e' : '#7c90a0';
    ctx.fillRect(-1, grip, 2, butt - grip);
    ctx.fillStyle = '#1d1f21';
    ctx.fillRect(-1, top, 2, grip - top);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 0.018;
    for (let y = grip + 0.1; y <= butt; y += 0.135) {
      ctx.beginPath();
      ctx.moveTo(-half, y - 0.03);
      ctx.lineTo(half, y + 0.02);
      ctx.stroke();
    }
    const round = ctx.createLinearGradient(-half, 0, half, 0);
    round.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
    round.addColorStop(0.35, 'rgba(255, 255, 255, 0.1)');
    round.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
    ctx.fillStyle = round;
    ctx.fillRect(-1, top, 2, 2);
    ctx.restore();
  }
};

class Paddle {
  constructor(model) {
    this.planeZ = this.prevPlaneZ = CONFIG.player.z; // depth where it moves
    this.tilt = -0.42;                               // resting angle
    this.label = '';                                 // word printed on the blade (rival)
    this.labelSide = 1;
    this.labelFade = 1;
    this.setModel(model);
    this.reset();
  }

  setModel(model) {
    this.model = model;
  }

  reset() {
    this.x = this.prevX = this.targetX = 0.4;
    this.y = this.prevY = this.targetY = 1.35;
    this.vx = 0;
    this.vy = 0;
    this.lean = 0;
    this.swingTime = 0;   // time left in which the swing can hit the ball
    this.cooldown = 0;
    this.queuedSwing = 0; // time left to remember a click made too soon
    this.animation = 1;   // swing drawing progress: 0 = start, 1 = finished
    this.prevPose = this.pose();
  }

  get isSwinging() { return this.swingTime > 0; }

  setTarget(x, y) {
    const { reachX, minY, maxY } = CONFIG.player;
    this.targetX = clamp(x, -reachX, reachX);
    this.targetY = clamp(y, minY, maxY);
  }

  /**
   * Where the blade is right now. Drawing and collisions both use this, so
   * what the player sees is exactly what can hit the ball.
   */
  pose() {
    const { swingForward, bladeSize } = CONFIG.player;
    const swing = Math.sin(this.animation * Math.PI); // 0 -> 1 -> 0
    return {
      x: this.x,
      y: this.y,
      z: this.planeZ + swing * swingForward,
      angle: this.tilt + this.lean + swing * 0.75,
      squeeze: 1 - swing * 0.2, // narrower = turning in 3D
      size: bladeSize * this.model.play.blade
    };
  }

  /**
   * Places a ball position on the blade, as the player sees it: it follows
   * the line of sight from the camera to the ball until the plane of the
   * blade. The unit is half a blade width and (0, 0) is the blade centre.
   * With follow = null there is no line of sight and the real position is
   * used: that is the case of the rival, who does not look through the camera.
   */
  static toBlade(position, pose, follow) {
    const { camera, physics } = CONFIG;
    const cameraX = pose.x * (follow || 0);
    const closeness = follow === null ? 1 : (pose.z - camera.z) / Math.max(0.2, position.z - camera.z);
    const dx = (cameraX + (position.x - cameraX) * closeness - pose.x) / pose.size;
    const dy = -(camera.y + (position.y - camera.y) * closeness - pose.y) / pose.size;
    const cos = Math.cos(pose.angle), sin = Math.sin(pose.angle);
    return {
      x: (dx * cos + dy * sin) / pose.squeeze, // undo the rotation of the blade
      y: dy * cos - dx * sin,
      dx, dy,                                  // without undoing it, for aiming
      radius: (physics.ballRadius * closeness) / pose.size
    };
  }

  /** The blade outline, enlarged by the tolerance. */
  hitShape(assisted) {
    const scale = 1 + (assisted ? CONFIG.player.assistTolerance : CONFIG.player.hitTolerance);
    return PaddleArt.outline().map(([x, y]) => [x * scale, y * scale]);
  }

  /**
   * Swept collision. Checks the whole path of the ball during the last step,
   * seen from the moving blade: the old ball position is compared with the
   * old blade, and the new one with the new blade. Nothing can slip between.
   * Returns { inZone, inReach, offsetX, offsetY }.
   */
  sweep(ball, follow, assisted) {
    const { zoneFront, zoneBack } = CONFIG.player;
    const front = this.planeZ + zoneFront, back = this.planeZ - zoneBack;
    const result = { inZone: false, inReach: false, offsetX: 0, offsetY: 0 };
    if (ball.z > front || Math.max(ball.prevZ, ball.z) < back) return result;
    result.inZone = true;

    // Use only the part of the path that is inside the depth window.
    const travelled = ball.prevZ - ball.z;
    const from = travelled > 0 ? clamp((ball.prevZ - front) / travelled, 0, 1) : 0;
    const to = travelled > 0 ? clamp((ball.prevZ - back) / travelled, 0, 1) : 1;
    const first = Paddle.toBlade({ x: ball.prevX, y: ball.prevY, z: ball.prevZ }, this.prevPose, follow);
    const last = Paddle.toBlade(ball, this.pose(), follow);
    const at = (t) => ({
      x: lerp(first.x, last.x, t), y: lerp(first.y, last.y, t),
      dx: lerp(first.dx, last.dx, t), dy: lerp(first.dy, last.dy, t)
    });
    const a = at(from), b = at(to);
    const radius = Math.max(first.radius, last.radius);
    result.inReach = pathToPolygon(a, b, this.hitShape(assisted)) <= radius;

    // Contact point from -1 to 1 (0 = centre), used to aim the shot
    const offsetX = b.dx / (1.1 + radius);
    const offsetY = -b.dy / (1.43 + radius);
    const length = Math.max(1, Math.hypot(offsetX, offsetY));
    result.offsetX = offsetX / length;
    result.offsetY = offsetY / length;
    return result;
  }

  /**
   * Starts a swing. While the previous one is recovering the click is not
   * lost: it is remembered for a moment (swingBuffer) and used afterwards.
   */
  swing() {
    const { swingWindow, swingBuffer } = CONFIG.player;
    if (this.cooldown > 0) {
      this.queuedSwing = swingBuffer;
      return false;
    }
    this.queuedSwing = 0;
    this.swingTime = swingWindow + swingBuffer;
    this.cooldown = CONFIG.player.swingCooldown;
    this.animation = 0;
    return true;
  }

  /** The ball was hit: close the swing so that it counts only once. */
  contact() {
    this.swingTime = 0;
    this.queuedSwing = 0;
    this.cooldown = 0.12;
    this.animation = Math.max(this.animation, 0.35);
  }

  /**
   * Returns true when a remembered click has just started a swing.
   * During a countdown the paddle can move, but its swing stays frozen.
   */
  update(dt, isSwingFrozen = false) {
    this.prevPose = this.pose();
    this.prevX = this.x;
    this.prevY = this.y;
    this.prevPlaneZ = this.planeZ;
    // Exponential smoothing: covers a fixed share of the distance per second.
    const amount = 1 - Math.exp(-this.model.play.follow * dt);
    this.x += (this.targetX - this.x) * amount;
    this.y += (this.targetY - this.y) * amount;
    // Smoothed velocity, used for aiming and for leaning the drawing
    const smooth = 1 - Math.exp(-16 * dt);
    this.vx += ((this.x - this.prevX) / dt - this.vx) * smooth;
    this.vy += ((this.y - this.prevY) / dt - this.vy) * smooth;
    this.lean += (clamp(this.vx * 0.035, -0.3, 0.3) - this.lean) * smooth;

    // The word runs along the blade, which leans to one side. When it leans to
    // the other, the word turns around too, so it is never upside down.
    this.labelFade = Math.min(1, this.labelFade + dt * 7);
    if (this.tilt * this.labelSide < -0.43) {
      this.labelSide = -this.labelSide;
      this.labelFade = 0.35;
    }

    if (isSwingFrozen) return false;
    this.swingTime = Math.max(0, this.swingTime - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.animation = Math.min(1, this.animation + dt / CONFIG.player.swingAnimation);

    const wasQueued = this.queuedSwing > 0;
    this.queuedSwing = Math.max(0, this.queuedSwing - dt);
    return wasQueued && this.cooldown === 0 && this.swing();
  }

  draw(ctx, camera, alpha, opacity) {
    const x = lerp(this.prevX, this.x, alpha);
    const y = lerp(this.prevY, this.y, alpha);
    const pose = this.pose();
    const planeZ = lerp(this.prevPlaneZ, this.planeZ, alpha);
    const screen = camera.project(x, y, pose.z - this.planeZ + planeZ);
    const size = pose.size * screen.scale;
    // Soft shadow on the floor
    const ground = camera.project(x, 0, planeZ + (this.planeZ === CONFIG.player.z ? 0.7 : 0));
    ctx.fillStyle = `rgba(0, 0, 0, ${clamp(0.42 - y * 0.08, 0.14, 0.42)})`;
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, size * (1 + y * 0.12), size * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    const sprite = PaddleArt.get(this.model, Boolean(this.label), size * camera.pixelRatio);
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.translate(screen.x, screen.y);
    ctx.rotate(pose.angle);
    ctx.scale(size * pose.squeeze, size); // from here on, in blade units
    ctx.drawImage(sprite, -PaddleArt.CENTER_X, -PaddleArt.CENTER_Y, PaddleArt.WIDTH, PaddleArt.HEIGHT);
    if (this.label) this.drawLabel(ctx, opacity);
    ctx.restore();
  }

  /**
   * Prints the word on the blade. It is called with the canvas already moved,
   * rotated and scaled for the paddle, so the word follows all its movements.
   */
  drawLabel(ctx, opacity) {
    const { y, length } = this.model.label || { y: 0.1, length: 1.9 };
    ctx.save();
    ctx.translate(0, y);
    ctx.rotate((-this.labelSide * Math.PI) / 2); // along the blade
    // The text is written at 100 px and then reduced, because browsers round
    // the widths of very small letters.
    ctx.font = `900 100px ${FONT_DISPLAY}`;
    const fit = Math.min(length / ctx.measureText(this.label).width, 0.0082);
    ctx.scale(fit, fit);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(255, 238, 210, 0.5)'; // faint edge, like a burnt engraving
    ctx.fillStyle = 'rgba(18, 11, 6, 0.94)';
    ctx.globalAlpha = opacity * this.labelFade;
    ctx.strokeText(this.label, 0, 4);
    ctx.fillText(this.label, 0, 4);
    ctx.restore();
  }
}

/* ==========================================================================
   9. COURT
   The textures are painted once. In every frame they are placed in
   perspective by drawing many thin strips, each one at its own scale.
   ========================================================================== */
class Court {
  constructor() {
    const { depth, nearEdge } = CONFIG.court;
    this.length = depth - nearEdge;
    this.paintBrand();
    this.plainTexture = this.createFrontWall(false); // used behind the menus
    this.sideTexture = this.createSideWall();
    this.floorTexture = this.createFloor();
    this.sky = null;
    this.vignette = null;
  }

  /** The front wall of the matches. Its text depends on the language. */
  paintBrand() {
    this.frontTexture = this.createFrontWall(true);
    const logo = Assets.get(CONFIG.images.logo);
    if (logo) this.printLogo(logo);
  }

  /**
   * The official logo has just loaded: print it on the finished wall, in its
   * own black, between the text and the red line. A dark mark also makes the
   * light ball easier to see.
   */
  printLogo(logo) {
    const { width: w, height: h } = this.frontTexture;
    const ctx = this.frontTexture.getContext('2d');
    const logoWidth = w * 0.195;
    const logoHeight = (logoWidth * logo.height) / logo.width;
    ctx.globalAlpha = 0.66;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(logo, (w - logoWidth) / 2, h * 0.535, logoWidth, logoHeight);
    ctx.globalAlpha = 1;
  }

  createFrontWall(withBrand) {
    const { width, height, redLine } = CONFIG.court;
    const unit = 128; // pixels per metre
    const canvas = createCanvas(width * unit, height * unit);
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const random = seededRandom(11);

    ctx.fillStyle = CONFIG.colors.wall;
    ctx.fillRect(0, 0, w, h);

    // Uneven paint: large, very soft stains
    for (let i = 0; i < 60; i++) {
      const x = random() * w, y = random() * h, r = 40 + random() * 160;
      const stain = ctx.createRadialGradient(x, y, 0, x, y, r);
      const tone = random() > 0.5 ? '255, 255, 255' : '0, 0, 0';
      stain.addColorStop(0, `rgba(${tone}, 0.05)`);
      stain.addColorStop(1, `rgba(${tone}, 0)`);
      ctx.fillStyle = stain;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Joints between the concrete panels
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = 2;
    for (let x = 1.5; x < width; x += 1.5) this.line(ctx, x * unit, 0, x * unit, h);
    for (let y = 2; y < height; y += 2) this.line(ctx, 0, y * unit, w, y * unit);

    // Brand painted on the wall
    if (withBrand) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.font = `900 154px ${FONT_DISPLAY}`;
      ctx.fillText('FRONTON RACKET', w / 2, h * 0.375, w * 0.86);
      ctx.fillStyle = CONFIG.colors.orange;
      ctx.fillRect(w * 0.07, h * 0.415, w * 0.86, 9);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.font = `600 46px ${FONT_DISPLAY}`;
      ctx.fillText(t('promo.wall'), w / 2, h * 0.49, w * 0.8);
    }

    // Marks left by the ball
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(16, 28, 20, ${0.05 + random() * 0.12})`;
      ctx.beginPath();
      ctx.ellipse(w * (0.12 + random() * 0.76), h * (0.25 + random() * 0.52), 7 + random() * 6, 6 + random() * 5, random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Light from above, darker towards the floor
    const light = ctx.createLinearGradient(0, 0, 0, h);
    light.addColorStop(0, 'rgba(255, 226, 180, 0.2)');
    light.addColorStop(0.45, 'rgba(255, 226, 180, 0.04)');
    light.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
    // Corner shadow next to the left wall
    const corner = ctx.createLinearGradient(0, 0, w * 0.2, 0);
    corner.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
    corner.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = corner;
    ctx.fillRect(0, 0, w * 0.2, h);

    // White limits: top and right edges
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillRect(0, 0, w, 12);
    ctx.fillRect(w - 12, 0, 12, h);

    // Below the red line everything is a fault, so that area looks darker
    const lineY = h - redLine * unit;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(0, lineY, w, h - lineY);
    ctx.fillStyle = CONFIG.colors.redLine;
    ctx.fillRect(0, lineY, w, 17);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.fillRect(0, lineY, w, 3);

    addGrain(canvas, 18, 5);
    return canvas;
  }

  /** Left wall: the horizontal axis of this texture is the court depth. */
  createSideWall() {
    const { height, nearEdge, depth } = CONFIG.court;
    const unit = 72;
    const canvas = createCanvas(this.length * unit, height * unit);
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const random = seededRandom(31);

    ctx.fillStyle = CONFIG.colors.sideWall;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(${random() > 0.5 ? '255, 255, 255' : '0, 0, 0'}, 0.025)`;
      ctx.fillRect(random() * w, random() * h, 60 + random() * 200, 30 + random() * 120);
    }
    // Numbered white lines every two metres
    ctx.textAlign = 'center';
    ctx.font = `800 40px ${FONT_DISPLAY}`;
    for (let z = 3, number = 4; z < depth; z += 2, number--) {
      const x = (z - nearEdge) * unit;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(x - 3, h * 0.36, 6, h * 0.64);
      // Seen from the side the wall looks compressed, so numbers are widened
      ctx.save();
      ctx.translate(x, h * 0.32);
      ctx.scale(2.6, 1);
      ctx.fillText(String(number), 0, 0);
      ctx.restore();
    }
    const light = ctx.createLinearGradient(0, 0, 0, h);
    light.addColorStop(0, 'rgba(255, 226, 180, 0.16)');
    light.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
    const corner = ctx.createLinearGradient(w * 0.82, 0, w, 0);
    corner.addColorStop(0, 'rgba(0, 0, 0, 0)');
    corner.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
    ctx.fillStyle = corner;
    ctx.fillRect(0, 0, w, h);
    addGrain(canvas, 16, 9);
    return canvas;
  }

  createFloor() {
    const { width, depth, nearEdge } = CONFIG.court;
    const unit = 72;
    const canvas = createCanvas(width * unit, this.length * unit);
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const random = seededRandom(77);
    const rowOf = (z) => (depth - z) * unit; // row 0 is next to the front wall

    ctx.fillStyle = CONFIG.colors.floor;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = random() * w, y = random() * h, r = 20 + random() * 110;
      const stain = ctx.createRadialGradient(x, y, 0, x, y, r);
      const tone = random() > 0.45 ? '40, 34, 28' : '255, 250, 240';
      stain.addColorStop(0, `rgba(${tone}, 0.09)`);
      stain.addColorStop(1, `rgba(${tone}, 0)`);
      ctx.fillStyle = stain;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Fine cracks
    ctx.strokeStyle = 'rgba(30, 24, 20, 0.3)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      let x = random() * w, y = random() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 9; k++) {
        x += (random() - 0.5) * 46;
        y += (random() - 0.3) * 34;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Joints between slabs (the ones going away are drawn in drawFloor)
    ctx.strokeStyle = 'rgba(30, 26, 22, 0.4)';
    ctx.lineWidth = 2.5;
    for (let z = nearEdge + 1; z < depth; z += 2) this.line(ctx, 0, rowOf(z), w, rowOf(z));

    // White markings: two cross lines
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(0, rowOf(7) - 5, w, 10);
    ctx.fillRect(0, rowOf(3) - 5, w, 10);

    // Shadows at the base of the walls, warm light coming from the right
    const back = ctx.createLinearGradient(0, 0, 0, h * 0.2);
    back.addColorStop(0, 'rgba(0, 0, 0, 0.46)');
    back.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, w, h);
    const side = ctx.createLinearGradient(0, 0, w, 0);
    side.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
    side.addColorStop(0.3, 'rgba(0, 0, 0, 0.1)');
    side.addColorStop(1, 'rgba(255, 190, 120, 0.16)');
    ctx.fillStyle = side;
    ctx.fillRect(0, 0, w, h);
    addGrain(canvas, 34, 13);
    return canvas;
  }

  line(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  /** Repaints whatever depends on the screen size. */
  resize(camera) {
    const { width, height, horizonY } = camera;
    const margin = 90; // extra width, because the sky moves with the camera
    const sky = createCanvas(width + margin * 2, horizonY + 2);
    const ctx = sky.getContext('2d');
    const w = sky.width, h = sky.height;
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#1b2029');
    gradient.addColorStop(0.5, '#4a3f48');
    gradient.addColorStop(0.82, '#b8623a');
    gradient.addColorStop(1, '#f0a25a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

    // City and trees against the sunset
    const random = seededRandom(5);
    const unit = h / 100;
    ctx.fillStyle = '#4a2f2b';
    for (let x = 0; x < w; x += unit * (6 + random() * 9)) {
      const buildingHeight = unit * (6 + random() * 20);
      ctx.fillRect(x, h - buildingHeight, unit * (5 + random() * 8), buildingHeight);
    }
    ctx.fillStyle = '#1c211b';
    for (let x = -10; x < w; x += unit * 5) {
      ctx.beginPath();
      ctx.arc(x, h, unit * (5 + random() * 7), 0, Math.PI * 2);
      ctx.fill();
    }
    this.sky = { canvas: sky, margin };

    const context = createCanvas(1, 1).getContext('2d');
    const vignette = context.createRadialGradient(
      width / 2, height * 0.45, Math.min(width, height) * 0.4,
      width / 2, height * 0.5, Math.max(width, height) * 0.75);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
    this.vignette = vignette;
  }

  drawBackground(ctx, camera) {
    const shift = clamp(-camera.x * camera.focal * 0.012, -this.sky.margin, this.sky.margin);
    ctx.drawImage(this.sky.canvas, shift - this.sky.margin, 0);
    ctx.fillStyle = '#2a2a22'; // ground outside the court
    ctx.fillRect(0, camera.horizonY, camera.width, camera.height - camera.horizonY);
  }

  draw(ctx, camera, withBrand) {
    this.drawFloodlights(ctx, camera);
    this.drawFence(ctx, camera);
    this.drawFloor(ctx, camera);
    this.drawSideWall(ctx, camera);
    this.drawFrontWall(ctx, camera, withBrand ? this.frontTexture : this.plainTexture);
  }

  drawFloodlights(ctx, camera) {
    const { width, depth } = CONFIG.court;
    for (const z of [depth + 1, depth - 5]) {
      const x = width / 2 + 2.2;
      const foot = camera.project(x, 0, z);
      const top = camera.project(x, 6.6, z);
      ctx.strokeStyle = '#26231f';
      ctx.lineWidth = Math.max(2, 0.12 * top.scale);
      this.line(ctx, foot.x, foot.y, top.x, top.y);
      const radius = 1.8 * top.scale;
      const glow = ctx.createRadialGradient(top.x, top.y, 0, top.x, top.y, radius);
      glow.addColorStop(0, 'rgba(255, 240, 205, 0.95)');
      glow.addColorStop(0.12, 'rgba(255, 226, 170, 0.5)');
      glow.addColorStop(1, 'rgba(255, 210, 150, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(top.x - radius, top.y - radius, radius * 2, radius * 2);
    }
  }

  /** Wire fence above the front wall. */
  drawFence(ctx, camera) {
    const { width, height, depth } = CONFIG.court;
    const left = camera.project(-width / 2, height + 1.3, depth);
    const right = camera.project(width / 2, height, depth);
    ctx.strokeStyle = 'rgba(20, 18, 16, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = left.y; y <= right.y; y += 0.22 * left.scale) {
      ctx.moveTo(left.x, y);
      ctx.lineTo(right.x, y);
    }
    for (let x = 0; x <= width; x += 0.25) {
      ctx.moveTo(left.x + x * left.scale, left.y);
      ctx.lineTo(left.x + x * left.scale, right.y);
    }
    ctx.stroke();
  }

  /** Fills a four-cornered shape given in world coordinates. */
  quad(ctx, camera, points) {
    ctx.beginPath();
    points.forEach(([x, y, z], index) => {
      const p = camera.project(x, y, z);
      if (index) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
    });
    ctx.closePath();
  }

  /** Every screen row of the floor lies at one depth: one strip per row. */
  drawFloor(ctx, camera) {
    const { width, depth, nearEdge } = CONFIG.court;
    const texture = this.floorTexture;
    const unit = texture.height / this.length;
    const half = width / 2;
    const cameraHeight = CONFIG.camera.y;
    const firstRow = camera.project(0, 0, depth).y;
    const rowHeight = Math.max(1.5, camera.height / 300);
    const depthAt = (row) => CONFIG.camera.z + (cameraHeight * camera.focal) / (row - camera.horizonY);

    ctx.save();
    // Clipping to the exact outline hides the small steps between strips.
    this.quad(ctx, camera, [[-half, 0, depth], [half, 0, depth], [half, 0, nearEdge], [-half, 0, nearEdge]]);
    ctx.clip();
    for (let row = firstRow; row < camera.height; row += rowHeight) {
      const zTop = depthAt(row);
      if (zTop <= nearEdge) break;
      const zBottom = Math.max(nearEdge, depthAt(row + rowHeight));
      const scale = (row + rowHeight - camera.horizonY) / cameraHeight;
      const x = camera.centerX + (-half - camera.x) * scale;
      const sourceY = clamp((depth - zTop) * unit, 0, texture.height - 1);
      const sourceHeight = clamp((zTop - zBottom) * unit, 1, texture.height - sourceY);
      ctx.drawImage(texture, 0, sourceY, texture.width, sourceHeight, x, row, width * scale, rowHeight + 1);
    }
    // Lines that go away from the player: these give most of the depth
    ctx.fillStyle = 'rgba(30, 26, 22, 0.42)';
    for (let x = -half + 1.5; x < half - 0.1; x += 1.5) {
      this.quad(ctx, camera, [[x - 0.02, 0, depth], [x + 0.02, 0, depth], [x + 0.02, 0, nearEdge], [x - 0.02, 0, nearEdge]]);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    this.quad(ctx, camera, [[half - 0.14, 0, depth], [half, 0, depth], [half, 0, nearEdge], [half - 0.14, 0, nearEdge]]);
    ctx.fill();
    ctx.restore();
  }

  /** The same idea for the left wall, with one strip per screen column. */
  drawSideWall(ctx, camera) {
    const { width, height, depth, nearEdge, redLine } = CONFIG.court;
    const texture = this.sideTexture;
    const unit = texture.width / this.length;
    const wallX = -width / 2;
    const side = camera.x - wallX; // distance from the camera to the wall
    if (side <= 0.1) return;
    const lastColumn = camera.project(wallX, 0, depth).x;
    const columnWidth = Math.max(1.5, camera.width / 480);
    const distanceAt = (column) => (side * camera.focal) / Math.max(1, camera.centerX - column);

    ctx.save();
    this.quad(ctx, camera, [[wallX, height, depth], [wallX, 0, depth], [wallX, 0, nearEdge], [wallX, height, nearEdge]]);
    ctx.clip();
    for (let column = lastColumn; column > 0; column -= columnWidth) {
      const zRight = CONFIG.camera.z + distanceAt(column);
      if (zRight <= nearEdge) break;
      const distance = distanceAt(column - columnWidth);
      const zLeft = Math.max(nearEdge, CONFIG.camera.z + distance);
      const scale = camera.focal / distance;
      const top = camera.horizonY - (height - CONFIG.camera.y) * scale;
      const sourceX = clamp((zLeft - nearEdge) * unit, 0, texture.width - 1);
      const sourceWidth = clamp((zRight - zLeft) * unit, 1, texture.width - sourceX);
      ctx.drawImage(texture, sourceX, 0, sourceWidth, texture.height,
        column - columnWidth, top, columnWidth + 1, height * scale);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    this.quad(ctx, camera, [[wallX, height, depth], [wallX, height - 0.1, depth], [wallX, height - 0.1, nearEdge], [wallX, height, nearEdge]]);
    ctx.fill();
    ctx.fillStyle = 'rgba(229, 40, 30, 0.6)';
    this.quad(ctx, camera, [[wallX, redLine, depth], [wallX, redLine - 0.07, depth], [wallX, redLine - 0.07, nearEdge], [wallX, redLine, nearEdge]]);
    ctx.fill();
    ctx.restore();
  }

  drawFrontWall(ctx, camera, texture) {
    const { width, height, depth } = CONFIG.court;
    const corner = camera.project(-width / 2, height, depth);
    // Thickness of the right end of the wall
    ctx.fillStyle = '#0f3a26';
    ctx.fillRect(corner.x + width * corner.scale, corner.y, 0.16 * corner.scale, height * corner.scale);
    ctx.drawImage(texture, corner.x, corner.y, width * corner.scale, height * corner.scale);
  }

  drawVignette(ctx, camera) {
    ctx.fillStyle = this.vignette;
    ctx.fillRect(0, 0, camera.width, camera.height);
  }
}

/* ==========================================================================
   10. EFFECTS: particles, floating numbers and screen shake
   ========================================================================== */
class Effects {
  constructor() {
    this.isLight = false; // fewer particles, on slow devices
    this.clear();
  }

  clear() {
    this.particles = [];
    this.wallRings = [];
    this.numbers = [];
    this.shakeAmount = 0;
  }

  impact(x, y, z, color, count) {
    const total = prefersReducedMotion() || this.isLight ? Math.ceil(count / 3) : count;
    for (let i = 0; i < total; i++) {
      this.particles.push({
        x, y, z,
        vx: randomBetween(-2.2, 2.2),
        vy: randomBetween(-0.6, 3),
        vz: randomBetween(-1.6, 0.6),
        size: randomBetween(0.02, 0.055),
        life: randomBetween(0.25, 0.55),
        color
      });
    }
    // Upper limit: old particles are dropped, memory never keeps growing.
    if (this.particles.length > 140) this.particles.splice(0, this.particles.length - 140);
  }

  /** Dust and a faint ring on the surface of the left wall. strength: 0 to 1. */
  sideWallImpact(x, y, z, strength) {
    const first = this.particles.length;
    this.impact(x + 0.03, y, z, '#cfe0d4', Math.round(5 + strength * 7));
    // The dust flies away from the wall, towards the court.
    for (const p of this.particles.slice(first)) p.vx = Math.abs(p.vx) * 0.8 + 0.2;
    this.wallRings.push({ x: x + 0.01, y, z, strength, age: 0 });
    if (this.wallRings.length > 6) this.wallRings.shift();
  }

  number(text, x, y, z, color, size = 1) {
    this.numbers.push({ text, x, y, z, color, size, age: 0 });
    if (this.numbers.length > 12) this.numbers.shift();
  }

  shake(amount) {
    if (!prefersReducedMotion()) this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  update(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.vy -= 8 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.01, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const ring of this.wallRings) ring.age += dt;
    this.wallRings = this.wallRings.filter((ring) => ring.age < 0.35);
    for (const n of this.numbers) n.age += dt;
    this.numbers = this.numbers.filter((n) => n.age < 1);
    this.shakeAmount *= Math.exp(-11 * dt);
    if (this.shakeAmount < 0.1) this.shakeAmount = 0;
  }

  /** The ring lies on the wall, so its points are projected one by one. */
  drawWallRings(ctx, camera) {
    for (const ring of this.wallRings) {
      const progress = ring.age / 0.35;
      const radius = prefersReducedMotion() ? 0.2 : 0.12 + progress * 0.32;
      ctx.globalAlpha = (1 - progress) * (0.3 + ring.strength * 0.35);
      ctx.strokeStyle = CONFIG.colors.white;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const angle = (i / 20) * Math.PI * 2;
        const point = camera.project(ring.x, Math.max(0, ring.y + Math.sin(angle) * radius), ring.z + Math.cos(angle) * radius);
        if (i === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawParticles(ctx, camera) {
    for (const p of this.particles) {
      const screen = camera.project(p.x, p.y, p.z);
      const size = Math.max(1.5, p.size * screen.scale);
      ctx.globalAlpha = clamp(p.life * 3.5, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(screen.x - size / 2, screen.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  drawNumbers(ctx, camera) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const n of this.numbers) {
      const screen = camera.project(n.x, n.y, n.z);
      const rise = prefersReducedMotion() ? 0 : n.age * 46;
      const size = clamp(camera.height * 0.042, 18, 34) * n.size;
      const x = clamp(screen.x, 70, camera.width - 70);
      ctx.globalAlpha = clamp((1 - n.age) * 2.5, 0, 1);
      ctx.font = `800 ${size}px ${FONT_DISPLAY}`;
      ctx.lineWidth = size * 0.2;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.strokeText(n.text, x, screen.y - rise);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, x, screen.y - rise);
    }
    ctx.globalAlpha = 1;
  }
}

/* ==========================================================================
   11. INPUT MANAGER
   Mouse and touch share the Pointer Events API. Each finger has its own
   pointerId, so one finger can move while another one swings.
   ========================================================================== */
class InputManager {
  constructor(game, canvas, swingButton) {
    this.game = game;
    this.canvas = canvas;
    this.swingButton = swingButton;
    this.keys = new Set();
    this.drag = null; // finger that is moving the paddle

    this.setTouchMode(window.matchMedia('(pointer: coarse)').matches);
    canvas.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    window.addEventListener('pointermove', (event) => this.onPointerMove(event));
    window.addEventListener('pointerup', (event) => this.onPointerUp(event));
    window.addEventListener('pointercancel', (event) => this.onPointerUp(event));

    swingButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      swingButton.classList.add('is-pressed');
      game.requestSwing();
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
      swingButton.addEventListener(type, () => swingButton.classList.remove('is-pressed'));
    }

    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.clear());

    // Long presses and drags must not open menus or scroll during a match.
    for (const element of [canvas, swingButton]) {
      element.addEventListener('contextmenu', (event) => event.preventDefault());
      element.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
      element.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });
    }
  }

  clear() {
    this.keys.clear();
    this.drag = null;
    this.swingButton.classList.remove('is-pressed');
  }

  setTouchMode(isTouch) {
    this.isTouch = isTouch;
    this.swingButton.hidden = !(isTouch && this.game.state === 'playing');
  }

  onPointerDown(event) {
    if (this.game.state !== 'playing') return;
    event.preventDefault();
    const isTouch = event.pointerType === 'touch';
    if (isTouch !== this.isTouch) this.setTouchMode(isTouch);

    if (!isTouch) {
      if (event.button === 0) {
        this.moveToPointer(event);
        this.game.requestSwing();
      }
      return;
    }
    // A "primary" touch means that no other finger was on the screen, so any
    // drag still open belongs to a finger that left without telling us.
    if (this.drag && !event.isPrimary) {
      this.game.requestSwing(); // a second finger anywhere also swings
      return;
    }
    this.drag = {
      id: event.pointerId,
      lastX: event.clientX, lastY: event.clientY,
      startTime: performance.now(), distance: 0
    };
  }

  onPointerMove(event) {
    if (this.game.state !== 'playing') return;
    if (event.pointerType !== 'touch') {
      this.moveToPointer(event);
      return;
    }
    const drag = this.drag;
    if (!drag || drag.id !== event.pointerId) return;
    const { camera, paddle } = this.game;
    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.distance += Math.hypot(dx, dy);
    const { mode, sensitivity, offsetY } = CONFIG.touch;
    if (mode === 'absolute') {
      this.moveToPointer(event, offsetY);
      return;
    }
    // Relative: the paddle moves as much as the finger does, so the finger
    // never has to cover the paddle or the ball.
    paddle.setTarget(
      paddle.targetX + (dx * sensitivity) / (camera.paddleScale * (1 - camera.follow)),
      paddle.targetY - (dy * sensitivity) / camera.paddleScale
    );
  }

  onPointerUp(event) {
    const drag = this.drag;
    if (!drag || drag.id !== event.pointerId) return;
    this.drag = null;
    const wasTap = drag.distance < 12 && performance.now() - drag.startTime < 200;
    if (wasTap && event.type === 'pointerup') this.game.requestSwing();
  }

  moveToPointer(event, offsetY = 0) {
    const rect = this.canvas.getBoundingClientRect();
    const point = this.game.camera.screenToPaddle(event.clientX - rect.left, event.clientY - rect.top - offsetY);
    this.game.paddle.setTarget(point.x, point.y);
  }

  onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { game } = this;
    game.audio.unlock();

    if (event.code === 'F3') { // collision debug view
      event.preventDefault();
      if (!event.repeat) game.toggleDebug();
    }
    if (event.code === 'KeyM' && !event.repeat) game.toggleSound();
    // event.repeat is true while a key is held down: those events are ignored.
    if ((event.code === 'KeyP' || event.code === 'Escape') && !event.repeat) {
      this.togglePause(event.code === 'Escape');
    }
    if (game.state === 'paused' && event.repeat) {
      event.preventDefault(); // a held Space or Enter must not press a button
      return;
    }

    if (game.state === 'playing') {
      if (event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat) game.requestSwing();
      } else if (event.code.startsWith('Arrow')) {
        event.preventDefault();
        this.keys.add(event.code);
      }
      return;
    }
    if (game.ui.isArming) {
      event.preventDefault(); // the match has just ended: ignore leftover keys
      return;
    }
    if (event.code === 'Enter' && !event.repeat) {
      // A focused button already reacts to Enter. Otherwise use the main one.
      const focused = document.activeElement;
      if (!focused || focused === document.body) {
        event.preventDefault();
        game.ui.clickPrimary();
      }
    }
  }

  /** Only during a match: in the menus these keys do nothing. */
  togglePause(isEscape) {
    const { game } = this;
    if (game.state === 'playing') {
      game.pause();
    } else if (game.state === 'paused') {
      // In fullscreen the browser uses Escape to leave it. That same key
      // press must not also resume the match.
      const isLeavingFullscreen = isEscape &&
        (game.isFullscreen() || performance.now() - game.fullscreenExitTime < 500);
      if (!isLeavingFullscreen) game.resume();
    }
  }

  /** Moves the paddle while the arrow keys are held down. */
  applyKeys(dt) {
    if (this.keys.size === 0) return;
    const { paddle } = this.game;
    const x = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
    const y = (this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('ArrowDown') ? 1 : 0);
    const speed = 4.6 + paddle.model.play.follow * 0.12;
    paddle.setTarget(paddle.targetX + x * speed * dt, paddle.targetY + y * speed * 0.75 * dt);
  }
}

/* ==========================================================================
   12. SHARE MANAGER
   ========================================================================== */
class ShareManager {
  static text(result) {
    const { modeId, duel, mode } = result;
    if (duel) return t(duel.hasWon ? 'share.duelWon' : 'share.duelLost', { player: duel.player, bot: duel.bot });
    // Practice is about consistency, so it talks about the best streak
    const count = modeId === 'training' ? result.longestRally : result.score;
    return t(`share.${modeId}`, { count, seconds: mode.duration });
  }

  static whatsappLink(message) {
    return `${CONFIG.brand.whatsapp}?text=${encodeURIComponent(message)}`;
  }

  /** Returns 'shared', 'copied', 'cancelled' or 'manual'. */
  static async share(result) {
    const text = ShareManager.text(result);
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Fronton Racket Challenge', text, url });
        return 'shared';
      } catch (error) {
        if (error && error.name === 'AbortError') return 'cancelled';
        // Any other problem: continue with the clipboard.
      }
    }
    return (await ShareManager.copy(`${text}\n${url}`)) ? 'copied' : 'manual';
  }

  static async copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      // Older browsers, or pages without https
      const area = document.createElement('textarea');
      area.value = text;
      area.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(area);
      area.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch (ignored) { copied = false; }
      area.remove();
      return copied;
    }
  }

  static shareOnWhatsApp(result) {
    const message = `${ShareManager.text(result)}\n${window.location.href}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  }

  /** Paints a 1080 x 1350 image, the portrait size used on Instagram. */
  static createScorecard(result) {
    const canvas = createCanvas(1080, 1350);
    const ctx = canvas.getContext('2d');
    const { colors } = CONFIG;

    ctx.fillStyle = colors.wall;
    ctx.fillRect(0, 0, 1080, 1350);
    const light = ctx.createLinearGradient(0, 0, 0, 1060);
    light.addColorStop(0, 'rgba(255, 226, 180, 0.16)');
    light.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 1080, 1350);
    addGrain(canvas, 16, 41);

    // Floor area with the red line as a divider
    ctx.fillStyle = colors.charcoal;
    ctx.fillRect(0, 1040, 1080, 310);
    ctx.fillStyle = colors.redLine;
    ctx.fillRect(0, 1028, 1080, 14);

    // Selected paddle
    ctx.save();
    ctx.translate(838, 452);
    ctx.rotate(0.2);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetX = 20;
    ctx.shadowOffsetY = 26;
    const unit = 168; // pixels for one blade unit
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(PaddleArt.get(result.paddle),
      -PaddleArt.CENTER_X * unit, -PaddleArt.CENTER_Y * unit, PaddleArt.WIDTH * unit, PaddleArt.HEIGHT * unit);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const write = (text, x, y, size, weight, color, maxWidth) => {
      ctx.font = `${weight} ${size}px ${FONT_DISPLAY}`;
      ctx.fillStyle = color;
      ctx.fillText(text, x, y, maxWidth);
    };
    write('FRONTON RACKET', 70, 130, 62, 800, colors.white, 600);
    write('CHALLENGE', 66, 232, 112, 900, colors.orange, 620);
    // Practice is about consistency, so its card shows the best streak
    const isPractice = result.modeId === 'training';
    const amount = isPractice ? result.longestRally : result.score;
    write(String(amount), 62, 600, 290, 900, colors.white, 500);
    write(t(isPractice ? 'card.streak' : 'card.returns', { count: amount }), 74, 672, 60, 600, colors.white, 480);
    write(t(`modes.${result.modeId}.name`), 74, 790, 44, 700, colors.white, 480);
    write(t('card.paddle', { name: result.paddle.name }), 74, 848, 40, 500, '#e6dccb', 480);
    write(isPractice ? t('card.points', { count: result.score }) : t('card.longestRally', { count: result.longestRally }), 74, 904, 40, 500, '#e6dccb', 480);
    write(t(`card.questions.${result.modeId}`), 70, 1152, 78, 850, colors.white, 940);
    write(t('common.slogan'), 72, 1218, 40, 500, '#d9a566', 940);
    write(CONFIG.brand.website.replace('https://', ''), 72, 1286, 38, 700, colors.orange, 760);

    // Official logo, in black on a white plate as it was designed
    const logo = Assets.get(CONFIG.images.logo);
    if (logo) {
      const plate = 124, inner = 100;
      const height = (inner * logo.height) / logo.width;
      ctx.fillStyle = colors.white;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(1010 - plate, 1312 - plate, plate, plate, 18);
      else ctx.rect(1010 - plate, 1312 - plate, plate, plate);
      ctx.fill();
      ctx.drawImage(logo, 1010 - plate / 2 - inner / 2, 1312 - plate / 2 - height / 2, inner, height);
    }
    return canvas;
  }

  /**
   * The scorecard as a PNG file. When index.html is opened with a double click,
   * browsers refuse to export a canvas that contains pictures: in that case
   * it is painted again with the drawings made by code.
   */
  static async scorecardBlob(result) {
    const paint = () => new Promise((resolve) => {
      ShareManager.createScorecard(result).toBlob(resolve, 'image/png');
    });
    try {
      return await paint();
    } catch (error) {
      Assets.isEnabled = false;
      PaddleArt.cache.clear();
      try {
        return await paint();
      } finally {
        Assets.isEnabled = true;
        PaddleArt.cache.clear();
      }
    }
  }

  /** Returns true when the image was generated and the download started. */
  static async downloadScorecard(result) {
    try {
      const blob = await ShareManager.scorecardBlob(result);
      if (!blob) return false;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = t('card.fileName', { score: result.score });
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000); // free the memory
      return true;
    } catch (error) {
      return false;
    }
  }
}

/* ==========================================================================
   13. UI MANAGER
   Everything made of HTML: screens, buttons and the on-screen numbers.
   ========================================================================== */
class UIManager {
  constructor(game) {
    this.game = game;
    this.currentScreen = null;
    this.hudValues = {};   // last text written, to avoid needless DOM work
    this.isArming = false;
    this.armTimer = 0;
    this.elements = {
      hud: $('#hud'), countdown: $('#countdown'), message: $('#message'),
      timeBox: $('#hudTimeBox'),
      sound: $('#soundToggle'), shareStatus: $('#shareStatus'), shareText: $('#shareText'),
      arcadeStats: $('#arcadeStats'), scoreboard: $('#scoreboard')
    };
    this.lastMessage = null; // text over the court: { key, values }
    this.buildPromos();
    this.buildLanguagePickers();
    this.buildModes();
    this.buildDuelLevels();
    this.buildPaddles();
    this.setupLinks();
    // A logo that cannot be loaded leaves no broken-image icon
    document.querySelectorAll('img.logo').forEach((image) => {
      const hide = () => { image.hidden = true; };
      if (image.complete && !image.naturalWidth) hide();
      else image.addEventListener('error', hide);
    });

    // One listener handles every button that has a data-action attribute.
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (button) this.onAction(button);
    });
    // The same switch is in the mode selection and in the settings
    const assistToggles = document.querySelectorAll('[data-assist-toggle]');
    const updateAssist = () => assistToggles.forEach((toggle) => { toggle.checked = game.storage.data.assist; });
    assistToggles.forEach((toggle) => toggle.addEventListener('change', () => {
      game.storage.set('assist', toggle.checked);
      updateAssist();
    }));
    updateAssist();
    this.elements.sound.addEventListener('change', () => game.toggleSound());
    this.updateSound(game.storage.data.sound);
    updateInterfaceLanguage();
  }

  onAction(button) {
    const { game } = this;
    const actions = {
      open: () => this.show(button.dataset.target),
      mode: () => game.startMatch(button.dataset.mode),
      paddle: () => game.selectPaddle(button.dataset.paddle),
      pause: () => game.pause(),
      resume: () => game.resume(),
      duel: () => game.startMatch('duel', button.dataset.level),
      'duel-levels': () => {
        game.quitToMenu();
        this.show('duel');
      },
      restart: () => game.startMatch(game.modeId, game.duelLevel),
      finish: () => game.finishMatch(),
      quit: () => game.quitToMenu(),
      sound: () => game.toggleSound(),
      language: () => setLanguage(button.dataset.language),
      share: () => this.share(),
      'share-whatsapp': () => ShareManager.shareOnWhatsApp(game.lastResult),
      'download-card': () => this.downloadCard()
    };
    const action = actions[button.dataset.action];
    if (action) action();
  }

  /* ----- Construction ----- */

  /** Creates an element. Using textContent means text is never read as HTML. */
  make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  /** An element whose text follows the language (see updateInterfaceLanguage). */
  makeText(tag, className, key, values) {
    const element = this.make(tag, className, t(key, values));
    this.setKey(element, key, values);
    return element;
  }

  /** Changes the text of an element for another one of translations.js. */
  setKey(element, key, values) {
    element.dataset.i18n = key;
    if (values) element.dataset.i18nValues = JSON.stringify(values);
    else delete element.dataset.i18nValues;
    element.textContent = t(key, values);
  }

  /** "Español | English", with one button for each language available. */
  buildLanguagePickers() {
    const globe = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.5 4 5.6 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.6-4-9s1.4-6.5 4-9z"/></svg>';
    document.querySelectorAll('[data-language-picker]').forEach((slot) => {
      const picker = this.make('div', 'language-picker');
      picker.setAttribute('role', 'group');
      picker.dataset.i18nAttr = 'aria-label:settings.language';
      picker.innerHTML = globe;
      for (const [id, { languageName }] of Object.entries(TRANSLATIONS)) {
        const button = this.make('button', '', languageName);
        button.type = 'button';
        button.lang = id;
        button.dataset.action = 'language';
        button.dataset.language = id;
        picker.appendChild(button);
      }
      slot.appendChild(picker);
    });
  }

  /**
   * The language has changed. updateInterfaceLanguage() has already written the
   * elements with data-i18n; here go the texts that depend on the game. The
   * match, the scores and the animations are not touched.
   */
  onLanguageChange() {
    this.setupLinks();
    this.updateSound(this.game.audio.enabled);
    if (this.lastMessage) this.elements.message.textContent = t(this.lastMessage.key, this.lastMessage.values);
    const { currentScreen } = this;
    const { lastResult } = this.game;
    if (currentScreen && currentScreen.id === 'screen-records') this.updateRecords();
    if (currentScreen && currentScreen.id === 'screen-over') this.fillResult(lastResult);
    if (currentScreen && currentScreen.id === 'screen-duel-over') this.fillDuelResult(lastResult);
    this.forgetOverlays();
  }

  buildPromos() {
    const template = $('#promoTemplate');
    document.querySelectorAll('[data-promo]').forEach((slot) => {
      slot.appendChild(template.content.cloneNode(true));
    });
  }

  setupLinks() {
    const { website, courtsMap } = CONFIG.brand;
    const links = {
      website,
      courtsMap,
      whatsappPaddles: ShareManager.whatsappLink(t('promo.paddlesMessage')),
      whatsappLearn: ShareManager.whatsappLink(t('promo.learnMessage'))
    };
    document.querySelectorAll('[data-link]').forEach((anchor) => {
      anchor.href = links[anchor.dataset.link];
      anchor.target = '_blank';
      anchor.rel = anchor.dataset.link === 'courtsMap' ? 'noopener noreferrer' : 'noopener';
    });
  }

  buildModes() {
    const list = $('#modeList');
    for (const id of Object.keys(CONFIG.modes)) {
      const card = this.make('button', 'mode-card');
      card.type = 'button';
      card.dataset.action = 'mode';
      card.dataset.mode = id;
      card.append(this.makeText('b', '', `modes.${id}.name`), this.makeText('small', '', `modes.${id}.description`), this.makeBest('hud.best'));
      list.appendChild(card);
    }
    list.firstElementChild.dataset.primary = '';

    // The match against the rival first asks for the difficulty
    const duel = this.make('button', 'mode-card');
    duel.type = 'button';
    duel.dataset.action = 'open';
    duel.dataset.target = 'duel';
    const { points, lead } = CONFIG.duel;
    duel.append(this.makeText('b', '', 'modes.duel.name'), this.makeText('small', '', 'modes.duel.description', { points }), this.makeBest('hud.wins'));
    list.appendChild(duel);
    this.setKey($('#duelRules'), 'levels.rules', { points, lead });
    this.setKey($('#helpDuelWin'), 'help.duelWin', { points });
  }

  /** The number on the right of a card, with its label. */
  makeBest(key) {
    const best = this.make('span', 'mode-best');
    best.append(this.makeText('span', '', key), this.make('strong', '', '0'));
    return best;
  }

  buildDuelLevels() {
    const list = $('#duelList');
    for (const id of Object.keys(CONFIG.duel.levels)) {
      const card = this.make('button', 'mode-card');
      card.type = 'button';
      card.dataset.action = 'duel';
      card.dataset.level = id;
      card.append(this.makeText('b', '', `levels.${id}.name`), this.makeText('small', '', `levels.${id}.description`), this.makeBest('levels.wonMatches'));
      list.appendChild(card);
    }
    list.firstElementChild.dataset.primary = '';
  }

  buildPaddles() {
    const list = $('#paddleList');
    for (const model of CONFIG.paddles) {
      const card = this.make('button', 'paddle-card');
      card.type = 'button';
      card.dataset.action = 'paddle';
      card.dataset.paddle = model.id;
      const name = this.make('span', 'paddle-name', model.name);
      name.appendChild(this.makeText('i', '', 'paddles.selected'));
      const bars = this.make('span', 'stat-bars');
      for (const key of ['power', 'control', 'agility']) {
        const bar = this.make('span', 'stat-bar');
        const track = this.make('i');
        track.style.setProperty('--value', `${model.stats[key]}%`);
        bar.append(this.makeText('span', '', `paddles.${key}`), this.make('span', '', model.stats[key]), track);
        bars.appendChild(bar);
      }
      const preview = createCanvas(340, 480);
      preview.setAttribute('aria-hidden', 'true');
      card.append(preview, name, this.makeText('span', 'paddle-desc', `paddles.descriptions.${model.id}`), bars);
      list.appendChild(card);
    }
    this.drawPaddlePreviews();
    this.updatePaddles();
  }

  drawPaddlePreviews() {
    document.querySelectorAll('.paddle-card').forEach((card) => {
      const model = CONFIG.paddles.find((item) => item.id === card.dataset.paddle);
      const canvas = $('canvas', card);
      const ctx = canvas.getContext('2d');
      const unit = 79 * model.play.blade; // pixels for one blade unit
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      // Centred by the middle of the whole paddle, handle included
      ctx.translate(canvas.width / 2 - 4, canvas.height / 2 - 6);
      ctx.rotate(-0.26);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetX = 8;
      ctx.shadowOffsetY = 12;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(PaddleArt.get(model, false, unit),
        -PaddleArt.CENTER_X * unit, -(PaddleArt.CENTER_Y + 0.9) * unit, PaddleArt.WIDTH * unit, PaddleArt.HEIGHT * unit);
      ctx.restore();
    });
  }

  /* ----- Screens ----- */

  /** Shows one screen, or none during play with show(null). */
  show(name) {
    clearTimeout(this.armTimer);
    this.isArming = false;
    document.querySelectorAll('.screen').forEach((screen) => {
      screen.hidden = screen.id !== `screen-${name}`;
      screen.classList.remove('is-arming');
    });
    this.currentScreen = name ? $(`#screen-${name}`) : null;
    if (name === 'modes') this.updateModes();
    if (name === 'duel') this.updateModes();
    if (name === 'records') this.updateRecords();
    // A match against the rival has no result until someone wins
    if (name === 'pause') $('#finishButton').hidden = Boolean(this.game.match.duel);
    if (document.activeElement) document.activeElement.blur();
    if (!this.currentScreen) return;

    this.currentScreen.scrollTop = 0;
    if (name === 'over' || name === 'duel-over') {
      // Ignore input briefly, so the last swing does not press a button.
      const screen = this.currentScreen;
      this.isArming = true;
      screen.classList.add('is-arming');
      this.armTimer = setTimeout(() => {
        this.isArming = false;
        screen.classList.remove('is-arming');
        this.focusPrimary();
      }, 700);
    } else {
      this.focusPrimary();
    }
  }

  primaryButton() {
    return this.currentScreen && $('[data-primary]', this.currentScreen);
  }

  focusPrimary() {
    const button = this.primaryButton();
    if (button) button.focus({ preventScroll: true });
  }

  clickPrimary() {
    const button = this.primaryButton();
    if (button) button.click();
  }

  updateModes() {
    document.querySelectorAll('.mode-card').forEach((card) => {
      const { records, duel } = this.game.storage.data;
      const { mode, level } = card.dataset;
      let value = records[mode];
      if (level) value = `${duel[level].won} / ${duel[level].played}`;
      else if (!mode) value = Object.values(duel).reduce((total, stats) => total + stats.won, 0);
      $('strong', card).textContent = value;
    });
  }

  updatePaddles() {
    document.querySelectorAll('.paddle-card').forEach((card) => {
      card.setAttribute('aria-pressed', String(card.dataset.paddle === this.game.storage.data.paddle));
    });
  }

  fillList(list, rows) {
    list.replaceChildren(...rows.map(([label, value]) => {
      const row = this.make('div');
      row.append(this.make('dt', '', label), this.make('dd', '', value));
      return row;
    }));
  }

  updateRecords() {
    const { records, duel, longestRally, gamesPlayed } = this.game.storage.data;
    this.fillList($('#recordsList'), [
      ...Object.keys(CONFIG.modes).map((id) => [t(`modes.${id}.name`), records[id]]),
      [t('hud.longestRally'), longestRally],
      ...Object.keys(CONFIG.duel.levels).map((id) => [
        t('records.duel', { level: t(`levels.${id}.name`) }), t('records.duelValue', duel[id])
      ]),
      [t('records.gamesPlayed'), gamesPlayed]
    ]);
  }

  fillResult(result) {
    this.setKey($('#overTitle'), result.mode.duration ? 'results.timeUp' : 'results.title');
    $('#overScore').textContent = result.score;
    this.setKey($('#overUnit'), 'results.points', { count: result.score });
    $('#newRecord').hidden = !result.isRecord;
    this.fillList($('#overStats'), [
      [t('hud.best'), result.best],
      [t('hud.longestRally'), result.longestRally],
      [t('results.mode'), t(`modes.${result.modeId}.name`)],
      [t('results.paddle'), result.paddle.name]
    ]);
  }

  showResult(result) {
    this.fillResult(result);
    this.elements.shareStatus.textContent = '';
    this.elements.shareText.hidden = true;
    this.show('over');
  }

  fillDuelResult(result) {
    const { hasWon, player, bot, levelId, time, stats } = result.duel;
    this.setKey($('#duelOverTitle'), hasWon ? 'duel.won' : 'duel.lost');
    $('#duelOverPlayer').textContent = player;
    $('#duelOverBot').textContent = bot;
    this.fillList($('#duelOverStats'), [
      [t('results.duration'), MatchManager.formatTime(time)],
      [t('results.duelLongestRally'), result.longestRally],
      [t('results.returns'), stats.returns],
      [t('results.volleys'), stats.volleys],
      [t('results.errors'), stats.errors],
      [t('results.paddle'), result.paddle.name],
      [t('results.rivalLevel'), t(`levels.${levelId}.name`)]
    ]);
  }

  showDuelResult(result) {
    this.fillDuelResult(result);
    this.show('duel-over');
    this.shareElements().status.textContent = '';
    this.shareElements().text.hidden = true;
  }

  /* ----- Sharing ----- */

  /** Each results screen has its own status line and text box. */
  shareElements() {
    return { status: $('.share-status', this.currentScreen), text: $('.share-text', this.currentScreen) };
  }

  async share() {
    const result = this.game.lastResult;
    const { status, text } = this.shareElements();
    const outcome = await ShareManager.share(result);
    status.textContent = outcome === 'cancelled' ? '' : t(`share.${outcome}`);
    text.hidden = outcome !== 'manual';
    if (outcome === 'manual') {
      text.value = `${ShareManager.text(result)}\n${window.location.href}`;
      text.select();
    }
  }

  async downloadCard() {
    const done = await ShareManager.downloadScorecard(this.game.lastResult);
    this.elements.shareStatus.textContent = t(done ? 'share.downloaded' : 'share.downloadFailed');
  }

  /* ----- In-game information ----- */

  updateSound(enabled) {
    document.body.classList.toggle('is-muted', !enabled);
    this.elements.sound.checked = enabled;
    document.querySelectorAll('[data-sound-label]').forEach((button) => {
      button.textContent = t(enabled ? 'settings.soundOn' : 'settings.soundOff');
    });
    document.querySelectorAll('.icon-btn[data-action="sound"]').forEach((button) => {
      button.setAttribute('aria-label', t(enabled ? 'settings.mute' : 'settings.unmute'));
    });
  }

  setPlaying(isPlaying, mode) {
    document.body.classList.toggle('is-playing', isPlaying);
    const isDuel = Boolean(this.game.match.duel);
    document.body.classList.toggle('is-duel', isPlaying && isDuel);
    this.elements.arcadeStats.hidden = isDuel;
    this.elements.scoreboard.hidden = !isDuel;
    this.elements.hud.hidden = !isPlaying;
    this.forgetOverlays();
    if (mode) {
      document.querySelectorAll('[data-hud]').forEach((item) => {
        item.hidden = !(mode.hud || []).includes(item.dataset.hud);
      });
      this.hudValues = {};
    }
    if (!isPlaying) this.setCountdown('');
  }

  /** Writes a HUD value only when it has changed. */
  setText(id, value) {
    if (this.hudValues[id] === value) return;
    this.hudValues[id] = value;
    $(`#${id}`).textContent = value;
  }

  updateDuelHud(match, status) {
    const { duel } = match;
    this.setText('duelPlayer', duel.score.player);
    this.setText('duelBot', duel.score.bot);
    this.setText('duelStatus', status.text);
    if (this.hudValues.duelSide !== status.side || this.hudValues.duelServer !== duel.server) {
      this.hudValues.duelSide = status.side;
      this.hudValues.duelServer = duel.server;
      this.elements.scoreboard.dataset.side = status.side;
      this.elements.scoreboard.dataset.server = duel.server;
    }
  }

  updateHud(match) {
    if (match.duel) {
      this.updateDuelHud(match, this.game.duelStatus());
      return;
    }
    this.setText('hudScore', match.score);
    this.setText('hudStreak', match.streak);
    this.setText('hudBestStreak', match.longestRally);
    this.setText('hudBest', Math.max(match.best, match.score));
    if (match.mode.duration) {
      const seconds = Math.ceil(match.timeLeft);
      this.setText('hudTime', seconds);
      this.elements.timeBox.classList.toggle('is-urgent', seconds <= 10);
    } else if (this.hudValues.lives !== match.lives) {
      this.hudValues.lives = match.lives;
      this.drawLives(match);
    }
  }

  drawLives(match) {
    const box = $('#hudLives');
    if (match.mode.lives === null) {
      box.textContent = '∞';
      box.setAttribute('aria-label', t('hud.unlimited'));
      return;
    }
    box.setAttribute('aria-label', String(match.lives));
    const paddleIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="9" rx="7.5" ry="8.5"/><rect x="10" y="16" width="4" height="8" rx="1.4"/></svg>';
    box.innerHTML = Array.from({ length: match.mode.lives }, (_, index) => (
      index < match.lives ? paddleIcon : paddleIcon.replace('<svg', '<svg class="lost"')
    )).join('');
  }

  /** Restarts a CSS animation, even when it is already running. */
  animate(element, className) {
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  }

  setCountdown(text) {
    const { countdown } = this.elements;
    if (countdown.textContent === text) return;
    countdown.textContent = text;
    if (text) this.animate(countdown, 'pop');
  }

  /** key: text of translations.js. kind: only changes the colour. */
  message(key, kind = '', values = {}) {
    const { message } = this.elements;
    this.lastMessage = { key, values };
    message.textContent = t(key, values);
    message.className = `message ${kind ? `is-${kind}` : ''}`;
    this.animate(message, 'flash');
    this.forgetOverlays();
  }

  /** Their places on the screen will be measured again when needed. */
  forgetOverlays() { this.overlays = null; }

  /**
   * Scoreboard, messages and buttons turn see-through while the ball or the
   * paddle is behind them. spots: [{ x, y, radius }] in screen pixels.
   */
  revealCourt(spots) {
    if (!this.overlays) {
      const { arcadeStats, scoreboard, message } = this.elements;
      this.overlays = [arcadeStats, scoreboard, message, $('.hud-buttons'), $('#swingBtn')]
        .map((element) => ({ element, box: element.getBoundingClientRect() }))
        .filter(({ box }) => box.width > 0);
    }
    for (const overlay of this.overlays) {
      const { box, element } = overlay;
      const isCovering = spots.some(({ x, y, radius }) => (
        x + radius > box.left && x - radius < box.right && y + radius > box.top && y - radius < box.bottom));
      element.classList.toggle('is-see-through', isCovering);
    }
  }

  clearMessage() {
    this.lastMessage = null;
    this.elements.message.textContent = '';
    this.elements.message.className = 'message';
  }
}

/* ==========================================================================
   14. MATCH MANAGER
   The rules of "Partido individual": score, serve, turns and statistics.
   It only keeps the numbers; it does not draw, move or play sounds.
   The two sides are called 'player' (the person) and 'bot' (the rival).
   ========================================================================== */
class MatchManager {
  constructor(levelId) {
    this.levelId = levelId;
    this.level = CONFIG.duel.levels[levelId];
    this.score = { player: 0, bot: 0 };
    this.server = Math.random() < 0.5 ? 'player' : 'bot';
    this.turn = null;          // who must hit the ball now (null = nobody)
    this.lastHitter = null;
    this.isServe = false;
    this.isVolley = false;
    this.rally = 0;
    this.longestRally = 0;
    this.time = 0;             // seconds played, without the pauses
    this.lastReason = '';      // key of translations.js
    this.stats = { returns: 0, volleys: 0, errors: 0 };
  }

  static other(side) { return side === 'player' ? 'bot' : 'player'; }

  tick(dt) { this.time += dt; }

  startRally() {
    this.rally = 0;
    this.turn = null;
    this.lastHitter = null;
  }

  /** A paddle touched the ball: from now on only the other side may hit it. */
  ballStruck(side, isServe, isVolley) {
    this.lastHitter = side;
    this.turn = MatchManager.other(side);
    this.isServe = isServe;
    this.isVolley = isVolley;
  }

  /** The shot reached the front wall above the red line. */
  shotLanded() {
    if (this.isServe) return;
    this.rally++;
    this.longestRally = Math.max(this.longestRally, this.rally);
    if (this.lastHitter !== 'player') return;
    this.stats.returns++;
    if (this.isVolley) this.stats.volleys++;
  }

  /**
   * Gives the point and the next serve to the winner of the rally.
   * hitterAtFault: true = bad shot; false = the receiver did not return it.
   */
  endRally(hitterAtFault, reason) {
    const loser = hitterAtFault ? this.lastHitter : this.turn;
    const winner = MatchManager.other(loser);
    if (loser === 'player' && hitterAtFault) this.stats.errors++;
    this.score[winner]++;
    this.server = winner;
    this.turn = null;
    this.lastReason = reason;
    return winner;
  }

  /** The side that has won the match, or null. */
  get winner() {
    const { player, bot } = this.score;
    const { points, lead } = CONFIG.duel;
    if (Math.max(player, bot) < points || Math.abs(player - bot) < lead) return null;
    return player > bot ? 'player' : 'bot';
  }

  /** True when the next point can finish the match. */
  get isMatchPoint() {
    const { player, bot } = this.score;
    const { points, lead } = CONFIG.duel;
    return Math.max(player, bot) >= points - 1 && Math.abs(player - bot) >= lead - 1;
  }

  /** Minutes and seconds, for example 2:05. */
  static formatTime(seconds) {
    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  }
}

/* ==========================================================================
   15. BOT PLAYER
   The virtual rival. It plays with the same rules as a person:
     - It SEES the ball with a delay (reaction) and some error.
     - It RUNS with limited speed and acceleration; it never teleports.
     - It HITS only when its blade really touches the ball (Paddle.sweep).
   It only reads the ball. The ball changes when the Game accepts the hit.
   There are no setTimeout calls: all its clocks advance inside update(), so a
   pause freezes them and leaving the match discards them.
   ========================================================================== */
class BotPlayer {
  constructor(level) {
    this.level = level;
    this.paddle = new Paddle(CONFIG.paddles.find((model) => model.id === level.paddle) || CONFIG.paddles[0]);
    this.paddle.label = CONFIG.duel.label;
    const { home } = CONFIG.duel.bot;
    this.x = this.prevX = home.x;
    this.z = this.prevZ = home.z;
    this.vx = 0;
    this.vz = 0;
    this.side = 1;          // side of the court where it waits: 1 right, -1 left
    this.arm = { x: 0.45, y: 1.2 };
    this.forget();
    this.placePaddle();
    this.paddle.x = this.paddle.prevX = this.paddle.targetX;
    this.paddle.y = this.paddle.prevY = this.paddle.targetY;
    this.paddle.prevPlaneZ = this.paddle.planeZ;
    this.paddle.prevPose = this.paddle.pose();
  }

  /** Forgets the current ball. */
  forget() {
    this.reaction = 0;
    this.planDelay = 0;
    this.plan = null;
    this.error = { x: 0, y: 0 };
    this.mistake = null;
    this.prefersVolley = false;
  }

  /** Bell-shaped random number: small values are common, large ones rare. */
  static gaussian() {
    return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * Math.sqrt(3);
  }

  /**
   * Something new happened with the ball. The bot will only realise after its
   * reaction time. isNewBall: the rival has just hit it (otherwise the ball
   * has just come off the front wall, and the bot corrects its first idea).
   */
  notice(isNewBall) {
    const { reaction, positionError, mistakeChance, volleyChance } = this.level;
    if (isNewBall) {
      this.forget();
      // The same misjudgement lasts for the whole shot, as with a person.
      this.error = {
        x: BotPlayer.gaussian() * positionError,
        y: BotPlayer.gaussian() * positionError
      };
      if (Math.random() < mistakeChance) {
        this.mistake = Math.random() < 0.5 ? 'miss' : 'fault';
        if (this.mistake === 'miss') this.error.x += (Math.random() < 0.5 ? -1 : 1) * randomBetween(0.7, 1.1);
      }
      this.prefersVolley = Math.random() < volleyChance;
    }
    this.reaction = randomBetween(reaction[0], reaction[1]) / 1000;
  }

  /* ----- Seeing: where will the ball be? ----- */

  /**
   * Follows a copy of the ball with the real physics (gravity, floor, walls)
   * and returns the positions where it could be hit legally.
   */
  static trace(ball) {
    const ghost = { x: ball.x, y: ball.y, z: ball.z, vx: ball.vx, vy: ball.vy, vz: ball.vz, tempo: 1 };
    const step = 1 / 120;
    const points = [];
    let isReturning = ball.direction === 'in';
    let bounces = isReturning ? ball.floorBounces : 0;
    for (let i = 1; i < 480; i++) {
      for (const event of Physics.step(ghost, step)) {
        if (event.type === 'front') isReturning = true;
        else if (event.type === 'low' || event.type === 'out') return points; // a fault: let it go
        else if (event.type === 'floor') bounces++;
      }
      if (bounces > 1 || (bounces === 1 && !isReturning) || ghost.z < CONFIG.duel.bot.minZ - 0.1) break;
      if (isReturning && i % 3 === 0) {
        points.push({ x: ghost.x, y: ghost.y, z: ghost.z, time: i * step, bounces });
      }
    }
    return points;
  }

  /** Chooses the most comfortable place it can reach in time. */
  choosePlan(ball) {
    const { minZ, maxZ, forward, hand, comfortZ } = CONFIG.duel.bot;
    const { speed, acceleration } = this.level;
    let best = null;
    for (const point of BotPlayer.trace(ball)) {
      if (point.z < minZ || point.z > maxZ || point.y < 0.4 || point.y > 2.5) continue;
      const distance = Math.hypot(point.x - hand - this.x, point.z - forward - this.z);
      const travel = Math.max(0, distance - 0.35);
      const needed = travel / speed + (travel > 0 ? (0.5 * speed) / acceleration : 0);
      const spare = point.time / ball.tempo - needed;
      let cost = Math.abs(point.z - comfortZ) * 0.35 + Math.abs(point.y - 1.25) * 0.8;
      if ((point.bounces === 0) !== this.prefersVolley) cost += 1.5;
      if (this.plan) cost += Math.abs(point.z - this.plan.z) * 0.8; // do not change its mind
      if (spare < 0.08) cost += 20 - spare * 10;                     // too far: last resort
      if (!best || cost < best.cost) best = { x: point.x, y: point.y, z: point.z, cost };
    }
    return best;
  }

  /* ----- Moving ----- */

  /**
   * role: 'receive' = it must return the ball; 'wait' = the person plays;
   *       'serve' = it is going to serve; 'rest' = between points.
   * clearX: where the person will hit, so the bot steps out of the way.
   */
  update(dt, role, ball, clearX) {
    const { home, hand, forward } = CONFIG.duel.bot;
    this.prevX = this.x;
    this.prevZ = this.z;

    if (role === 'receive') {
      this.reaction -= dt;
      this.planDelay -= dt;
      if (this.reaction <= 0 && this.planDelay <= 0) {
        this.planDelay = 0.1;
        this.plan = this.choosePlan(ball) || this.plan;
      }
    } else if (clearX !== null && Math.abs(clearX - this.x) < 1.4) {
      this.side = clearX > 0 ? -1 : 1;
    }

    let goalX = home.x * this.side;
    let goalZ = home.z;
    let armX = 0.45, armY = 1.2;
    if (role === 'receive') {
      goalX = this.x;
      goalZ = this.z;
      if (this.plan) {
        goalX = this.plan.x - hand;
        goalZ = this.plan.z - forward;
        armX = this.plan.x + this.error.x - this.x;
        armY = this.plan.y + this.error.y;
      }
    } else if (role === 'serve') {
      goalX = 0.6;
    }
    this.walk(dt, goalX, goalZ);
    this.moveArm(dt, armX, armY);
    this.paddle.update(dt);
    this.placePaddle();
  }

  /** Runs towards a place: speeds up, and brakes in time to stop there. */
  walk(dt, goalX, goalZ) {
    const { speed, acceleration } = this.level;
    const { width } = CONFIG.court;
    const dx = clamp(goalX, -width / 2 + 0.4, width / 2 - 0.3) - this.x;
    const dz = goalZ - this.z;
    const distance = Math.hypot(dx, dz);
    const wanted = distance < 0.02 ? 0 : Math.min(speed, Math.sqrt(2 * acceleration * distance) * 0.9, distance / dt);
    const wantedX = distance ? (dx / distance) * wanted : 0;
    const wantedZ = distance ? (dz / distance) * wanted : 0;
    const changeX = wantedX - this.vx;
    const changeZ = wantedZ - this.vz;
    const change = Math.hypot(changeX, changeZ);
    const share = change > 0 ? Math.min(1, (acceleration * dt) / change) : 0;
    this.vx += changeX * share;
    this.vz += changeZ * share;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
  }

  /** The arm has a limited length and a limited speed too. */
  moveArm(dt, x, y) {
    const { armLeft, armRight, armSpeed } = CONFIG.duel.bot;
    const dx = clamp(x, -armLeft, armRight) - this.arm.x;
    const dy = clamp(y, CONFIG.player.minY, 2.5) - this.arm.y;
    const distance = Math.hypot(dx, dy);
    const share = distance > 0 ? Math.min(1, (armSpeed * dt) / distance) : 0;
    this.arm.x += dx * share;
    this.arm.y += dy * share;
    // The handle always points towards the body
    const tilt = (this.arm.x >= 0 ? 1 : -1) * lerp(1.45, 0.5, clamp((this.arm.y - 0.5) / 1.7, 0, 1));
    this.paddle.tilt += (tilt - this.paddle.tilt) * (1 - Math.exp(-9 * dt));
  }

  placePaddle() {
    this.paddle.planeZ = this.z + CONFIG.duel.bot.forward;
    this.paddle.setTarget(this.x + this.arm.x, this.arm.y);
  }

  /* ----- Hitting ----- */

  /** Decides where to send the ball: { x, y } on the front wall and a speed. */
  chooseShot(opponentX, contact) {
    const { leftWallChance, angledChance, shotError, shotSpeed } = this.level;
    const { court } = CONFIG;
    let x = randomBetween(-1.4, 1.4);
    let y = randomBetween(1.9, 3.4);
    const choice = Math.random();
    if (choice < leftWallChance) {
      // Beyond the left wall: the ball rebounds there on its way
      x = -court.width / 2 - randomBetween(1.2, 3.2);
    } else if (choice < leftWallChance + angledChance) {
      x = (opponentX > 0 ? -1 : 1) * randomBetween(1.8, 3.2); // away from the person
    }
    // A contact far from the centre of the blade is less precise
    const error = shotError * (0.7 + Math.hypot(contact.offsetX, contact.offsetY) * 0.6);
    x += BotPlayer.gaussian() * error;
    y += BotPlayer.gaussian() * error * 0.7;
    if (this.mistake === 'fault') {
      if (Math.random() < 0.7) y = randomBetween(0.45, 0.92);
      else x = court.width / 2 + randomBetween(0.3, 1.2);
    }
    return { x, y, speed: CONFIG.physics.ballSpeed * randomBetween(shotSpeed[0], shotSpeed[1]) };
  }

  /* ----- Drawing ----- */

  /**
   * The rival is seen only as its paddle. Its body (x, z, arm) still exists for
   * the calculations, but it is never drawn. While the person plays, the paddle
   * is see-through so that it does not hide the ball.
   */
  draw(ctx, camera, alpha, isItsTurn) {
    this.paddle.draw(ctx, camera, alpha, isItsTurn ? 1 : 0.66);
  }
}

/* ==========================================================================
   16. GAME
   state: 'menu' | 'playing' | 'paused' | 'over'
   phase (inside a match):
     'serve'  -> short wait, then the ball is served automatically
     'rally'  -> the ball is in play (the ONLY phase that can cost a life)
     'point'  -> the rally ended, a new serve follows
     'ending' -> the last moment before the results
   Behind the menus the computer plays by itself, using the same code.
   ========================================================================== */
class Game {
  constructor() {
    this.canvas = $('#gameCanvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.storage = new StorageManager();
    this.audio = new AudioManager(this.storage.data.sound);
    this.camera = new Camera();
    this.court = new Court();
    this.ball = new Ball();
    this.paddle = new Paddle(this.selectedPaddle());
    this.effects = new Effects();

    this.state = 'menu';
    this.modeId = 'survival';
    this.duelLevel = Object.keys(CONFIG.duel.levels)[0];
    this.bot = null;              // only exists during "Partido individual"
    this.isResumeCountdown = false;
    this.lastResult = null;
    this.debug = false;        // F3 shows the collision shapes
    this.lastContact = null;   // only for that view
    this.frameId = 0;
    this.accumulator = 0;
    this.lastTime = 0;
    this.fullscreenExitTime = -Infinity;
    this.quality = 0;             // position in CONFIG.performance.pixelRatios
    this.canLowerQuality = CONFIG.performance.adaptive;
    this.resetFrameClock();

    this.ui = new UIManager(this);
    this.input = new InputManager(this, this.canvas, $('#swingBtn'));
    Assets.load((path) => this.onImageReady(path));
    onLanguageChange(() => {
      this.ui.onLanguageChange();
      this.court.paintBrand();
      this.render(1); // the picture may be frozen (pause, results)
    });

    // The observer also notices the address bar of phones appearing or hiding
    window.addEventListener('resize', () => this.resize());
    if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.canvas);
    window.matchMedia('(orientation: portrait)').addEventListener('change', () => {
      if (this.input.isTouch) this.pause(); // nobody loses a point while turning the phone
    });
    window.addEventListener('pointerdown', () => this.audio.unlock());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });
    window.addEventListener('blur', () => this.pause());
    for (const type of ['fullscreenchange', 'webkitfullscreenchange']) {
      document.addEventListener(type, () => {
        if (this.isFullscreen()) return;
        this.fullscreenExitTime = performance.now();
        this.pause();
      });
    }

    this.frame = this.frame.bind(this);
    this.startDemo();
    this.resize();
    this.ui.show('menu');
    this.startLoop();
  }

  selectedPaddle() {
    return CONFIG.paddles.find((model) => model.id === this.storage.data.paddle);
  }

  onImageReady(path) {
    PaddleArt.cache.clear();
    if (path === CONFIG.images.logo) this.court.printLogo(Assets.get(path));
    this.ui.drawPaddlePreviews();
    this.render(1); // the picture may be frozen (pause, results)
  }

  /** Adapts the picture to the screen. Positions and physics are in metres. */
  resize(isForced = false) {
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    // Sharp image on high-density screens, limited to 2x for performance.
    const ratio = Math.min(window.devicePixelRatio || 1, CONFIG.performance.pixelRatios[this.quality]);
    this.ui.forgetOverlays();
    if (!isForced && width === this.camera.width && height === this.camera.height && ratio === this.pixelRatio) return;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.pixelRatio = this.camera.pixelRatio = ratio;
    this.camera.resize(width, height);
    this.court.resize(this.camera);
    this.render(1);
  }

  /* ----- Slow devices ----- */

  resetFrameClock() {
    this.frameAverage = 1 / 60;
    this.frameAverageBefore = 0;
    this.frameClock = 0;
  }

  /**
   * Every few seconds, if the frames are slow, the picture loses sharpness.
   * If that did not help, the limit is not the drawing (for example a phone
   * saving battery), so the sharpness comes back and it does not try again.
   */
  watchSpeed(elapsed) {
    if (!this.canLowerQuality) return;
    const { pixelRatios, slowFrame } = CONFIG.performance;
    this.frameAverage += (elapsed - this.frameAverage) * 0.03;
    this.frameClock += elapsed;
    if (this.frameClock < 3) return;
    this.frameClock = 0;
    if (this.frameAverageBefore && this.frameAverage > this.frameAverageBefore * 0.9) {
      this.canLowerQuality = false;
      this.setQuality(0);
    } else if (this.frameAverage > slowFrame && this.quality < pixelRatios.length - 1) {
      this.frameAverageBefore = this.frameAverage;
      this.setQuality(this.quality + 1);
    } else {
      this.frameAverageBefore = 0;
    }
  }

  setQuality(quality) {
    this.quality = quality;
    this.effects.isLight = quality > 0;
    this.resize();
  }

  /* ----- Main loop ----- */

  /** There is only ever one loop: it starts here and never duplicates. */
  startLoop() {
    if (this.frameId) return;
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.frame);
  }

  frame(now) {
    this.frameId = requestAnimationFrame(this.frame);
    const elapsed = clamp((now - this.lastTime) / 1000, 0, CONFIG.physics.maxFrame);
    this.lastTime = now;
    if (this.state === 'paused' || this.state === 'over') return; // image is frozen
    if (this.state === 'menu' && prefersReducedMotion()) return;

    // Fixed timestep: the elapsed time is spent in equal steps, so the game
    // behaves the same at 30, 60 or 144 frames per second.
    const { step } = CONFIG.physics;
    const stateBefore = this.state;
    this.accumulator += elapsed;
    while (this.accumulator >= step && this.state === stateBefore) {
      this.accumulator -= step;
      this.step(step);
    }
    this.effects.update(elapsed);
    const isPlaying = this.state === 'playing';
    if (isPlaying) this.ui.updateHud(this.match);
    this.render(clamp(this.accumulator / step, 0, 1));
    if (isPlaying) {
      this.revealCourt();
      this.watchSpeed(elapsed);
    }
  }

  /** Tells the interface where the ball and the player's paddle are. */
  revealCourt() {
    const { ball, camera, paddle } = this;
    const blade = camera.project(paddle.x, paddle.y, paddle.planeZ);
    const spots = [{ x: blade.x, y: blade.y, radius: CONFIG.player.bladeSize * paddle.model.play.blade * blade.scale }];
    if (this.phase === 'rally' && ball.z > 0) {
      const place = camera.project(ball.x, ball.y, ball.z);
      spots.push({ x: place.x, y: place.y, radius: ball.radiusOnScreen(place) + 4 });
    }
    this.ui.revealCourt(spots);
  }

  /* ----- Starting, pausing and finishing ----- */

  createMatch(mode, isDemo) {
    return {
      mode, isDemo,
      score: 0, returns: 0, streak: 0, longestRally: 0,
      level: 1, lives: mode.lives, timeLeft: mode.duration || 0,
      best: isDemo ? 0 : this.storage.data.records[this.modeId] || 0,
      duel: null,                 // a MatchManager in "Partido individual"
      recordAnnounced: false,
      saved: false
    };
  }

  startDemo() {
    this.match = this.createMatch({ ...CONFIG.modes.training, tempo: 0.85 }, true);
    this.bot = null;
    this.paddle.reset();
    this.effects.clear();
    this.countdown = 0;
    this.prepareServe(0.6);
  }

  startMatch(modeId, levelId) {
    const isDuel = modeId === 'duel' && Boolean(CONFIG.duel.levels[levelId]);
    if (!CONFIG.modes[modeId] && !isDuel) return;
    this.saveAbandonedMatch();
    this.modeId = modeId;
    this.match = this.createMatch(isDuel ? this.duelMode(levelId) : CONFIG.modes[modeId], false);
    this.bot = null;
    if (isDuel) {
      this.duelLevel = levelId;
      this.match.duel = new MatchManager(levelId);
      this.bot = new BotPlayer(this.match.duel.level);
    }
    this.paddle.setModel(this.selectedPaddle());
    this.paddle.reset();
    this.effects.clear();
    this.input.clear();
    this.ui.clearMessage();
    this.prepareServe(0.25);
    this.play(3, 0.75);
    if (isDuel) this.announceServe();
  }

  /** Describes a difficulty level with the same fields as the other modes. */
  duelMode(levelId) {
    const { tempo, tempoMax, rallyGain, spreadX } = CONFIG.duel.levels[levelId];
    return {
      lives: null, duration: null, alwaysAssist: false,
      tempo, tempoMax, tempoStep: 0, rallyGain, spreadX, spreadStep: 0
    };
  }

  isFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  /**
   * Enters the playing state with a countdown (also after a pause). The ball,
   * the score and the phase of the match are not touched here.
   */
  play(beats, beatLength, isResume = false) {
    this.state = 'playing';
    this.isResumeCountdown = isResume; // after a pause the rival waits too
    // Forget the time spent in the pause, so the physics cannot jump.
    this.accumulator = 0;
    this.lastTime = performance.now();
    this.resetFrameClock();
    this.audio.release();
    this.beatLength = beatLength;
    this.countdown = beats * beatLength;
    this.lastBeat = 0;
    this.ui.show(null);
    this.ui.setPlaying(true, this.match.mode);
    this.ui.updateHud(this.match);
    this.input.setTouchMode(this.input.isTouch);
  }

  /**
   * Freezes everything: frame() stops calling step(), and step() is where the
   * ball, paddle, computer player, clocks, difficulty and scoring advance.
   * The pause only ends when the player asks for it.
   */
  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.audio.hold();
    this.leavePlay();
    this.ui.show('pause');
  }

  resume() {
    if (this.state === 'paused') this.play(3, 0.5, true);
  }

  leavePlay() {
    this.input.clear();
    this.input.setTouchMode(this.input.isTouch);
    this.ui.setPlaying(false);
  }

  /** Saves the match once, no matter how many ways there are to leave it. */
  saveMatch() {
    const { match } = this;
    if (match.isDemo || match.saved) return false;
    match.saved = true;
    return this.storage.saveMatch(this.modeId, match.score, match.longestRally);
  }

  /** Leaving from the pause menu still counts what was achieved, if anything. */
  saveAbandonedMatch() {
    if (this.state === 'paused' && this.match.returns > 0) this.saveMatch();
  }

  finishMatch() {
    if (this.state !== 'playing' && this.state !== 'paused') return;
    const { match } = this;
    if (match.duel) {
      this.finishDuel();
      return;
    }
    const isRecord = this.saveMatch();
    this.state = 'over';
    this.audio.release();
    this.leavePlay();
    this.ui.clearMessage();
    this.lastResult = {
      modeId: this.modeId,
      score: match.score,
      best: this.storage.data.records[this.modeId],
      longestRally: match.longestRally,
      mode: match.mode,
      paddle: this.paddle.model,
      isRecord
    };
    if (isRecord) this.audio.newRecord();
    else this.audio.gameOver();
    this.ui.showResult(this.lastResult);
  }

  finishDuel() {
    const { duel } = this.match;
    if (!duel.winner) return; // an unfinished match has no result
    const hasWon = duel.winner === 'player';
    this.storage.saveDuel(duel.levelId, hasWon);
    this.state = 'over';
    this.audio.release();
    this.leavePlay();
    this.ui.clearMessage();
    this.lastResult = {
      modeId: this.modeId,
      score: duel.score.player,
      longestRally: duel.longestRally,
      paddle: this.paddle.model,
      mode: this.match.mode,
      duel: {
        hasWon, player: duel.score.player, bot: duel.score.bot,
        levelId: duel.levelId, time: duel.time, stats: duel.stats
      }
    };
    if (hasWon) this.audio.newRecord();
    else this.audio.gameOver();
    this.ui.showDuelResult(this.lastResult);
  }

  quitToMenu() {
    this.saveAbandonedMatch();
    this.state = 'menu';
    this.audio.release();
    this.ui.clearMessage();
    this.startDemo();
    this.ui.show('menu');
    this.render(1);
  }

  selectPaddle(id) {
    this.storage.set('paddle', id);
    this.paddle.setModel(this.selectedPaddle());
    this.ui.updatePaddles();
    this.audio.paddleHit(0.8);
  }

  toggleSound() {
    this.audio.enabled = !this.audio.enabled;
    this.storage.set('sound', this.audio.enabled);
    this.ui.updateSound(this.audio.enabled);
    this.audio.point();
  }

  /* ----- One fixed physics step ----- */

  step(dt) {
    const { match, ball } = this;
    if (match.isDemo) this.autopilot();
    else this.input.applyKeys(dt);
    if (this.paddle.update(dt, this.countdown > 0) && !match.isDemo) this.audio.swing();
    ball.remember();
    if (match.duel) this.stepDuel(dt);

    if (this.countdown > 0) { // the paddle can move, everything else waits
      this.updateCountdown(dt);
      return;
    }

    if (match.mode.duration && this.phase !== 'ending') {
      const before = Math.ceil(match.timeLeft);
      match.timeLeft = Math.max(0, match.timeLeft - dt);
      const now = Math.ceil(match.timeLeft);
      if (now !== before && now > 0 && now <= 5) this.audio.count(false);
      if (match.timeLeft === 0) {
        this.phase = 'ending';
        this.phaseTime = 0.9;
        this.ui.message('feedback.timeUp', 'special');
      }
    }

    if (this.phase === 'serve') {
      this.phaseTime -= dt;
      if (this.phaseTime <= 0) this.serve();
      else if (match.duel && match.duel.server === 'player' && this.isAssisted && this.phaseTime < CONFIG.duel.serveTimeout - 0.6) this.serve();
      return;
    }

    for (const event of Physics.step(ball, dt)) this.onBallEvent(event);
    if (this.phase === 'rally') this.checkPaddle(dt);
    this.trailTime += dt;
    if (this.trailTime > 0.016) {
      this.trailTime = 0;
      ball.addTrailPoint();
    }

    if (this.phase === 'point' || this.phase === 'ending') {
      this.phaseTime -= dt;
      if (this.phaseTime <= 0) {
        if (this.phase === 'ending') this.finishMatch();
        else this.prepareServe(0.45);
        if (match.duel && this.phase === 'serve') this.startPointCountdown();
      }
    }
  }

  updateCountdown(dt) {
    const beat = Math.ceil(this.countdown / this.beatLength);
    if (beat !== this.lastBeat) {
      this.lastBeat = beat;
      this.ui.setCountdown(String(beat));
      this.audio.count(false);
    }
    this.countdown -= dt;
    if (this.countdown <= 0) {
      this.countdown = 0;
      this.isResumeCountdown = false;
      this.ui.setCountdown('');
      this.audio.count(true);
    }
  }

  /* ----- Partido individual ----- */

  /** The part of each physics step that only exists in this mode. */
  stepDuel(dt) {
    const { duel } = this.match;
    const { ball } = this;
    if (!this.isResumeCountdown) {
      if (this.phase !== 'ending') duel.tick(dt);
      let role = duel.server === 'bot' ? 'serve' : 'rest';
      if (this.phase === 'rally') role = duel.turn === 'bot' ? 'receive' : 'wait';
      const clearX = role === 'wait' && ball.arrival ? ball.arrival.x : null;
      this.bot.update(dt, role, ball, clearX);
    }
    if (this.phase === 'serve') this.holdBall();
  }

  /** Before the serve the ball stays next to the paddle of the server. */
  holdBall() {
    const { ball } = this;
    const isPlayer = this.match.duel.server === 'player';
    const { x, y, planeZ } = isPlayer ? this.paddle : this.bot.paddle;
    ball.x = clamp(x - 0.6, -CONFIG.court.width / 2 + 0.3, CONFIG.court.width / 2 - 0.3);
    ball.y = Math.max(0.5, y);
    ball.z = planeZ + 0.4;
  }

  startPointCountdown() {
    this.beatLength = CONFIG.duel.countdownBeat;
    this.countdown = 3 * this.beatLength;
    this.lastBeat = 0;
    this.announceServe();
  }

  announceServe() {
    const { duel } = this.match;
    const serve = duel.server === 'player' ? 'duel.yourServe' : 'duel.rivalServe';
    if (duel.isMatchPoint) this.ui.message('duel.matchPoint', 'special');
    else this.ui.message(serve, duel.server === 'player' ? 'player' : 'bot');
  }

  /** Text and colour of the turn indicator. */
  duelStatus() {
    const { duel } = this.match;
    if (this.phase === 'rally') {
      return duel.turn === 'player'
        ? { text: t('duel.yourTurn'), side: 'player' }
        : { text: t('duel.wait'), side: 'bot' };
    }
    if (this.phase === 'serve') {
      if (duel.server === 'bot') return { text: t('duel.rivalServe'), side: 'bot' };
      return { text: t(this.countdown > 0 ? 'duel.yourServe' : 'duel.yourServeNow'), side: 'player' };
    }
    return { text: duel.lastReason ? t(duel.lastReason) : '', side: 'none' };
  }

  serveDuel() {
    const { ball, paddle } = this;
    const { duel } = this.match;
    const server = duel.server;
    ball.tempo = this.currentTempo();
    ball.direction = 'out';
    const targetX = server === 'player'
      ? clamp(ball.x * 0.4 + paddle.vx * 0.3 + randomBetween(-0.6, 0.6), -3, 3)
      : randomBetween(-1.8, 1.8);
    Physics.launch(ball, targetX, randomBetween(2.6, 3.2), CONFIG.physics.serveSpeed);
    this.phase = 'rally';
    duel.ballStruck(server, true, false);
    if (server === 'player') this.bot.notice(true);
    else this.bot.paddle.swing();
    this.audio.paddleHit(0.5);
  }

  /** Turn of the rival: the same collision test as the player's paddle. */
  checkBot() {
    const { ball, bot, match, effects } = this;
    const { z, zoneBack } = CONFIG.player;
    if (ball.direction !== 'in') return;
    const depth = ball.z - bot.paddle.planeZ;
    if (depth <= 0.4 && depth >= -0.4) {
      const contact = bot.paddle.sweep(ball, null, false);
      if (contact.inReach) {
        const shot = bot.chooseShot(this.paddle.x, contact);
        bot.paddle.swing();
        effects.impact(ball.x, ball.y, ball.z, '#ffd9a0', 8);
        this.releaseBall(bot.paddle, shot.x, shot.y, shot.speed);
        match.duel.ballStruck('bot', false, ball.isVolley);
        bot.forget();
        this.audio.paddleHit(0.6);
        return;
      }
    }
    if (ball.z <= z - zoneBack) this.loseRally('fault.rivalMissed');
  }

  loseDuelRally(reason, hitterAtFault) {
    const { duel } = this.match;
    const winner = duel.endRally(hitterAtFault, reason);
    const isPlayer = winner === 'player';
    this.phase = 'point';
    this.phaseTime = 1.3;
    if (duel.winner) {
      this.phase = 'ending';
      this.phaseTime = 1.8;
      this.ui.message(isPlayer ? 'duel.won' : 'duel.lost', 'special');
    } else {
      this.ui.message(isPlayer ? 'duel.yourPoint' : 'duel.rivalPoint', winner);
    }
    if (isPlayer) this.audio.cheer();
    else this.audio.lifeLost();
  }

  /* ----- Rally ----- */

  prepareServe(delay) {
    this.phase = 'serve';
    this.phaseTime = delay;
    this.trailTime = 0;
    this.match.streak = 0;
    this.touch = null;
    this.ball.reset();
    if (this.match.duel) {
      this.match.duel.startRally();
      this.bot.forget();
      if (this.match.duel.server === 'player') this.phaseTime = CONFIG.duel.serveTimeout;
      this.holdBall();
      this.ball.remember();
    }
  }

  /** Speed of the rally: grows with the level and has a fixed limit. */
  currentTempo() {
    const { mode, level, streak } = this.match;
    const rallyGain = mode.rallyGain || CONFIG.difficulty.rallyGain;
    const tempo = mode.tempo + (level - 1) * mode.tempoStep + streak * rallyGain;
    return Math.min(tempo, mode.tempoMax);
  }

  /** How far from the centre the ball may come back, in metres. */
  currentSpread() {
    const { mode, level } = this.match;
    return Math.min(mode.spreadX + (level - 1) * mode.spreadStep, CONFIG.player.reachX - 0.2);
  }

  get isAssisted() {
    return this.match.isDemo || this.match.mode.alwaysAssist || this.storage.data.assist;
  }

  serve() {
    const { ball } = this;
    if (this.match.duel) {
      this.serveDuel();
      return;
    }
    ball.tempo = this.currentTempo();
    ball.direction = 'out';
    Physics.launch(ball, randomBetween(-1.4, 1.4), randomBetween(2.6, 3.2), CONFIG.physics.serveSpeed);
    this.phase = 'rally';
    if (!this.match.isDemo) this.audio.paddleHit(0.5);
  }

  /** Applies the fronton rules to everything the ball touches. */
  onBallEvent(event) {
    const { ball, match, effects } = this;
    const audible = !match.isDemo;
    const strength = event.type === 'left' ? clamp(event.speed / 9, 0, 1) : 0;
    if (audible) {
      if (event.type === 'left') this.audio.sideWallHit(strength);
      else if (event.type === 'floor') this.audio.floorBounce();
      else if (event.type !== 'out') this.audio.wallHit();
    }
    if (event.type === 'left') effects.sideWallImpact(event.x, event.y, event.z, strength);
    else if (event.type === 'floor') effects.impact(event.x, 0.05, event.z, '#cfc8bd', 5);
    else if (event.type !== 'out') effects.impact(event.x, event.y, event.z - 0.1, '#bfe3cd', 9);

    if (this.phase !== 'rally') return; // the point is over: only for show

    switch (event.type) {
      case 'front':
        if (ball.direction !== 'out') break;
        if (match.duel) {
          match.duel.shotLanded();
          match.streak = match.duel.rally; // long rallies get a little faster
        } else if (ball.fromPlayer) {
          this.scoreReturn(event);
        }
        ball.direction = 'in';
        ball.floorBounces = 0;
        // Rough concrete: no two rebounds are identical.
        ball.vz *= 1 + randomBetween(-1, 1) * CONFIG.physics.wallVariation;
        if (Math.random() < Physics.deepChance(event.y)) Physics.makeDeep(ball);
        ball.arrival = Physics.guideReturn(ball, this.currentSpread());
        this.demoAim = null;
        if (match.duel && match.duel.turn === 'bot') this.bot.notice(false);
        break;
      case 'low':
        this.loseRally('fault.low');
        break;
      case 'out':
        // On its way back without touching the floor, the bad shot is to blame
        this.loseRally('fault.out', ball.direction === 'out' || ball.floorBounces === 0);
        break;
      case 'floor':
        ball.floorBounces++;
        if (ball.direction === 'out') this.loseRally('fault.floorFirst');
        else if (ball.floorBounces >= 2) this.loseRally('fault.doubleBounce');
        break;
      case 'left':
        // Always allowed, before or after the front wall and as often as it
        // happens. It is not a floor bounce and never ends the rally.
        ball.leftWallHits++;
        break;
      default:
        break;
    }
  }

  /** Can the ball be hit right now? Used by the rules and by the visual cue. */
  hitTest() {
    const { ball, paddle, camera } = this;
    // Never on the way to the front wall, and never outside the depth window
    if (this.phase !== 'rally' || ball.direction !== 'in') return { inZone: false, inReach: false };
    // In a match nobody can hit the ball twice in a row
    const { duel } = this.match;
    if (duel && duel.turn !== 'player') return { inZone: false, inReach: false };
    return paddle.sweep(ball, camera.follow, this.isAssisted);
  }

  checkPaddle(dt) {
    const { ball, paddle, match } = this;
    const { z, zoneBack } = CONFIG.player;
    if (match.duel && match.duel.turn === 'bot') {
      this.checkBot();
      return;
    }
    if (ball.direction !== 'in') return;

    const test = this.hitTest();
    const isClose = ball.z <= z + 0.45;
    // Beginner help: swing alone when the ball is close, or about to leave.
    if (this.isAssisted && !paddle.isSwinging && (test.inReach ? isClose : this.touch)) {
      paddle.cooldown = 0;
      paddle.swing();
    }
    if (paddle.isSwinging && test.inReach) {
      // An early swing waits for the ball to come closer, to meet it at the
      // blade. This contact is kept in case the ball leaves the blade before.
      this.touch = test;
      if (isClose || paddle.swingTime <= dt * 2) this.hitBall(test, !match.isDemo);
    } else if (paddle.isSwinging && this.touch) {
      this.hitBall(this.touch, !match.isDemo);
    } else {
      this.touch = this.isAssisted && test.inReach ? test : null;
    }

    if (ball.direction === 'in' && ball.z <= z - zoneBack) this.loseRally('fault.missed');
  }

  hitBall({ offsetX, offsetY }, audible) {
    const { ball, paddle, match, effects } = this;
    const { aim, physics, court, player } = CONFIG;
    const { power, error } = paddle.model.play;

    // Quality from 0 to 1: centred contact plus good timing
    const centred = 1 - Math.min(1, Math.hypot(offsetX, offsetY));
    const timing = 1 - Math.min(1, Math.abs(ball.z - player.z) / player.zoneFront);
    const quality = centred * 0.65 + timing * 0.35;
    ball.quality = quality;

    // Where on the wall will it go? Contact point + paddle movement + error
    const limit = aim.maxPaddleInfluence;
    const deviation = error * (1.2 - quality);
    const sideRange = offsetX < 0 ? aim.leftRange : aim.horizontalRange;
    // A target beyond the left wall is valid: the ball rebounds on its way.
    let targetX = ball.x * aim.keepSide + offsetX * sideRange +
      clamp(paddle.vx * aim.paddleSpeedX, -limit, limit) + randomBetween(-deviation, deviation);
    let targetY = aim.height + offsetY * aim.verticalRange +
      clamp(paddle.vy * aim.paddleSpeedY, -0.4, 0.4) + randomBetween(-deviation, deviation);
    if (this.isAssisted) {
      targetX = clamp(targetX, -court.width / 2 - 4, court.width / 2 - 0.5);
      targetY = clamp(targetY, court.redLine + 0.5, court.height - 1);
    }

    const isVolley = ball.floorBounces === 0;
    this.lastContact = { isVolley, place: `x ${offsetX.toFixed(2)} y ${offsetY.toFixed(2)} z ${(ball.z - player.z).toFixed(2)} m` };
    this.releaseBall(paddle, targetX, targetY, physics.ballSpeed * power * (0.95 + quality * 0.12));
    if (match.duel) {
      match.duel.ballStruck('player', false, isVolley);
      this.bot.notice(true);
    }

    effects.impact(ball.x, ball.y, ball.z, '#ffd9a0', quality > 0.7 ? 14 : 8);
    if (audible) {
      effects.shake(quality > 0.7 || power > 1.1 ? 5 * power : 1.5);
      this.audio.paddleHit(0.75 + quality * 0.25);
      if (ball.isVolley) this.ui.message('feedback.volley');
    }
  }

  /** The ball leaves a paddle towards the front wall (player or rival). */
  releaseBall(paddle, targetX, targetY, speed) {
    const { ball } = this;
    ball.isVolley = ball.floorBounces === 0;
    ball.direction = 'out';
    ball.floorBounces = 0;
    ball.leftWallHits = 0;
    ball.fromPlayer = true;
    ball.arrival = null;
    ball.tempo = this.currentTempo();
    this.touch = null;
    Physics.launch(ball, targetX, targetY, speed);
    paddle.contact();
  }

  /**
   * The player's shot reached the front wall above the red line: one point,
   * always. It cannot be counted twice, because right after this the ball is
   * on its way back ('in') and only balls on their way out get here.
   */
  scoreReturn(event) {
    const { match, ball, effects } = this;
    match.score++;
    match.streak++;
    match.longestRally = Math.max(match.longestRally, match.streak);
    // The difficulty depends on the returns, not on the score
    match.returns++;
    match.level = 1 + Math.floor(match.returns / CONFIG.difficulty.returnsPerLevel);
    if (match.isDemo) return;

    effects.number('+1', event.x, event.y + 0.5, event.z, CONFIG.colors.white);
    const isMilestone = CONFIG.streakMessages.includes(match.streak);
    if (isMilestone) this.audio.cheer();
    else this.audio.point();

    // Only words, never points. One message at a time, the most important first
    if (match.best > 0 && match.score > match.best && !match.recordAnnounced) {
      match.recordAnnounced = true;
      this.ui.message('feedback.newRecord', 'special');
    } else if (isMilestone) {
      this.ui.message('feedback.streak', 'special', { count: match.streak });
    } else if (ball.leftWallHits > 0) {
      this.ui.message('feedback.wallShot'); // left wall first, then a valid front wall
    } else if (ball.isVolley) {
      // The volley message is already on the screen since the paddle hit the ball
    } else if (ball.quality > 0.78) {
      this.ui.message('feedback.excellent');
    } else if (ball.quality > 0.62 && match.returns % 2 === 1) {
      this.ui.message('feedback.greatReturn');
    }
  }

  /**
   * Ends the rally. The first line is what guarantees that one mistake can
   * never cost two lives: after it, the phase is no longer 'rally'.
   * reason: key of translations.js.
   */
  loseRally(reason, hitterAtFault = this.ball.direction === 'out') {
    if (this.phase !== 'rally') return;
    const { match } = this;
    if (match.duel) {
      this.loseDuelRally(reason, hitterAtFault);
      return;
    }
    this.phase = 'point';
    this.phaseTime = match.mode.restart;
    if (match.isDemo) return;
    this.audio.lifeLost();
    this.ui.message(reason, 'bad');
    if (match.mode.lives !== null) {
      match.lives--;
      if (match.lives <= 0) this.phase = 'ending';
    }
  }

  toggleDebug() {
    this.debug = !this.debug;
    this.render(1); // also refreshes the picture while paused
  }

  /** Called by the mouse, the keyboard and the touch button. */
  requestSwing() {
    if (this.state !== 'playing' || this.countdown > 0) return;
    if (this.paddle.swing()) this.audio.swing();
    const { duel } = this.match;
    if (duel && this.phase === 'serve' && duel.server === 'player') this.serve();
  }

  /** Plays by itself behind the menus. */
  autopilot() {
    const { ball, paddle } = this;
    if (ball.direction === 'in' && ball.arrival) {
      if (!this.demoAim) this.demoAim = { x: randomBetween(-0.22, 0.22), y: randomBetween(-0.2, 0.12) };
      paddle.setTarget(
        lerp(paddle.targetX, ball.arrival.x + this.demoAim.x, 0.03),
        lerp(paddle.targetY, ball.arrival.y + this.demoAim.y, 0.03));
    } else {
      paddle.setTarget(lerp(paddle.targetX, 0.5, 0.008), lerp(paddle.targetY, 1.3, 0.008));
    }
  }

  /* ----- Drawing ----- */

  render(alpha) {
    const { ctx, camera, court, ball, paddle, effects } = this;
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    camera.x = lerp(paddle.prevX, paddle.x, alpha) * camera.follow;
    const position = ball.positionAt(alpha);
    const ballIsBehindWall = position.z > CONFIG.court.depth;

    ctx.save();
    if (effects.shakeAmount > 0) {
      ctx.translate(randomBetween(-1, 1) * effects.shakeAmount, randomBetween(-1, 1) * effects.shakeAmount);
    }
    // From the farthest thing to the nearest one
    court.drawBackground(ctx, camera);
    if (ballIsBehindWall) ball.draw(ctx, camera, position);
    court.draw(ctx, camera, this.state !== 'menu');
    ball.drawShadow(ctx, camera, position);
    effects.drawWallRings(ctx, camera);
    effects.drawParticles(ctx, camera);

    const ballIsInFront = position.z < CONFIG.player.z;
    // The rival is drawn before or after the ball, depending on who is closer
    const isBotTurn = this.bot && this.match.duel.turn === 'bot';
    const botIsBehindBall = this.bot && position.z < this.bot.z;
    if (botIsBehindBall) this.bot.draw(ctx, camera, alpha, isBotTurn);
    if (!ballIsBehindWall && !ballIsInFront) {
      ball.drawTrail(ctx, camera);
      ball.draw(ctx, camera, position);
    }
    if (this.bot && !botIsBehindBall) this.bot.draw(ctx, camera, alpha, isBotTurn);
    paddle.draw(ctx, camera, alpha, this.paddleOpacity(position));
    if (ballIsInFront && position.z > CONFIG.camera.z + 0.8) ball.draw(ctx, camera, position);
    if (!this.match.isDemo) this.drawHelpers(position);
    if (this.debug && !this.match.isDemo) this.drawDebug();
    court.drawVignette(ctx, camera);
    effects.drawNumbers(ctx, camera);
    ctx.restore();
  }

  /** The paddle turns see-through when it would hide the incoming ball. */
  paddleOpacity(position) {
    if (this.paddle.animation < 1 || this.phase !== 'rally') return 1;
    const { camera, paddle } = this;
    const ballScreen = camera.project(position.x, position.y, position.z);
    const paddleScreen = camera.project(paddle.x, paddle.y, CONFIG.player.z);
    const distance = Math.hypot(ballScreen.x - paddleScreen.x, ballScreen.y - paddleScreen.y);
    const size = CONFIG.player.bladeSize * paddleScreen.scale * 1.5;
    return distance < size ? 0.45 : 1;
  }

  /** Ring around the ball (green = in the hitting zone; bold = on the blade) and arrival point for beginners. */
  drawHelpers(position) {
    const { ball, camera, ctx } = this;
    if (this.phase !== 'rally' || ball.direction !== 'in') return;
    if (this.match.duel && this.match.duel.turn !== 'player') return;
    const { z, zoneFront } = CONFIG.player;

    if (this.isAssisted && ball.arrival && ball.z > z) {
      const target = camera.project(ball.arrival.x, ball.arrival.y, z);
      const radius = CONFIG.player.bladeSize * target.scale * 0.8;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 3;
      ctx.setLineDash([9, 8]);
      ctx.beginPath();
      ctx.arc(clamp(target.x, 24, camera.width - 24), target.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const distance = ball.z - (z + zoneFront);
    if (distance > 4.5) return;
    const { inZone, inReach } = this.hitTest();
    const screen = camera.project(position.x, position.y, position.z);
    const gap = inZone ? 7 : 8 + Math.max(0, distance) * 11; // closes in as it arrives
    ctx.strokeStyle = inZone ? CONFIG.colors.hittable : CONFIG.colors.orange;
    ctx.globalAlpha = inZone && !inReach ? 0.7 : 1;
    ctx.lineWidth = inReach ? 7 : 3;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, ball.radiusOnScreen(screen) + gap, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** F3: shows the shapes used by the collisions, on top of the game. */
  drawDebug() {
    const { ctx, camera, ball, paddle } = this;
    const { z, zoneFront, zoneBack, reachX, maxY } = CONFIG.player;
    const test = this.hitTest();
    camera.x = paddle.x * camera.follow; // exact physics position

    // Hitting zone: the two limits and the plane of the paddle
    ctx.lineWidth = 1.5;
    for (const [depth, color] of [[z + zoneFront, '#4dd2ff'], [z, '#ffffff'], [z - zoneBack, '#ff6ad5']]) {
      const a = camera.project(-reachX, maxY, depth);
      const b = camera.project(reachX, 0, depth);
      ctx.strokeStyle = color;
      ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    }

    // Blade: exact outline (white) and with the tolerance (yellow or green)
    const pose = paddle.pose();
    const centre = camera.project(pose.x, pose.y, pose.z);
    const outline = (points, color) => {
      ctx.save();
      ctx.translate(centre.x, centre.y);
      ctx.rotate(pose.angle);
      ctx.scale(pose.size * centre.scale * pose.squeeze, pose.size * centre.scale);
      ctx.beginPath();
      points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.restore();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    };
    outline(PaddleArt.outline(), '#ffffff');
    outline(paddle.hitShape(this.isAssisted), test.inReach ? CONFIG.colors.hittable : '#ffe14d');

    // Collision radius of the ball
    const screen = camera.project(ball.x, ball.y, ball.z);
    ctx.strokeStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, CONFIG.physics.ballRadius * screen.scale, 0, Math.PI * 2);
    ctx.stroke();

    const place = (point) => `x ${point.x.toFixed(2)}  y ${point.y.toFixed(2)}  z ${point.z.toFixed(2)}`;
    const yesNo = (value) => t(value ? 'debug.yes' : 'debug.no');
    const hit = this.lastContact;
    const lines = [
      t('debug.depth', { depth: (ball.z - z).toFixed(2), from: zoneFront, to: zoneBack }),
      t('debug.ball', { place: place(ball) }),
      t('debug.paddle', { place: place(pose) }),
      t('debug.contact', { zone: yesNo(test.inZone), reach: yesNo(test.inReach) }),
      t('debug.swing', { time: Math.round(paddle.swingTime * 1000), bounces: ball.floorBounces }),
      t('debug.last', { hit: hit ? `${t(hit.isVolley ? 'debug.volley' : 'debug.bounce')} ${hit.place}` : '-' })
    ];
    const top = camera.height - lines.length * 18 - 22;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(10, top, 310, lines.length * 18 + 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = '13px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    lines.forEach((line, index) => ctx.fillText(line, 18, top + 8 + index * 18, 296));
  }
}

/* The game starts here. Type "frontonGame" in the browser console to explore. */
window.frontonGame = new Game();
