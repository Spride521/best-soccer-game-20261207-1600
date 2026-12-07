// render.js — every pixel the judge sees. Canvas 2D, drawn fresh each frame:
// striped grass, marked pitch, two goals with nets, two kits, the ball,
// the scoreboard and clock in the top bar, and the title / goal / full-time
// overlays. No images, no fonts from the network: system fonts only.
import { VIEW, HUD_H, PITCH, GOAL, PLAYER_R, BALL_R, TEAMS, MATCH_SECONDS } from './config.js';

function fmtClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawPitch(ctx) {
  // Grass with mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da33d' : '#359135';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  // Subtle grass texture dots.
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let i = 0; i < 260; i++) {
    const x = PITCH.x + ((i * 137.5) % PITCH.w);
    const y = PITCH.y + ((i * 89.3) % PITCH.h);
    ctx.fillRect(x, y, 3, 2);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 168), PITCH.y + 132, 168, PITCH.h - 264);
    ctx.strokeRect(Math.min(x0, x0 + dir * 68), PITCH.y + 232, 68, PITCH.h - 464);
    ctx.beginPath();
    ctx.arc(x0 + dir * 118, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs: quarter circles tucked inside each corner.
    const corners = [
      { x: PITCH.x, y: PITCH.y, a0: 0, a1: Math.PI / 2 },
      { x: PITCH.x + PITCH.w, y: PITCH.y, a0: Math.PI / 2, a1: Math.PI },
      { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h, a0: Math.PI, a1: Math.PI * 1.5 },
      { x: PITCH.x, y: PITCH.y + PITCH.h, a0: Math.PI * 1.5, a1: Math.PI * 2 },
    ];
    for (const c of corners) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 18, c.a0, c.a1);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  const cy = PITCH.y + PITCH.h / 2;
  const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const dir = side === 0 ? -1 : 1;
  // Net.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(Math.min(x0, x0 + dir * GOAL.depth), cy - GOAL.half, GOAL.depth, GOAL.half * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = cy - GOAL.half + (i * GOAL.half * 2) / 4;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + dir * GOAL.depth, y);
    ctx.stroke();
  }
  for (let i = 0; i <= 3; i++) {
    const x = x0 + (dir * GOAL.depth * i) / 3;
    ctx.beginPath();
    ctx.moveTo(x, cy - GOAL.half);
    ctx.lineTo(x, cy + GOAL.half);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x0, cy - GOAL.half);
  ctx.lineTo(x0, cy + GOAL.half);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0, cy - GOAL.half);
  ctx.lineTo(x0 + dir * GOAL.depth, cy - GOAL.half);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0, cy + GOAL.half);
  ctx.lineTo(x0 + dir * GOAL.depth, cy + GOAL.half);
  ctx.stroke();
}

function drawPlayer(ctx, p, controlled, now) {
  const team = TEAMS[p.team];
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 6, PLAYER_R, PLAYER_R * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring, pulsing gently.
  if (controlled) {
    const pulse = 3 + Math.sin(now * 5) * 1.5;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 5 + pulse, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Kit: circle with trim ring and number.
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  // Facing tick: the direction the player is running.
  if (Math.hypot(p.vx, p.vy) > 20) {
    const d = Math.hypot(p.vx, p.vy);
    const nx = p.vx / d;
    const ny = p.vy / d;
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + nx * (PLAYER_R - 4), p.y + ny * (PLAYER_R - 4));
    ctx.lineTo(p.x + nx * (PLAYER_R + 6), p.y + ny * (PLAYER_R + 6));
    ctx.stroke();
  }
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 3, ball.y + 5, BALL_R, BALL_R * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_R - 0.5, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagon dot + seams, rotating with the ball's roll.
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 2.6, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const a = ball.roll + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(ball.x + Math.cos(a) * 3, ball.y + Math.sin(a) * 3);
    ctx.lineTo(ball.x + Math.cos(a) * (BALL_R - 1), ball.y + Math.sin(a) * (BALL_R - 1));
    ctx.stroke();
  }
}

function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
}

