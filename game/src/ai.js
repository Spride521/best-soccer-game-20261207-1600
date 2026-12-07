// ai.js — the brains of the nine players the human does not control.
// Teammates hold a formation that slides toward the ball; the nearest one
// chases a loose ball. Opponents press the carrier, mark up, and shoot when
// close. Keepers guard their line and dive at fast balls.
import { PITCH, GOAL, FORMATION, GK_SPEED, PLAYER_SPEED, SPRINT_MULT, SHOOT_POWER, PASS_POWER } from './config.js';

function toward(from, to, speed) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return { vx: 0, vy: 0 };
  return { vx: (dx / d) * speed, vy: (dy / d) * speed };
}

function formationSpot(player, ball) {
  const slot = FORMATION[player.slot];
  const dir = player.team === 'home' ? 1 : -1;
  // The formation slides toward the ball: the team shape follows play.
  const shift = ((ball.x - (PITCH.x + PITCH.w / 2)) / PITCH.w) * 0.16 * dir;
  const ax = player.team === 'home'
    ? PITCH.x + (slot.x + shift) * PITCH.w
    : PITCH.x + (1 - slot.x - shift) * PITCH.w;
  return {
    x: ax,
    y: PITCH.y + slot.y * PITCH.h + ((ball.y - (PITCH.y + PITCH.h / 2)) / PITCH.h) * 46 * (slot.role === 'GK' ? 0.4 : 1),
  };
}

function goalTarget(team) {
  const cy = PITCH.y + PITCH.h / 2;
  return team === 'home'
    ? { x: PITCH.x + PITCH.w, y: cy }
    : { x: PITCH.x, y: cy };
}

// Decide one AI player's movement and, if it has the ball, its action.
// Returns { vx, vy, action: 'shoot' | 'pass' | null }.
export function decideAI(player, state) {
  const { ball, carrier, players } = state;
  const myGoal = player.team === 'home'
    ? { x: PITCH.x, y: PITCH.y + PITCH.h / 2 }
    : { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 };
  const speed = player.slot === 0 ? GK_SPEED : PLAYER_SPEED;

  // --- Keeper: stay on the line, shuffle with the ball, dive at shots.
  if (player.slot === 0) {
    const guardX = myGoal.x + (player.team === 'home' ? 26 : -26);
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const closing = player.team === 'home' ? ball.vx < -160 : ball.vx > 160;
    if (!carrier && ballSpeed > 420 && closing && Math.abs(ball.y - player.y) < 260) {
      // Intercept, don't chase: dive at the point where the ball will cross
      // the keeper's line, or a fast diagonal shot runs past a pursuit.
      const closingSpeed = player.team === 'home' ? -ball.vx : ball.vx;
      const t = closingSpeed > 0 ? Math.abs(ball.x - guardX) / closingSpeed : 0;
      const iy = ball.y + ball.vy * Math.min(t, 0.6);
      return { ...toward(player, { x: guardX, y: iy }, GK_SPEED * 1.7), action: null };
    }
    // A keeper with the ball distributes at once — it never dribbles
    // upfield and leaves its goal empty.
    if (carrier === player) {
      return { vx: 0, vy: 0, action: 'pass' };
    }
    const ty = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.55;
    return { ...toward(player, { x: guardX, y: ty }, speed), action: null };
  }

  // --- With the ball: dribble upfield, pass if pressed, shoot if close.
  if (carrier === player) {
    const target = goalTarget(player.team);
    const distGoal = Math.hypot(target.x - player.x, target.y - player.y);
    const nearestFoe = nearestOpponent(player, players);
    const foeDist = nearestFoe ? Math.hypot(nearestFoe.x - player.x, nearestFoe.y - player.y) : 999;
    if (distGoal < 240 && player.shootCooldown <= 0) {
      return { vx: 0, vy: 0, action: 'shoot' };
    }
    if (foeDist < 52 && player.passCooldown <= 0) {
      return { vx: 0, vy: 0, action: 'pass' };
    }
    // Dribble toward goal, veering away from the nearest opponent.
    const dir = toward(player, target, speed * 0.9);
    if (nearestFoe && foeDist < 90) {
      const away = { x: player.x - nearestFoe.x, y: player.y - nearestFoe.y };
      const d = Math.hypot(away.x, away.y) || 1;
      dir.vx += (away.x / d) * speed * 0.5;
      dir.vy += (away.y / d) * speed * 0.5;
    }
    return { ...dir, action: null };
  }

  // --- Loose ball: the nearest outfield player on each team chases it.
  if (!carrier) {
    const chaser = nearestTeammateTo(ball, players, player.team, true);
    if (chaser === player) {
      return { ...toward(player, ball, speed * SPRINT_MULT), action: null };
    }
  }

  // --- Defending: the nearest outfield player presses the carrier.
  if (carrier && carrier.team !== player.team) {
    const presser = nearestTeammateTo(carrier, players, player.team, true);
    if (presser === player) {
      return { ...toward(player, carrier, speed * 1.08), action: null };
    }
  }

  // --- Otherwise: hold the formation shape.
  const spot = formationSpot(player, ball);
  const d = Math.hypot(spot.x - player.x, spot.y - player.y);
  if (d < 12) return { vx: 0, vy: 0, action: null };
  return { ...toward(player, spot, speed * 0.85), action: null };
}

function nearestOpponent(player, players) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team === player.team) continue;
    const d = Math.hypot(p.x - player.x, p.y - player.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function nearestTeammateTo(point, players, team, outfieldOnly) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    if (outfieldOnly && p.slot === 0) continue;
    const d = Math.hypot(p.x - point.x, p.y - point.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Pick the best pass target for a carrier: the most open teammate upfield.
export function bestPassTarget(carrier, players) {
  const dir = carrier.team === 'home' ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const p of players) {
    if (p.team !== carrier.team || p === carrier || p.slot === 0) continue;
    const upfield = (p.x - carrier.x) * dir;
    const open = nearestOpponentDistance(p, players);
    const score = upfield * 0.6 + open * 1.4 - Math.hypot(p.x - carrier.x, p.y - carrier.y) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function nearestOpponentDistance(player, players) {
  let best = Infinity;
  for (const p of players) {
    if (p.team === player.team) continue;
    best = Math.min(best, Math.hypot(p.x - player.x, p.y - player.y));
  }
  return best;
}

export { SHOOT_POWER, PASS_POWER };
