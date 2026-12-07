// game.js — the match itself: phases (title → play → goal → play … →
// fulltime), kickoff, scoring, the clock, tackles, passes, shots, stamina
// and the switch to the nearest teammate. Rendering lives in render.js,
// movement in physics.js, brains in ai.js.
import {
  PITCH, GOAL, MATCH_SECONDS, PLAYER_R, BALL_R, PLAYER_SPEED, SPRINT_MULT,
  SHOOT_POWER, PASS_POWER, DRIBBLE_OFFSET, TACKLE_RANGE, TACKLE_COOLDOWN,
  STEAL_GRACE, STAMINA_MAX, STAMINA_DRAIN, STAMINA_REGEN, GOAL_CELEBRATION, KICKOFF_PAUSE,
  FORMATION, TEAMS,
} from './config.js';
import { stepBall, separatePlayers, pickupBall, sweptPickupBall, goalCheck } from './physics.js';
import { decideAI, bestPassTarget } from './ai.js';
import { mulberry32, range } from './rng.js';

export class Game {
  constructor(sounds) {
    this.sounds = sounds;
    this.phase = 'title';
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.players = [];
    this.ball = { x: 0, y: 0, vx: 0, vy: 0, roll: 0 };
    this.carrier = null;
    this.controlled = null;
    this.particles = [];
    this.goalText = '';
    this.resultText = '';
    this.goalTimer = 0;
    this.kickoffTimer = 0;
    this.passGrace = null;
    this.stealGrace = null; // { team, until }: losers of a tackle cannot
    // immediately re-steal, so a crowd cannot ping-pong the ball
    this.stats = { shots: { home: 0, away: 0 }, passes: { home: 0, away: 0 } };
    this.time = 0;
    this.buildTeams();
    this.kickoff('home');
  }

  buildTeams() {
    this.players = [];
    for (const team of ['home', 'away']) {
      for (let slot = 0; slot < 5; slot++) {
        const spot = FORMATION[slot];
        const x = team === 'home'
          ? PITCH.x + spot.x * PITCH.w
          : PITCH.x + (1 - spot.x) * PITCH.w;
        const y = PITCH.y + spot.y * PITCH.h;
        this.players.push({
          team,
          slot,
          number: slot === 0 ? 1 : slot + 4,
          x,
          y,
          vx: 0,
          vy: 0,
          stamina: STAMINA_MAX,
          tackleCooldown: 0,
          shootCooldown: 0,
          passCooldown: 0,
        });
      }
    }
    this.controlled = this.players.find((p) => p.team === 'home' && p.slot === 4);
  }

  kickoff(kickingTeam) {
    for (const p of this.players) {
      const spot = FORMATION[p.slot];
      p.x = p.team === 'home'
        ? PITCH.x + spot.x * PITCH.w
        : PITCH.x + (1 - spot.x) * PITCH.w;
      p.y = PITCH.y + spot.y * PITCH.h;
      p.vx = 0;
      p.vy = 0;
      p.tackleCooldown = 0;
    }
    // The kicking team's forward takes the ball at the centre spot.
    const taker = this.players.find((p) => p.team === kickingTeam && p.slot === 4);
    taker.x = PITCH.x + PITCH.w / 2 + (kickingTeam === 'home' ? -22 : 22);
    taker.y = PITCH.y + PITCH.h / 2;
    this.ball.x = PITCH.x + PITCH.w / 2;
    this.ball.y = PITCH.y + PITCH.h / 2;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.carrier = taker;
    this.controlled = kickingTeam === 'home'
      ? taker
      : this.players.find((p) => p.team === 'home' && p.slot === 4);
    this.kickoffTimer = KICKOFF_PAUSE;
  }

  startMatch() {
    this.phase = 'play';
    this.sounds.ensure();
    this.sounds.whistle(2);
  }

  resetMatch() {
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.stats = { shots: { home: 0, away: 0 }, passes: { home: 0, away: 0 } };
    this.particles = [];
    this.buildTeams();
    this.kickoff('home');
    this.phase = 'play';
    this.sounds.whistle(2);
  }

  // --- actions ----------------------------------------------------------

  // Shoot at the goal, picking the corner farther from the keeper — a
  // shot straight at the keeper's chest is a save, not a goal.
  shootAtGoal(player, extraSpread = 0) {
    const gx = player.team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
    const cy = PITCH.y + PITCH.h / 2;
    const gk = this.players.find((q) => q.team !== player.team && q.slot === 0);
    const topCorner = cy - (GOAL.half - 18);
    const botCorner = cy + (GOAL.half - 18);
    const ty = gk && Math.abs(gk.y - topCorner) < Math.abs(gk.y - botCorner)
      ? botCorner
      : topCorner;
    this.shoot(player, gx, ty, extraSpread);
  }