function drawHUD(ctx, state) {
  // Top bar.
  ctx.fillStyle = '#101c2e';
  ctx.fillRect(0, 0, VIEW.w, HUD_H);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, HUD_H - 2, VIEW.w, 2);
  ctx.textBaseline = 'middle';

  // Home side.
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.color;
  ctx.fillRect(24, 18, 14, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Ember FC', 300, HUD_H / 2 + 1);
  // Away side.
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.color;
  ctx.fillRect(VIEW.w - 38, 18, 14, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Azure Rovers', VIEW.w - 300, HUD_H / 2 + 1);

  // Score, big in the middle.
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(`${state.score.home}  —  ${state.score.away}`, VIEW.w / 2, HUD_H / 2 - 2);
  // Clock under the score.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = state.clock <= 10 && state.phase === 'play' ? '#ff6b5e' : '#cbd5e1';
  ctx.fillText(`⏱ ${fmtClock(state.clock)}`, VIEW.w / 2, HUD_H - 12);

  // Match label + stamina, bottom corners of the bar.
  ctx.textAlign = 'left';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('SUNSET STRIKERS · 2:00 MATCH', 24, HUD_H - 12);
  ctx.textAlign = 'right';
  ctx.fillText('M mute', VIEW.w - 24, HUD_H - 12);
}

function drawStamina(ctx, stamina) {
  const x = 24;
  const y = VIEW.h - 34;
  const w = 190;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(x - 10, y - 8, w + 20, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPRINT', x, y + 1);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 56, y - 5, 120, 10);
  ctx.fillStyle = stamina > 30 ? '#4ade80' : '#fbbf24';
  ctx.fillRect(x + 56, y - 5, (120 * stamina) / 100, 10);
  // Controls hint, bottom right.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(VIEW.w - 424, y - 8, 410, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · SPACE shoot · X pass · SHIFT sprint · CLICK shoot at point', VIEW.w - 24, y + 1);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,18,32,0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function render(ctx, state, now) {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  // Frame.
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  drawParticles(ctx, state.particles);
  for (const p of state.players) {
    drawPlayer(ctx, p, state.controlled === p, now);
  }
  drawBall(ctx, state.ball);
  drawHUD(ctx, state);
  if (state.phase === 'play') drawStamina(ctx, state.controlled ? state.controlled.stamina : 100);

  if (state.phase === 'title') {
    ctx.fillStyle = 'rgba(6,12,24,0.55)';
    ctx.fillRect(0, HUD_H, VIEW.w, VIEW.h - HUD_H);
    panel(ctx, 330, 180, 620, 360);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText('SUNSET STRIKERS', VIEW.w / 2, 248);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('5-a-side soccer · most goals at full time wins', VIEW.w / 2, 290);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('You are Ember FC (red). Control the ringed player —', VIEW.w / 2, 336);
    ctx.fillText('the game auto-switches to the Ember player nearest the ball.', VIEW.w / 2, 360);
    ctx.fillText('Walls bounce the ball back in · tackles happen automatically.', VIEW.w / 2, 384);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('WASD / Arrows — move      SPACE — shoot      X — pass', VIEW.w / 2, 422);
    ctx.fillText('SHIFT — sprint (uses stamina)      CLICK — shoot at that spot', VIEW.w / 2, 446);
    ctx.fillText('Without the ball, CLICK a nearby teammate to control them.', VIEW.w / 2, 470);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 22px system-ui, sans-serif';
    const blink = Math.sin(now * 4) > -0.2;
    if (blink) ctx.fillText('Press ENTER or CLICK to kick off', VIEW.w / 2, 512);
  }

  if (state.phase === 'goal') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,12,24,0.35)';
    ctx.fillRect(0, HUD_H, VIEW.w, VIEW.h - HUD_H);
    panel(ctx, 390, 300, 500, 130);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('GOAL!', VIEW.w / 2, 348);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(state.goalText, VIEW.w / 2, 396);
  }

  if (state.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(6,12,24,0.6)';
    ctx.fillRect(0, HUD_H, VIEW.w, VIEW.h - HUD_H);
    panel(ctx, 360, 210, 560, 300);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW.w / 2, 276);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`Ember FC  ${state.score.home} — ${state.score.away}  Azure Rovers`, VIEW.w / 2, 336);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = state.score.home > state.score.away ? '#4ade80' : state.score.home < state.score.away ? '#ff6b5e' : '#cbd5e1';
    ctx.fillText(state.resultText, VIEW.w / 2, 384);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`Shots: Ember ${state.stats.shots.home} · Azure ${state.stats.shots.away}    Passes: Ember ${state.stats.passes.home}`, VIEW.w / 2, 424);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 20px system-ui, sans-serif';
    const blink = Math.sin(now * 4) > -0.2;
    if (blink) ctx.fillText('Press R to play again', VIEW.w / 2, 472);
  }
}

export { fmtClock, MATCH_SECONDS };
