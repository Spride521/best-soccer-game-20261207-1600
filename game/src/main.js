// main.js — boot, the fixed-step loop, and the deterministic shot hooks
// (?shot=start|play|goal|end&seed=N) the screenshots are taken from. The
// hooks reuse the game's own update/render code, so every screenshot is a
// real render of the game.
import { VIEW } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Game } from './game.js';
import { render } from './render.js';
import { mulberry32, range } from './rng.js';
import { PITCH } from './config.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');

const sounds = new SoundBank();
const input = new Input(canvas);
const game = new Game(sounds);

// Exposed for playtests and screenshots: window.__game.
window.__game = game;
window.__input = input;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = parseInt(params.get('seed') || '7', 10);

if (shot) setupShot(shot, seed);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) game.update(dt, input);
  render(ctx, game, now / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// --- deterministic screenshot scenes -------------------------------------
// Each scene sets the game's state directly (positions, score, clock) and
// leaves it in a phase the renderer already knows how to draw.
function setupShot(name, seedValue) {
  const rng = mulberry32(seedValue);
  game.phase = 'play';
  game.sounds.muted = true;

  const scatter = (team, cx, cy, spreadX, spreadY) => {
    for (const p of game.players) {
      if (p.team !== team) continue;
      if (p.slot === 0) continue; // keepers stay on their line
      p.x = cx + range(rng, -spreadX, spreadX);
      p.y = cy + range(rng, -spreadY, spreadY);
    }
  };

  if (name === 'start') {
    // Kickoff: both teams in formation, 0-0, full two minutes on the clock.
    game.kickoff('home');
    game.clock = 120;
    game.score = { home: 0, away: 0 };
  } else if (name === 'play') {
    // Mid-match attack: Ember lead 1-0, ball at the edge of the Azure box,
    // the controlled forward about to shoot. (Scatter first, then place the
    // forward and ball, so the scatter never moves them away from the ball.)
    game.score = { home: 1, away: 0 };
    game.clock = 72;
    scatter('home', PITCH.x + PITCH.w * 0.55, PITCH.y + PITCH.h / 2, 220, 220);
    scatter('away', PITCH.x + PITCH.w * 0.7, PITCH.y + PITCH.h / 2, 200, 240);
    const fw = game.players.find((p) => p.team === 'home' && p.slot === 4);
    fw.x = PITCH.x + PITCH.w - 260;
    fw.y = PITCH.y + PITCH.h / 2 - 40;
    game.carrier = fw;
    game.controlled = fw;
    game.ball.x = fw.x + 22;
    game.ball.y = fw.y + 4;
    const gk = game.players.find((p) => p.team === 'away' && p.slot === 0);
    gk.x = PITCH.x + PITCH.w - 30;
    gk.y = PITCH.y + PITCH.h / 2 - 30;
  } else if (name === 'goal') {
    // The moment after a goal: banner up, confetti flying, 2-1 to Ember.
    game.score = { home: 2, away: 1 };
    game.clock = 34;
    game.phase = 'goal';
    game.goalTimer = 2.2;
    game.goalText = 'Ember FC score!  2 — 1';
    scatter('home', PITCH.x + PITCH.w * 0.75, PITCH.y + PITCH.h / 2, 180, 180);
    scatter('away', PITCH.x + PITCH.w * 0.6, PITCH.y + PITCH.h / 2, 200, 200);
    const fw = game.players.find((p) => p.team === 'home' && p.slot === 4);
    fw.x = PITCH.x + PITCH.w - 180;
    fw.y = PITCH.y + PITCH.h / 2;
    game.ball.x = PITCH.x + PITCH.w + 12;
    game.ball.y = PITCH.y + PITCH.h / 2;
    game.ball.vx = 0;
    game.ball.vy = 0;
    game.spawnConfetti(PITCH.x + PITCH.w);
  } else if (name === 'end') {
    // Full time: 3-2 to Ember, final score panel on screen.
    game.score = { home: 3, away: 2 };
    game.clock = 0;
    game.phase = 'fulltime';
    game.resultText = 'Ember FC win the match!';
    game.stats.shots = { home: 9, away: 7 };
    game.stats.passes = { home: 24, away: 19 };
    scatter('home', PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 320, 220);
    scatter('away', PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 320, 220);
    game.ball.x = PITCH.x + PITCH.w / 2;
    game.ball.y = PITCH.y + PITCH.h / 2;
  }
}