  shoot(player, tx, ty, extraSpread = 0) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy) || 1;
    // A shot from distance is weaker and less accurate than one up close.
    const dist = Math.hypot(tx - player.x, ty - player.y);
    const power = SHOOT_POWER * (dist < 260 ? 1 : 0.82);
    const spread = (dist < 260 ? 0.03 : 0.09) + extraSpread;
    const ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * spread * 2;
    this.ball.vx = Math.cos(ang) * power;
    this.ball.vy = Math.sin(ang) * power;
    this.ball.x = player.x + (dx / d) * (PLAYER_R + BALL_R + 2);
    this.ball.y = player.y + (dy / d) * (PLAYER_R + BALL_R + 2);
    this.carrier = null;
    player.shootCooldown = 0.6;
    this.passGrace = { player, until: this.time + 0.35 };
    this.stats.shots[player.team]++;
    this.sounds.kick(0.9);
  }

  pass(player) {
    const target = bestPassTarget(player, this.players);
    if (!target) return false;
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    // Lead the target slightly so the ball arrives where it is running.
    const lead = 0.25;
    const tx = target.x + target.vx * lead;
    const ty = target.y + target.vy * lead;
    const tdx = tx - player.x;
    const tdy = ty - player.y;
    const td = Math.hypot(tdx, tdy) || 1;
    this.ball.vx = (tdx / td) * PASS_POWER;
    this.ball.vy = (tdy / td) * PASS_POWER;
    this.ball.x = player.x + (dx / d) * (PLAYER_R + BALL_R + 2);
    this.ball.y = player.y + (dy / d) * (PLAYER_R + BALL_R + 2);
    this.carrier = null;
    this.passTarget = target;
    player.passCooldown = 0.5;
    this.passGrace = { player, until: this.time + 0.35 };
    this.stats.passes[player.team]++;
    this.sounds.kick(0.4);
    return true;
  }

  switchControl() {
    if (!this.ball) return;
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== 'home' || p.slot === 0) continue;
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) this.controlled = best;
  }

  // --- goals ------------------------------------------------------------

  onGoal(scoringTeam) {
    this.score[scoringTeam]++;
    this.phase = 'goal';
    this.goalTimer = GOAL_CELEBRATION;
    // The ball stays in the net for the celebration instead of flying on
    // through the goal and off the pitch.
    this.ball.vx = 0;
    this.ball.vy = 0;
    if (scoringTeam === 'home') {
      this.ball.x = Math.min(this.ball.x, PITCH.x + PITCH.w + GOAL.depth - BALL_R - 2);
    } else {
      this.ball.x = Math.max(this.ball.x, PITCH.x - GOAL.depth + BALL_R + 2);
    }
    const scorer = TEAMS[scoringTeam].name;
    this.goalText = `${scorer} score!  ${this.score.home} — ${this.score.away}`;
    this.sounds.goalWhistle();
    this.sounds.cheer();
    this.spawnConfetti(scoringTeam === 'home' ? PITCH.x + PITCH.w : PITCH.x);
    // Kickoff goes to the team that conceded.
    this.nextKickoff = scoringTeam === 'home' ? 'away' : 'home';
  }

  spawnConfetti(x) {
    const rng = mulberry32((Math.random() * 1e9) | 0);
    const colors = ['#ffd23f', '#e23b2e', '#2563eb', '#4ade80', '#ffffff', '#f472b6'];
    const cy = PITCH.y + PITCH.h / 2;
    for (let i = 0; i < 90; i++) {
      this.particles.push({
        x: x + range(rng, -30, 30),
        y: cy + range(rng, -GOAL.half, GOAL.half),
        vx: range(rng, -160, 160) + (x > PITCH.x + PITCH.w / 2 ? -60 : 60),
        vy: range(rng, -260, -40),
        color: colors[i % colors.length],
        life: range(rng, 0.9, 1.6),
        maxLife: 1.6,
      });
    }
  }

  endMatch() {
    this.phase = 'fulltime';
    this.sounds.whistle(3);
    if (this.score.home > this.score.away) this.resultText = 'Ember FC win the match!';
    else if (this.score.home < this.score.away) this.resultText = 'Azure Rovers take it — rematch?';
    else this.resultText = 'All square — a hard-fought draw.';
  }

  // --- per-frame update -------------------------------------------------

  update(dt, input) {
    this.time += dt;
    // Particles always animate, even on overlays.
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 420 * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    if (this.phase === 'title') {
      if (input.wasPressed('Enter', ' ') || input.mouse.clicked) {
        this.startMatch();
      }
      this.idleDrift(dt);
      return;
    }

    if (this.phase === 'fulltime') {
      if (input.wasPressed('r', 'R', 'Enter', ' ')) this.resetMatch();
      this.idleDrift(dt);
      return;
    }

    if (this.phase === 'goal') {
      this.goalTimer -= dt;
      this.ball.x += this.ball.vx * dt;
      this.ball.y += this.ball.vy * dt;
      this.ball.vx *= 0.9;
      this.ball.vy *= 0.9;
      if (this.goalTimer <= 0) {
        this.kickoff(this.nextKickoff);
        this.phase = 'play';
      }
      return;
    }

    // --- phase: play ---
    if (input.wasPressed('m', 'M')) this.sounds.muted = !this.sounds.muted;
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.endMatch();
      return;
    }

    if (this.kickoffTimer > 0) this.kickoffTimer -= dt;

    // Cooldowns tick down for everyone.
    for (const p of this.players) {
      p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      p.shootCooldown = Math.max(0, p.shootCooldown - dt);
      p.passCooldown = Math.max(0, p.passCooldown - dt);
    }

    // --- human player ---
    const me = this.controlled;
    if (me && this.kickoffTimer <= 0) {
      const mv = input.moveVector();
      const sprinting = input.down('Shift') && me.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
      const speed = PLAYER_SPEED * (sprinting ? SPRINT_MULT : 1) * (0.72 + (me.stamina / STAMINA_MAX) * 0.28);
      me.vx = mv.x * speed;
      me.vy = mv.y * speed;
      me.x += me.vx * dt;
      me.y += me.vy * dt;
      me.stamina = Math.max(
        0,
        Math.min(STAMINA_MAX, me.stamina + (sprinting ? -STAMINA_DRAIN : STAMINA_REGEN) * dt),
      );

      if (this.carrier === me) {
        if (input.wasPressed(' ')) {
          this.shootAtGoal(me);
        } else if (input.wasPressed('x', 'X', 'k', 'K')) {
          this.pass(me);
        } else if (input.mouse.clicked) {
          this.shoot(me, input.mouse.clickX, input.mouse.clickY);
        }
      } else if (input.mouse.clicked) {
        // Clicking without the ball: sprint toward that spot is already
        // covered by WASD; a click instead switches control to the nearest
        // Ember player to the click.
        let best = null;
        let bestD = Infinity;
        for (const p of this.players) {
          if (p.team !== 'home' || p.slot === 0) continue;
          const d = Math.hypot(p.x - input.mouse.clickX, p.y - input.mouse.clickY);
          if (d < bestD) {
            bestD = d;
            best = p;
          }
        }
        if (best && bestD < 160) this.controlled = best;
      }
    }

    // --- AI players ---
    for (const p of this.players) {
      if (p === this.controlled) continue;
      if (this.kickoffTimer > 0 && p !== this.carrier) {
        p.vx = 0;
        p.vy = 0;
        continue;
      }
      const d = decideAI(p, this);
      p.vx = d.vx;
      p.vy = d.vy;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.stamina = Math.max(0, Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * dt));
      if (d.action === 'shoot' && this.carrier === p) {
        // AI shots are less precise than the human's aimed ones.
        this.shootAtGoal(p, 0.045);
      } else if (d.action === 'pass' && this.carrier === p) {
        this.pass(p);
      }
    }

    // --- tackles: an opponent in contact with the carrier steals the ball.
    // TACKLE_RANGE (30) exceeds the 28 px separation distance, so a tackle
    // triggers on contact at any frame rate instead of depending on how
    // far a player moves in one frame. ---
    if (this.carrier) {
      for (const p of this.players) {
        if (p.team === this.carrier.team || p.tackleCooldown > 0) continue;
        // Post-steal grace: the team that just lost the ball cannot win it
        // straight back while several players converge on the new carrier.
        if (this.stealGrace && this.stealGrace.team === p.team && this.time < this.stealGrace.until) continue;
        const d = Math.hypot(p.x - this.carrier.x, p.y - this.carrier.y);
        if (d < TACKLE_RANGE) {
          const loser = this.carrier.team;
          this.carrier = p;
          this.stealGrace = { team: loser, until: this.time + STEAL_GRACE };
          p.tackleCooldown = TACKLE_COOLDOWN;
          this.sounds.kick(0.25);
          // Control never switches to the keeper: the human plays outfield.
          if (p.team === 'home' && p.slot !== 0) this.controlled = p;
          break;
        }
      }
    }

    // --- ball ---
    if (this.carrier) {
      // Dribble: the ball rides just ahead of the carrier's movement.
      const dir = Math.hypot(this.carrier.vx, this.carrier.vy) > 12
        ? { x: this.carrier.vx, y: this.carrier.vy }
        : { x: this.carrier.team === 'home' ? 1 : -1, y: 0 };
      const d = Math.hypot(dir.x, dir.y) || 1;
      this.ball.x = this.carrier.x + (dir.x / d) * DRIBBLE_OFFSET;
      this.ball.y = this.carrier.y + (dir.y / d) * DRIBBLE_OFFSET;
      this.ball.vx = this.carrier.vx;
      this.ball.vy = this.carrier.vy;
      this.ball.roll += Math.hypot(this.carrier.vx, this.carrier.vy) * dt * 0.02;
      // A dribble across the goal line scores too, same rule as a shot.
      const dribbleGoal = goalCheck(this.ball);
      if (dribbleGoal) {
        this.onGoal(dribbleGoal);
        return;
      }
    } else {
      const prevX = this.ball.x;
      const prevY = this.ball.y;
      const scored = stepBall(this.ball, dt, () => this.sounds.bounce());
      this.ball.roll += Math.hypot(this.ball.vx, this.ball.vy) * dt * 0.02;
      const gracePlayer = this.passGrace && this.time < this.passGrace.until
        ? this.passGrace.player
        : null;
      if (scored) {
        // A player who reached the ball before it crossed the line saves
        // it: check the ball's path up to the goal line, not past it, so a
        // fast shot cannot skip a keeper standing on the line.
        const lineX = scored === 'home' ? PITCH.x + PITCH.w : PITCH.x;
        const t = this.ball.x !== prevX
          ? Math.max(0, Math.min(1, (lineX - prevX) / (this.ball.x - prevX)))
          : 1;
        const crossY = prevY + (this.ball.y - prevY) * t;
        const save = sweptPickupBall(this.ball, prevX, prevY, this.players, gracePlayer, lineX, crossY);
        if (save) {
          this.carrier = save;
          this.ball.x = save.x;
          this.ball.y = save.y;
          this.ball.vx = 0;
          this.ball.vy = 0;
          if (save.team === 'home' && save.slot !== 0) this.controlled = save;
          this.sounds.kick(0.25);
        } else {
          this.onGoal(scored);
          return;
        }
      } else {
        // Endpoint pickup first; if the ball flew past a player mid-frame,
        // the swept check catches it so a fast shot cannot skip a keeper.
        const picked = pickupBall(this.ball, this.players, null, gracePlayer)
          ?? sweptPickupBall(this.ball, prevX, prevY, this.players, gracePlayer);
        if (picked) {
          this.carrier = picked;
          // Control switches to the new carrier, unless it is the keeper.
          if (picked.team === 'home' && picked.slot !== 0) this.controlled = picked;
        }
      }
    }

    // If the human's team has the ball but the human is far from it, the
    // game auto-switches control to the nearest Ember outfield player.
    if (this.carrier && this.carrier.team === 'home' && this.controlled !== this.carrier) {
      this.switchControl();
    }
    if (!this.carrier) {
      const nearest = this.players
        .filter((p) => p.team === 'home' && p.slot !== 0)
        .sort((a, b) => Math.hypot(a.x - this.ball.x, a.y - this.ball.y) - Math.hypot(b.x - this.ball.x, b.y - this.ball.y))[0];
      if (nearest && Math.hypot(nearest.x - this.ball.x, nearest.y - this.ball.y) < 220) {
        this.controlled = nearest;
      }
    }

    separatePlayers(this.players);
  }

  // Gentle idle motion on the title / full-time screens so they feel alive.
  idleDrift(dt) {
    const t = this.time;
    for (const p of this.players) {
      p.x += Math.sin(t * 0.7 + p.slot * 1.7 + (p.team === 'home' ? 0 : 3)) * 6 * dt;
      p.y += Math.cos(t * 0.5 + p.slot * 2.1) * 6 * dt;
    }
  }
}
