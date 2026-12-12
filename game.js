/* ==========================================================================
   FRONTON RACKET CHALLENGE
   Vanilla JavaScript + Canvas 2D. No libraries, no build step.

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
    14. Game            rules and main loop; connects everything above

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
    paddlesMessage: 'Hola, estuve jugando Fronton Racket Challenge y me gustaría conocer más sobre las paletas.',
    learnMessage: 'Hola, me interesa aprender a jugar al frontón en Montevideo. ¿Cómo puedo participar?',
    // {score} is replaced with the player's points
    shareMessage: '¡Conseguí {score} puntos en Fronton Racket Challenge!\n¿Podés superar mi récord? 🏓'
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
    sideWallBounce: 0.85,
    floorBounce: 0.76,
    floorFriction: 0.95
  },

  // ---- Aiming: how the contact point changes the shot ----
  aim: {
    height: 2.7,            // target height on the wall for a centred hit
    verticalRange: 1.9,     // extra height from hitting with the top/bottom
    horizontalRange: 2.9,   // extra side angle from hitting with the sides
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
    bladeSize: 0.36,        // half the width of the drawn blade, in metres
    hitRadius: 0.62,        // effective hitting area (bigger = easier)
    zoneFront: 1.2,         // the hitting zone starts this far in front...
    zoneBack: 0.7,          // ...and ends this far behind the paddle
    swingWindow: 0.24,      // seconds a swing stays "active"
    swingCooldown: 0.36,
    swingAnimation: 0.32,
    assistRadius: 1.2       // hitting-area multiplier with beginner help
  },

  // ---- Scoring ----
  scoring: {
    validReturn: 10,
    volley: 5,
    streakEvery: 5,         // a streak bonus every 5 returns in a row...
    streakBonusStep: 5,     // ...worth 5, then 10, then 15 points...
    streakBonusMax: 30      // ...up to this maximum
  },

  // ---- Difficulty ----
  difficulty: {
    returnsPerLevel: 5,
    rallyGain: 0.006        // small acceleration with every hit of a rally
  },

  /* ---- Game modes ----
     tempo       overall speed (1 = normal)
     tempoStep   speed added per level
     tempoMax    speed limit, so the game always stays playable
     spreadX     how far from the centre the ball may come back (metres)
     spreadStep  metres added to spreadX per level
     lives       null = unlimited;  duration: null = no clock            */
  modes: {
    training: {
      name: 'Entrenamiento',
      description: 'Vidas ilimitadas, pelota lenta y golpe automático.',
      lives: null, duration: null, alwaysAssist: true,
      tempo: 0.74, tempoStep: 0.015, tempoMax: 0.9, spreadX: 2.0, spreadStep: 0
    },
    challenge: {
      name: 'Desafío de 60 segundos',
      description: 'Sumá todo lo que puedas. Si errás, la pelota vuelve a salir.',
      lives: null, duration: 60, alwaysAssist: false,
      tempo: 1.0, tempoStep: 0.04, tempoMax: 1.5, spreadX: 2.4, spreadStep: 0.05
    },
    survival: {
      name: 'Supervivencia',
      description: 'Tres vidas y una pelota cada vez más rápida.',
      lives: 3, duration: null, alwaysAssist: false,
      tempo: 0.92, tempoStep: 0.055, tempoMax: 1.85, spreadX: 2.4, spreadStep: 0.08
    }
  },

  /* ---- Paddle models ----
     stats  = what the player sees (0-100). Fictional values.
     play   = what really changes in the game:
       power     ball speed multiplier
       radius    hitting-area multiplier
       error     random deviation of every shot, in metres
       follow    how quickly the paddle reaches your finger or mouse
       streak    multiplier for the streak bonus
     art    = 'classic' | 'fire' | 'control' (drawing used without a photo)
     image  = null, or the path of a transparent PNG, e.g. 'img/classic.png'
              See the README to adjust imageScale, imageX and imageY.       */
  paddles: [
    {
      id: 'classic', name: 'CLASSIC',
      description: 'Potencia y control en equilibrio. Madera natural.',
      stats: { power: 70, control: 70, agility: 75 },
      play: { power: 1.0, radius: 1.0, blade: 1.0, error: 0.3, follow: 24, streak: 1 },
      art: 'classic', image: null, imageScale: 1, imageX: 0, imageY: 0
    },
    {
      id: 'fire', name: 'FIRE',
      description: 'Tiros más veloces y 50% más de bono por racha, con menos precisión.',
      stats: { power: 95, control: 50, agility: 85 },
      play: { power: 1.14, radius: 0.92, blade: 0.97, error: 0.6, follow: 30, streak: 1.5 },
      art: 'fire', image: null, imageScale: 1, imageX: 0, imageY: 0
    },
    {
      id: 'control', name: 'CONTROL',
      description: 'Zona de golpe más grande y tiros precisos, con menos potencia.',
      stats: { power: 50, control: 95, agility: 60 },
      play: { power: 0.88, radius: 1.22, blade: 1.16, error: 0.12, follow: 18, streak: 1 },
      art: 'control', image: null, imageScale: 1, imageX: 0, imageY: 0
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

  storageKey: 'fronton-racket-challenge'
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
    this.data = this.sanitize(this.read());
  }

  read() {
    try {
      return JSON.parse(window.localStorage.getItem(CONFIG.storageKey)) || {};
    } catch (error) {
      return {};
    }
  }

  /** Rebuilds the data field by field; anything invalid gets its default. */
  sanitize(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const number = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
    const records = {};
    for (const mode of Object.keys(CONFIG.modes)) {
      records[mode] = number(source.records && source.records[mode]);
    }
    const paddleExists = CONFIG.paddles.some((paddle) => paddle.id === source.paddle);
    return {
      records,
      longestRally: number(source.longestRally),
      gamesPlayed: number(source.gamesPlayed),
      paddle: paddleExists ? source.paddle : CONFIG.paddles[0].id,
      sound: typeof source.sound === 'boolean' ? source.sound : true,
      assist: typeof source.assist === 'boolean' ? source.assist : false
    };
  }

  save() {
    try {
      window.localStorage.setItem(CONFIG.storageKey, JSON.stringify(this.data));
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
      if (this.context.state !== 'running') this.context.resume().catch(() => {});
    } catch (error) {
      this.context = null; // No audio available: the game simply stays silent.
    }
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
    return this.enabled && this.context && this.context.state === 'running';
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

  floorBounce() {
    this.burst(300, 0.06, { type: 'lowpass', volume: 0.35 });
    this.tone(220, 120, 0.07, { volume: 0.25 });
  }

  point() { this.tone(880, 990, 0.1, { type: 'triangle', volume: 0.1 }); }
  bonus() { this.melody([784, 988, 1319], 0.07, { duration: 0.16, type: 'triangle', volume: 0.16 }); }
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

    // --- Front wall. We check whether the PATH crossed the wall, not only the
    // final position, so a fast ball can never go through it. ---
    const wallZ = court.depth - radius;
    if (ball.vz > 0 && startZ <= wallZ && ball.z >= wallZ) {
      const t = (wallZ - startZ) / (ball.z - startZ);
      const hitX = lerp(startX, ball.x, t);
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

    // --- Left wall ---
    const leftX = -court.width / 2 + radius;
    if (ball.vx < 0 && ball.x <= leftX && ball.y < court.height && ball.z < court.depth) {
      ball.x = leftX + (leftX - ball.x) * physics.sideWallBounce;
      ball.vx *= -physics.sideWallBounce;
      ball.vz *= 0.97;
      events.push({ type: 'left', x: -court.width / 2, y: ball.y, z: ball.z });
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
    let time = 0;
    while (ghost.z > CONFIG.player.z && time < 4) {
      for (const event of Physics.step(ghost, step)) {
        if (event.type === 'floor') bounces++;
      }
      time += step;
    }
    return { x: ghost.x, y: ghost.y, time, bounces };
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
    for (let i = 0; i < 4; i++) {
      const arrival = Physics.predict(ball);
      const wanted = clamp(arrival.x, -spreadX, spreadX);
      if (Math.abs(wanted - arrival.x) < 0.05) break;
      ball.vx += (wanted - arrival.x) / arrival.time;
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
  UNIT: 150,                 // sprite pixels for half a blade width
  WIDTH: 2.8, HEIGHT: 4.5,   // sprite size, in those units
  CENTER_X: 1.4, CENTER_Y: 1.55, // where the blade centre is
  cache: new Map(),
  photos: new Map(),

  /** Starts loading the optional PNG photos. Missing files are not fatal. */
  loadPhotos(onReady) {
    for (const model of CONFIG.paddles) {
      if (!model.image) continue;
      const photo = new Image();
      photo.onload = () => {
        this.photos.set(model.id, photo);
        this.cache.delete(model.id);
        onReady();
      };
      photo.onerror = () => console.warn(`No se pudo cargar ${model.image}; se usa el dibujo.`);
      photo.src = model.image;
    }
  },

  get(model) {
    if (!this.cache.has(model.id)) this.cache.set(model.id, this.create(model));
    return this.cache.get(model.id);
  },

  create(model) {
    const canvas = createCanvas(this.WIDTH * this.UNIT, this.HEIGHT * this.UNIT);
    const ctx = canvas.getContext('2d');
    const photo = this.photos.get(model.id);
    if (photo) {
      // Fit the photo inside the sprite, then apply the manual adjustments.
      const fit = Math.min(canvas.width / photo.width, canvas.height / photo.height) * model.imageScale;
      const width = photo.width * fit;
      const height = photo.height * fit;
      ctx.drawImage(photo,
        (canvas.width - width) / 2 + model.imageX,
        (canvas.height - height) / 2 + model.imageY, width, height);
      return canvas;
    }
    ctx.scale(this.UNIT, this.UNIT);
    ctx.translate(this.CENTER_X, this.CENTER_Y);
    this.paint(ctx, model.art);
    return canvas;
  },

  /** Outline of the blade. Half its width is 1 unit. */
  bladePath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-0.24, 1.5);
    ctx.bezierCurveTo(-0.3, 1.15, -1, 0.85, -1, -0.08);
    ctx.bezierCurveTo(-1, -0.88, -0.58, -1.3, 0, -1.3);
    ctx.bezierCurveTo(0.58, -1.3, 1, -0.88, 1, -0.08);
    ctx.bezierCurveTo(1, 0.85, 0.3, 1.15, 0.24, 1.5);
    ctx.closePath();
  },

  paint(ctx, art) {
    const isFire = art === 'fire';
    const isControl = art === 'control';
    const random = seededRandom(isFire ? 7 : isControl ? 21 : 3);

    // --- Thickness: the same outline, darker and slightly displaced ---
    ctx.save();
    ctx.translate(0.07, 0.05);
    this.bladePath(ctx);
    ctx.fillStyle = isFire ? '#3b1c08' : '#7a4c20';
    ctx.fill();
    ctx.restore();

    // --- Blade, with everything else clipped to its outline ---
    ctx.save();
    this.bladePath(ctx);
    ctx.clip();
    const base = ctx.createLinearGradient(-1, -1.3, 1, 1.4);
    if (isFire) {
      base.addColorStop(0, '#34302c');
      base.addColorStop(1, '#141211');
    } else {
      base.addColorStop(0, isControl ? '#d8a86c' : '#f0c88e');
      base.addColorStop(0.55, isControl ? '#bf8748' : '#dba662');
      base.addColorStop(1, isControl ? '#96622d' : '#b87d3c');
    }
    ctx.fillStyle = base;
    ctx.fillRect(-1.1, -1.4, 2.2, 3);

    // Wood grain: long, slightly wavy vertical lines
    for (let i = 0; i < 46; i++) {
      const x = -1.05 + (i / 45) * 2.1 + (random() - 0.5) * 0.05;
      const bend = (random() - 0.5) * 0.16;
      ctx.strokeStyle = isFire
        ? `rgba(255, 190, 120, ${0.03 + random() * 0.06})`
        : `rgba(92, 50, 14, ${0.08 + random() * 0.2})`;
      ctx.lineWidth = 0.008 + random() * 0.018;
      ctx.beginPath();
      ctx.moveTo(x, -1.4);
      ctx.bezierCurveTo(x + bend, -0.5, x - bend, 0.5, x + bend * 0.5, 1.6);
      ctx.stroke();
    }
    // Growth rings around one off-centre knot
    if (!isFire) {
      for (let i = 1; i < 7; i++) {
        ctx.strokeStyle = `rgba(92, 50, 14, ${0.2 - i * 0.022})`;
        ctx.lineWidth = 0.014;
        ctx.beginPath();
        ctx.ellipse(0.5, -0.72, i * 0.035, i * 0.12, 0.05, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (isFire) this.paintFlames(ctx);
    if (isControl) {
      // Dark edge band and two inlaid strips
      this.bladePath(ctx);
      ctx.strokeStyle = '#2a1a10';
      ctx.lineWidth = 0.26;
      ctx.stroke();
      ctx.fillStyle = '#2a1a10';
      ctx.fillRect(-0.5, -1.4, 0.07, 3);
      ctx.fillRect(0.43, -1.4, 0.07, 3);
    }

    // Soft light from the upper left
    const shine = ctx.createRadialGradient(-0.45, -0.7, 0.05, -0.3, -0.5, 1.5);
    shine.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    shine.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
    shine.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
    ctx.fillStyle = shine;
    ctx.fillRect(-1.1, -1.4, 2.2, 3);
    ctx.restore();

    this.bladePath(ctx);
    ctx.strokeStyle = isFire ? '#ff8a2a' : '#6b4019';
    ctx.lineWidth = 0.035;
    ctx.stroke();

    // --- FR brand ---
    const ink = isFire ? '#ffffff' : '#2b1a0d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    ctx.font = `900 0.74px ${FONT_DISPLAY}`;
    ctx.fillText('FR', 0, -0.2);
    ctx.font = `700 0.135px ${FONT_DISPLAY}`;
    ctx.fillText('FRONTON RACKET', 0, 0.26);

    this.paintHandle(ctx, isFire);
  },

  paintFlames(ctx) {
    // Three layers, from the back (dark orange) to the front (yellow)
    const layers = [
      { color: '#d63a00', height: 1 },
      { color: '#ff6b00', height: 0.72 },
      { color: '#ffb52e', height: 0.42 }
    ];
    const tips = [0.9, 1.5, 1.05, 1.75, 1.2, 1.6, 0.95]; // height of each tongue
    for (const layer of layers) {
      const step = 2.2 / tips.length;
      ctx.fillStyle = layer.color;
      ctx.beginPath();
      ctx.moveTo(-1.1, 1.6);
      ctx.lineTo(-1.1, 0.75);
      tips.forEach((tip, index) => {
        const left = -1.1 + index * step;
        const top = 1.05 - tip * layer.height;
        ctx.bezierCurveTo(left + step * 0.05, lerp(0.75, top, 0.5), left + step * 0.75, lerp(0.75, top, 0.6), left + step * 0.45, top);
        ctx.bezierCurveTo(left + step * 1.15, lerp(0.75, top, 0.6), left + step * 0.75, lerp(0.75, top, 0.2), left + step, 0.75);
      });
      ctx.lineTo(1.1, 1.6);
      ctx.closePath();
      ctx.fill();
    }
  },

  paintHandle(ctx, isFire) {
    const top = 1.36, bottom = 2.72, half = 0.225;
    const grip = ctx.createLinearGradient(-half, 0, half, 0);
    grip.addColorStop(0, '#2d2a28');
    grip.addColorStop(0.35, '#4a4643');
    grip.addColorStop(1, '#0d0c0c');
    ctx.save();
    ctx.beginPath();
    ctx.rect(-half, top, half * 2, bottom - top);
    ctx.fillStyle = grip;
    ctx.fill();
    ctx.clip();
    // Diagonal grip tape
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.lineWidth = 0.03;
    for (let y = top - 0.2; y < bottom + 0.3; y += 0.17) {
      ctx.beginPath();
      ctx.moveTo(-half, y + 0.16);
      ctx.lineTo(half, y);
      ctx.stroke();
    }
    ctx.restore();
    // Orange ring and butt cap
    ctx.fillStyle = isFire ? '#ffb52e' : CONFIG.colors.orange;
    ctx.fillRect(-half - 0.02, top - 0.04, half * 2 + 0.04, 0.09);
    ctx.fillStyle = '#1a1817';
    ctx.beginPath();
    ctx.ellipse(0, bottom, half + 0.05, 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
};

class Paddle {
  constructor(model) {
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
    this.animation = 1;   // swing drawing progress: 0 = start, 1 = finished
  }

  get isSwinging() { return this.swingTime > 0; }

  setTarget(x, y) {
    const { reachX, minY, maxY } = CONFIG.player;
    this.targetX = clamp(x, -reachX, reachX);
    this.targetY = clamp(y, minY, maxY);
  }

  /** Starts a swing. Returns false while the previous one is recovering. */
  swing() {
    if (this.cooldown > 0) return false;
    this.swingTime = CONFIG.player.swingWindow;
    this.cooldown = CONFIG.player.swingCooldown;
    this.animation = 0;
    return true;
  }

  /** The ball was hit: close the swing so that it counts only once. */
  contact() {
    this.swingTime = 0;
    this.cooldown = 0.12;
    this.animation = Math.max(this.animation, 0.35);
  }

  /** Effective hitting radius in metres, always larger than the drawing. */
  hitRadius(assisted) {
    const { hitRadius, assistRadius } = CONFIG.player;
    return hitRadius * this.model.play.radius * (assisted ? assistRadius : 1);
  }

  update(dt) {
    this.prevX = this.x;
    this.prevY = this.y;
    // Exponential smoothing: covers a fixed share of the distance per second.
    const amount = 1 - Math.exp(-this.model.play.follow * dt);
    this.x += (this.targetX - this.x) * amount;
    this.y += (this.targetY - this.y) * amount;
    // Smoothed velocity, used for aiming and for leaning the drawing
    const smooth = 1 - Math.exp(-16 * dt);
    this.vx += ((this.x - this.prevX) / dt - this.vx) * smooth;
    this.vy += ((this.y - this.prevY) / dt - this.vy) * smooth;
    this.lean += (clamp(this.vx * 0.035, -0.3, 0.3) - this.lean) * smooth;

    this.swingTime = Math.max(0, this.swingTime - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.animation = Math.min(1, this.animation + dt / CONFIG.player.swingAnimation);
  }

  draw(ctx, camera, alpha, opacity) {
    const x = lerp(this.prevX, this.x, alpha);
    const y = lerp(this.prevY, this.y, alpha);
    const swing = Math.sin(this.animation * Math.PI); // 0 -> 1 -> 0
    const screen = camera.project(x, y, CONFIG.player.z + swing * 0.5);
    const size = CONFIG.player.bladeSize * this.model.play.blade * screen.scale;
    const scale = size / PaddleArt.UNIT;

    // Soft shadow on the floor
    const ground = camera.project(x, 0, CONFIG.player.z + 0.7);
    ctx.fillStyle = `rgba(0, 0, 0, ${clamp(0.42 - y * 0.08, 0.14, 0.42)})`;
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, size * (1 + y * 0.12), size * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    const sprite = PaddleArt.get(this.model);
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.translate(screen.x, screen.y);
    ctx.rotate(-0.42 + this.lean + swing * 0.75);
    ctx.scale(scale * (1 - swing * 0.2), scale); // narrower = turning in 3D
    ctx.drawImage(sprite, -PaddleArt.CENTER_X * PaddleArt.UNIT, -PaddleArt.CENTER_Y * PaddleArt.UNIT);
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
    this.frontTexture = this.createFrontWall(true);
    this.plainTexture = this.createFrontWall(false); // used behind the menus
    this.sideTexture = this.createSideWall();
    this.floorTexture = this.createFloor();
    this.sky = null;
    this.vignette = null;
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
      ctx.fillText('Paletas artesanales · Montevideo, Uruguay', w / 2, h * 0.49, w * 0.8);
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
  constructor() { this.clear(); }

  clear() {
    this.particles = [];
    this.numbers = [];
    this.shakeAmount = 0;
  }

  impact(x, y, z, color, count) {
    const total = prefersReducedMotion() ? Math.ceil(count / 3) : count;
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
    for (const n of this.numbers) n.age += dt;
    this.numbers = this.numbers.filter((n) => n.age < 1);
    this.shakeAmount *= Math.exp(-11 * dt);
    if (this.shakeAmount < 0.1) this.shakeAmount = 0;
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
    if (this.drag) {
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
    // Touch is RELATIVE: the paddle moves as much as the finger does, so the
    // finger never has to cover the ball.
    const { camera, paddle } = this.game;
    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.distance += Math.hypot(dx, dy);
    const sensitivity = 1.25;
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

  moveToPointer(event) {
    const rect = this.canvas.getBoundingClientRect();
    const point = this.game.camera.screenToPaddle(event.clientX - rect.left, event.clientY - rect.top);
    this.game.paddle.setTarget(point.x, point.y);
  }

  onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { game } = this;
    game.audio.unlock();

    if (event.code === 'KeyM' && !event.repeat) game.toggleSound();
    if ((event.code === 'KeyP' || event.code === 'Escape') && !event.repeat) {
      if (game.state === 'playing') game.pause();
      else if (game.state === 'paused') game.resume();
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
    return CONFIG.brand.shareMessage.replace('{score}', result.score);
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
    ctx.translate(815, 520);
    ctx.rotate(0.24);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetX = 20;
    ctx.shadowOffsetY = 26;
    const zoom = 1.24;
    ctx.drawImage(PaddleArt.get(result.paddle),
      -PaddleArt.CENTER_X * PaddleArt.UNIT * zoom, -PaddleArt.CENTER_Y * PaddleArt.UNIT * zoom,
      PaddleArt.WIDTH * PaddleArt.UNIT * zoom, PaddleArt.HEIGHT * PaddleArt.UNIT * zoom);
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
    write(String(result.score), 62, 600, 290, 900, colors.white, 500);
    write('puntos', 74, 672, 60, 600, colors.white);
    write(result.modeName, 74, 790, 44, 700, colors.white, 480);
    write(`Paleta ${result.paddle.name}`, 74, 848, 40, 500, '#e6dccb', 480);
    write(`Peloteo más largo: ${result.longestRally}`, 74, 904, 40, 500, '#e6dccb', 480);
    write('¿Podés superar mi récord?', 70, 1152, 78, 850, colors.white, 940);
    write('Del juego virtual a la cancha real.', 72, 1218, 40, 500, '#d9a566', 940);
    write(CONFIG.brand.website.replace('https://', ''), 72, 1286, 38, 700, colors.orange, 940);
    return canvas;
  }

  /** Returns true when the image was generated and the download started. */
  static async downloadScorecard(result) {
    try {
      const canvas = ShareManager.createScorecard(result);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) return false;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `fronton-racket-${result.score}-puntos.png`;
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
      timeBox: $('#hudTimeBox'), livesBox: $('#hudLivesBox'),
      assist: $('#assistToggle'), shareStatus: $('#shareStatus'), shareText: $('#shareText')
    };
    this.buildPromos();
    this.buildModes();
    this.buildPaddles();
    this.buildScoringRules();
    this.setupLinks();

    // One listener handles every button that has a data-action attribute.
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (button) this.onAction(button);
    });
    this.elements.assist.checked = game.storage.data.assist;
    this.elements.assist.addEventListener('change', (event) => {
      game.storage.set('assist', event.target.checked);
    });
    this.updateSound(game.storage.data.sound);
  }

  onAction(button) {
    const { game } = this;
    const actions = {
      open: () => this.show(button.dataset.target),
      mode: () => game.startMatch(button.dataset.mode),
      paddle: () => game.selectPaddle(button.dataset.paddle),
      pause: () => game.pause(),
      resume: () => game.resume(),
      restart: () => game.startMatch(game.modeId),
      finish: () => game.finishMatch(),
      quit: () => game.quitToMenu(),
      sound: () => game.toggleSound(),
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

  buildPromos() {
    const template = $('#promoTemplate');
    document.querySelectorAll('[data-promo]').forEach((slot) => {
      slot.appendChild(template.content.cloneNode(true));
    });
  }

  setupLinks() {
    const { website, paddlesMessage, learnMessage } = CONFIG.brand;
    const links = {
      website,
      whatsappPaddles: ShareManager.whatsappLink(paddlesMessage),
      whatsappLearn: ShareManager.whatsappLink(learnMessage)
    };
    document.querySelectorAll('[data-link]').forEach((anchor) => {
      anchor.href = links[anchor.dataset.link];
      anchor.target = '_blank';
      anchor.rel = 'noopener';
    });
  }

  buildModes() {
    const list = $('#modeList');
    for (const [id, mode] of Object.entries(CONFIG.modes)) {
      const card = this.make('button', 'mode-card');
      card.type = 'button';
      card.dataset.action = 'mode';
      card.dataset.mode = id;
      const best = this.make('span', 'mode-best', 'Récord');
      best.appendChild(this.make('strong', '', '0'));
      card.append(this.make('b', '', mode.name), this.make('small', '', mode.description), best);
      list.appendChild(card);
    }
    list.firstElementChild.dataset.primary = '';
  }

  buildPaddles() {
    const list = $('#paddleList');
    const labels = { power: 'Potencia', control: 'Control', agility: 'Maniobrabilidad' };
    for (const model of CONFIG.paddles) {
      const card = this.make('button', 'paddle-card');
      card.type = 'button';
      card.dataset.action = 'paddle';
      card.dataset.paddle = model.id;
      const name = this.make('span', 'paddle-name', model.name);
      name.appendChild(this.make('i', '', 'Elegida'));
      const bars = this.make('span', 'stat-bars');
      for (const [key, label] of Object.entries(labels)) {
        const bar = this.make('span', 'stat-bar');
        const track = this.make('i');
        track.style.setProperty('--value', `${model.stats[key]}%`);
        bar.append(this.make('span', '', label), this.make('span', '', model.stats[key]), track);
        bars.appendChild(bar);
      }
      const preview = createCanvas(320, 420);
      preview.setAttribute('aria-hidden', 'true');
      card.append(preview, name, this.make('span', 'paddle-desc', model.description), bars);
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
      const zoom = 0.6 * model.play.blade;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(120, 142);
      ctx.rotate(-0.5);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetX = 8;
      ctx.shadowOffsetY = 12;
      ctx.scale(zoom, zoom);
      ctx.drawImage(PaddleArt.get(model), -PaddleArt.CENTER_X * PaddleArt.UNIT, -PaddleArt.CENTER_Y * PaddleArt.UNIT);
      ctx.restore();
    });
  }

  buildScoringRules() {
    const { validReturn, volley, streakEvery, streakBonusStep, streakBonusMax } = CONFIG.scoring;
    const rules = [
      `${validReturn} puntos por cada devolución válida.`,
      `${volley} puntos más si le pegás de volea.`,
      `Cada ${streakEvery} golpes seguidos, un bono que empieza en ${streakBonusStep} y sube hasta ${streakBonusMax}.`,
      `Cada ${CONFIG.difficulty.returnsPerLevel} devoluciones subís de nivel y la pelota va más rápido.`
    ];
    rules.forEach((rule) => $('#scoringRules').appendChild(this.make('li', '', rule)));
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
    if (name === 'records') this.updateRecords();
    if (document.activeElement) document.activeElement.blur();
    if (!this.currentScreen) return;

    this.currentScreen.scrollTop = 0;
    if (name === 'over') {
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
      $('strong', card).textContent = this.game.storage.data.records[card.dataset.mode];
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
    const { records, longestRally, gamesPlayed } = this.game.storage.data;
    this.fillList($('#recordsList'), [
      ...Object.entries(CONFIG.modes).map(([id, mode]) => [mode.name, records[id]]),
      ['Peloteo más largo', longestRally],
      ['Partidas jugadas', gamesPlayed]
    ]);
  }

  showResult(result) {
    $('#overTitle').textContent = result.mode.duration ? '¡Tiempo!' : 'Fin del partido';
    $('#overScore').textContent = result.score;
    $('#newRecord').hidden = !result.isRecord;
    this.fillList($('#overStats'), [
      ['Mejor puntaje', result.best],
      ['Peloteo más largo', result.longestRally],
      ['Devoluciones válidas', result.returns],
      ['Modo', result.modeName],
      ['Paleta', result.paddle.name]
    ]);
    this.elements.shareStatus.textContent = '';
    this.elements.shareText.hidden = true;
    this.show('over');
  }

  /* ----- Sharing ----- */

  async share() {
    const result = this.game.lastResult;
    const outcome = await ShareManager.share(result);
    const messages = {
      shared: '¡Gracias por compartir!',
      copied: 'Texto copiado. Pegalo donde quieras compartirlo.',
      manual: 'No se pudo copiar solo. Copiá este texto:',
      cancelled: ''
    };
    this.elements.shareStatus.textContent = messages[outcome];
    this.elements.shareText.hidden = outcome !== 'manual';
    if (outcome === 'manual') {
      this.elements.shareText.value = `${ShareManager.text(result)}\n${window.location.href}`;
      this.elements.shareText.select();
    }
  }

  async downloadCard() {
    const done = await ShareManager.downloadScorecard(this.game.lastResult);
    this.elements.shareStatus.textContent = done
      ? 'Imagen descargada.'
      : 'No se pudo crear la imagen en este navegador.';
  }

  /* ----- In-game information ----- */

  updateSound(enabled) {
    document.body.classList.toggle('is-muted', !enabled);
    document.querySelectorAll('[data-sound-label]').forEach((button) => {
      button.textContent = enabled ? 'Sonido: activado' : 'Sonido: silenciado';
    });
    document.querySelectorAll('.icon-btn[data-action="sound"]').forEach((button) => {
      button.setAttribute('aria-label', enabled ? 'Silenciar sonido' : 'Activar sonido');
    });
  }

  setPlaying(isPlaying, mode) {
    document.body.classList.toggle('is-playing', isPlaying);
    this.elements.hud.hidden = !isPlaying;
    if (mode) {
      this.elements.timeBox.hidden = !mode.duration;
      this.elements.livesBox.hidden = Boolean(mode.duration);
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

  updateHud(match) {
    this.setText('hudScore', match.score);
    this.setText('hudLevel', match.level);
    this.setText('hudStreak', match.streak);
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
      box.setAttribute('aria-label', 'Ilimitadas');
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

  message(text, kind = '') {
    const { message } = this.elements;
    message.textContent = text;
    message.className = `message ${kind ? `is-${kind}` : ''}`;
    this.animate(message, 'flash');
  }

  clearMessage() {
    this.elements.message.textContent = '';
    this.elements.message.className = 'message';
  }
}

/* ==========================================================================
   14. GAME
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
    this.lastResult = null;
    this.frameId = 0;
    this.accumulator = 0;
    this.lastTime = 0;

    this.ui = new UIManager(this);
    this.input = new InputManager(this, this.canvas, $('#swingBtn'));
    PaddleArt.loadPhotos(() => this.ui.drawPaddlePreviews());

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointerdown', () => this.audio.unlock());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });
    window.addEventListener('blur', () => this.pause());

    this.frame = this.frame.bind(this);
    this.startDemo();
    this.resize();
    this.ui.show('menu');
    this.startLoop();
  }

  selectedPaddle() {
    return CONFIG.paddles.find((model) => model.id === this.storage.data.paddle);
  }

  resize() {
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    // Sharp image on high-density screens, limited to 2x for performance.
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.pixelRatio = ratio;
    this.camera.resize(width, height);
    this.court.resize(this.camera);
    this.render(1);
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
    if (this.state === 'playing') this.ui.updateHud(this.match);
    this.render(clamp(this.accumulator / step, 0, 1));
  }

  /* ----- Starting, pausing and finishing ----- */

  createMatch(mode, isDemo) {
    return {
      mode, isDemo,
      score: 0, returns: 0, streak: 0, longestRally: 0,
      level: 1, lives: mode.lives, timeLeft: mode.duration || 0,
      best: isDemo ? 0 : this.storage.data.records[this.modeId],
      recordAnnounced: false,
      saved: false
    };
  }

  startDemo() {
    this.match = this.createMatch({ ...CONFIG.modes.training, tempo: 0.85 }, true);
    this.paddle.reset();
    this.effects.clear();
    this.countdown = 0;
    this.prepareServe(0.6);
  }

  startMatch(modeId) {
    if (!CONFIG.modes[modeId]) return;
    this.saveAbandonedMatch();
    this.modeId = modeId;
    this.match = this.createMatch(CONFIG.modes[modeId], false);
    this.paddle.setModel(this.selectedPaddle());
    this.paddle.reset();
    this.effects.clear();
    this.input.clear();
    this.ui.clearMessage();
    this.prepareServe(0.25);
    this.play(3, 0.75);
  }

  /** Enters the playing state with a countdown (also after a pause). */
  play(beats, beatLength) {
    this.state = 'playing';
    this.accumulator = 0;
    this.beatLength = beatLength;
    this.countdown = beats * beatLength;
    this.lastBeat = 0;
    this.ui.show(null);
    this.ui.setPlaying(true, this.match.mode);
    this.ui.updateHud(this.match);
    this.input.setTouchMode(this.input.isTouch);
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.leavePlay();
    this.ui.show('pause');
  }

  resume() {
    if (this.state === 'paused') this.play(3, 0.5);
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
    const isRecord = this.saveMatch();
    this.state = 'over';
    this.leavePlay();
    this.ui.clearMessage();
    this.lastResult = {
      score: match.score,
      best: this.storage.data.records[this.modeId],
      longestRally: match.longestRally,
      returns: match.returns,
      mode: match.mode,
      modeName: match.mode.name,
      paddle: this.paddle.model,
      isRecord
    };
    if (isRecord) this.audio.newRecord();
    else this.audio.gameOver();
    this.ui.showResult(this.lastResult);
  }

  quitToMenu() {
    this.saveAbandonedMatch();
    this.state = 'menu';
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
    this.paddle.update(dt);
    ball.remember();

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
        this.ui.message('¡Tiempo!', 'special');
      }
    }

    if (this.phase === 'serve') {
      this.phaseTime -= dt;
      if (this.phaseTime <= 0) this.serve();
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
      this.ui.setCountdown('');
      this.audio.count(true);
    }
  }

  /* ----- Rally ----- */

  prepareServe(delay) {
    this.phase = 'serve';
    this.phaseTime = delay;
    this.trailTime = 0;
    this.match.streak = 0;
    this.ball.reset();
  }

  /** Speed of the rally: grows with the level and has a fixed limit. */
  currentTempo() {
    const { mode, level, streak } = this.match;
    const tempo = mode.tempo + (level - 1) * mode.tempoStep + streak * CONFIG.difficulty.rallyGain;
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
    if (audible) {
      if (event.type === 'floor') this.audio.floorBounce();
      else if (event.type !== 'out') this.audio.wallHit();
    }
    if (event.type === 'floor') effects.impact(event.x, 0.05, event.z, '#cfc8bd', 5);
    else if (event.type !== 'out') effects.impact(event.x, event.y, event.z - 0.1, '#bfe3cd', 9);

    if (this.phase !== 'rally') return; // the point is over: only for show

    switch (event.type) {
      case 'front':
        if (ball.direction !== 'out') break;
        if (ball.fromPlayer) this.scoreReturn(event);
        ball.direction = 'in';
        ball.floorBounces = 0;
        // Rough concrete: no two rebounds are identical.
        ball.vz *= 1 + randomBetween(-1, 1) * CONFIG.physics.wallVariation;
        if (Math.random() < Physics.deepChance(event.y)) Physics.makeDeep(ball);
        ball.arrival = Physics.guideReturn(ball, this.currentSpread());
        this.demoAim = null;
        break;
      case 'low':
        this.loseRally('¡Abajo de la línea roja!');
        break;
      case 'out':
        this.loseRally('¡Afuera!');
        break;
      case 'floor':
        ball.floorBounces++;
        if (ball.direction === 'out') this.loseRally('¡Picó antes de la pared!');
        else if (ball.floorBounces >= 2) this.loseRally('¡Doble pique!');
        break;
      default:
        break; // the left wall is always allowed
    }
  }

  /** Can the ball be hit right now? Used by the rules and by the visual cue. */
  hitTest() {
    const { ball, paddle } = this;
    const { z, zoneFront, zoneBack } = CONFIG.player;
    const inZone = this.phase === 'rally' && ball.direction === 'in' &&
      ball.z < z + zoneFront && ball.z > z - zoneBack;
    const radius = paddle.hitRadius(this.isAssisted);
    const offsetX = (ball.x - paddle.x) / radius;
    const offsetY = (ball.y - paddle.y) / radius;
    return { inZone, offsetX, offsetY, inReach: Math.hypot(offsetX, offsetY) <= 1 };
  }

  checkPaddle(dt) {
    const { ball, paddle, match } = this;
    const { z, zoneBack } = CONFIG.player;
    if (ball.direction !== 'in') return;
    if (ball.z <= z - zoneBack) {
      this.loseRally('¡Se te escapó!');
      return;
    }
    // The zone is 1.9 m deep and the ball moves a few centimetres per step,
    // so it can never jump over the paddle between two steps.
    const test = this.hitTest();
    if (!test.inZone || !test.inReach) return;

    if (this.isAssisted && !paddle.isSwinging && ball.z <= z + 0.4) {
      paddle.cooldown = 0;
      paddle.swing();
    }
    if (!paddle.isSwinging) return;
    // An early swing waits for the ball to come closer, while it is active.
    if (ball.z > z + 0.45 && paddle.swingTime > dt * 2) return;
    this.hitBall(test, !match.isDemo);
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
    let targetX = ball.x * aim.keepSide + offsetX * aim.horizontalRange +
      clamp(paddle.vx * aim.paddleSpeedX, -limit, limit) + randomBetween(-deviation, deviation);
    let targetY = aim.height + offsetY * aim.verticalRange +
      clamp(paddle.vy * aim.paddleSpeedY, -0.4, 0.4) + randomBetween(-deviation, deviation);
    if (this.isAssisted) {
      targetX = clamp(targetX, -court.width / 2 - 1, court.width / 2 - 0.5);
      targetY = clamp(targetY, court.redLine + 0.5, court.height - 1);
    }

    ball.isVolley = ball.floorBounces === 0;
    ball.direction = 'out';
    ball.floorBounces = 0;
    ball.fromPlayer = true;
    ball.arrival = null;
    ball.tempo = this.currentTempo();
    Physics.launch(ball, targetX, targetY, physics.ballSpeed * power * (0.95 + quality * 0.12));
    paddle.contact();

    effects.impact(ball.x, ball.y, ball.z, '#ffd9a0', quality > 0.7 ? 14 : 8);
    if (audible) {
      effects.shake(quality > 0.7 || power > 1.1 ? 5 * power : 1.5);
      this.audio.paddleHit(0.75 + quality * 0.25);
    }
  }

  /** The player's shot reached the front wall above the red line. */
  scoreReturn(event) {
    const { match, ball, effects } = this;
    const { scoring, difficulty, colors } = CONFIG;
    match.streak++;
    match.returns++;
    match.longestRally = Math.max(match.longestRally, match.streak);

    let points = scoring.validReturn;
    const lines = [[`+${scoring.validReturn}`, colors.white, 1]];
    if (ball.isVolley) {
      points += scoring.volley;
      lines.push([`+${scoring.volley} volea`, '#9fe8ff', 0.85]);
    }
    const isStreakBonus = match.streak % scoring.streakEvery === 0;
    if (isStreakBonus) {
      const base = Math.min((match.streak / scoring.streakEvery) * scoring.streakBonusStep, scoring.streakBonusMax);
      const bonus = Math.round(base * this.paddle.model.play.streak);
      points += bonus;
      lines.push([`+${bonus} racha`, '#ffb27a', 0.95]);
    }
    match.score += points;

    const newLevel = 1 + Math.floor(match.returns / difficulty.returnsPerLevel);
    const levelUp = newLevel > match.level;
    match.level = newLevel;
    if (match.isDemo) return;

    lines.forEach(([text, color, size], index) => {
      effects.number(text, event.x, event.y + 0.5 - index * 0.75, event.z, color, size);
    });
    if (isStreakBonus) this.audio.bonus();
    else this.audio.point();

    // Only one message at a time, the most important first
    if (match.best > 0 && match.score > match.best && !match.recordAnnounced) {
      match.recordAnnounced = true;
      this.ui.message('¡Nuevo récord!', 'special');
    } else if (isStreakBonus) {
      this.ui.message(`¡Racha de ${match.streak}!`, 'special');
    } else if (levelUp) {
      this.ui.message(`¡Nivel ${match.level}!`, 'special');
    } else if (ball.isVolley && ball.quality > 0.6) {
      this.ui.message('¡Increíble!');
    } else if (ball.quality > 0.78) {
      this.ui.message('¡Excelente!');
    } else if (ball.quality > 0.62 && match.returns % 2 === 1) {
      this.ui.message('¡Buen golpe!');
    }
  }

  /**
   * Ends the rally. The first line is what guarantees that one mistake can
   * never cost two lives: after it, the phase is no longer 'rally'.
   */
  loseRally(reason) {
    if (this.phase !== 'rally') return;
    const { match } = this;
    this.phase = 'point';
    this.phaseTime = 1.1;
    if (match.isDemo) return;
    this.audio.lifeLost();
    this.ui.message(reason, 'bad');
    if (match.mode.lives !== null) {
      match.lives--;
      if (match.lives <= 0) this.phase = 'ending';
    }
  }

  /** Called by the mouse, the keyboard and the touch button. */
  requestSwing() {
    if (this.state !== 'playing' || this.countdown > 0) return;
    if (this.paddle.swing()) this.audio.swing();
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
    effects.drawParticles(ctx, camera);

    const ballIsInFront = position.z < CONFIG.player.z;
    if (!ballIsBehindWall && !ballIsInFront) {
      ball.drawTrail(ctx, camera);
      ball.draw(ctx, camera, position);
    }
    paddle.draw(ctx, camera, alpha, this.paddleOpacity(position));
    if (ballIsInFront && position.z > CONFIG.camera.z + 0.8) ball.draw(ctx, camera, position);
    if (!this.match.isDemo) this.drawHelpers(position);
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

  /** Ring around the ball (green = hit now!) and arrival point for beginners. */
  drawHelpers(position) {
    const { ball, camera, ctx } = this;
    if (this.phase !== 'rally' || ball.direction !== 'in') return;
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
    ctx.strokeStyle = inZone ? (inReach ? CONFIG.colors.hittable : CONFIG.colors.white) : CONFIG.colors.orange;
    ctx.lineWidth = inZone && inReach ? 7 : 3;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, ball.radiusOnScreen(screen) + gap, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/* The game starts here. Type "frontonGame" in the browser console to explore. */
window.frontonGame = new Game();
