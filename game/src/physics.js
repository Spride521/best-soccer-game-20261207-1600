// physics.js — ball and player movement: friction, wall bounces, goal-post
// bounces, player separation and ball pickup. Pure functions over the state,
// so the game logic stays testable without a canvas.
import { PITCH, GOAL, PLAYER_R, BALL_R, BALL_FRICTION } from './config.js';

export function clampToPitch(p, r) {
  p.x = Math.max(PITCH.x + r, Math.min(PITCH.x + PITCH.w - r, p.x));
  p.y = Math.max(PITCH.y + r, Math.min(PITCH.y + PITCH.h - r, p.y));
}

function inGoalMouth(y) {
  const cy = PITCH.y + PITCH.h / 2;
  return Math.abs(y - cy) < GOAL.half;
}

// Move the ball one step. Returns 'home' | 'away' | null when a goal is
// scored (the team that scored), and reports wall bounces via onBounce.
export function stepBall(ball, dt, onBounce) {
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  const cy = PITCH.y + PITCH.h / 2;
  const leftPost = { x: PITCH.x, y: cy - GOAL.half };
  const rightPost = { x: PITCH.x, y: cy + GOAL.half };
  const leftPostR = { x: PITCH.x + PITCH.w, y: cy - GOAL.half };
  const rightPostR = { x: PITCH.x + PITCH.w, y: cy + GOAL.half };
  for (const post of [leftPost, rightPost, leftPostR, rightPostR]) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const d = Math.hypot(dx, dy);
    const min = BALL_R + 4;
    if (d > 0 && d < min) {
      const nx = dx / d;
      const ny = dy / d;
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.7;
        ball.vy *= 0.7;
        onBounce?.();
      }
    }
  }

  // Goal: the ball crosses a goal line inside the mouth.
  if (ball.x - BALL_R < PITCH.x - GOAL.depth && inGoalMouth(ball.y)) return 'away';
  if (ball.x + BALL_R > PITCH.x + PITCH.w + GOAL.depth && inGoalMouth(ball.y)) return 'home';

  // Walls: bounce everywhere except the goal mouths, where the ball may
  // travel into the net (caught by the goal check above).
  if (ball.x - BALL_R < PITCH.x) {
    if (!inGoalMouth(ball.y) || ball.x - BALL_R < PITCH.x - GOAL.depth) {
      ball.x = PITCH.x + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.75;
      onBounce?.();
    }
  }
  if (ball.x + BALL_R > PITCH.x + PITCH.w) {
    if (!inGoalMouth(ball.y) || ball.x + BALL_R > PITCH.x + PITCH.w + GOAL.depth) {
      ball.x = PITCH.x + PITCH.w - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.75;
      onBounce?.();
    }
  }
  if (ball.y - BALL_R < PITCH.y) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.75;
    onBounce?.();
  }
  if (ball.y + BALL_R > PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.75;
    onBounce?.();
  }
  return null;
}

// Push overlapping players apart so the pack never collapses into one dot.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  for (const p of players) clampToPitch(p, PLAYER_R);
}

// A loose ball is picked up by the nearest player inside the pickup radius.
// `exclude` (the player who just passed or shot) cannot re-catch it until
// the grace period ends, or every pass would bounce straight back.
export function pickupBall(ball, players, carrier, exclude = null) {
  if (carrier) return carrier;
  let best = null;
  let bestD = 30;
  for (const p of players) {
    if (p === exclude) continue;
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
