// config.js — tuning constants for Sunset Strikers, a 5v5 top-down soccer game.
// One file, one job: every number the game balances on lives here.
export const VIEW = { w: 1280, h: 800 };
export const HUD_H = 64;
export const PITCH = { x: 36, y: 92, w: 1208, h: 668 };
export const GOAL = { depth: 26, half: 92 }; // goal mouth half-height, in px
export const MATCH_SECONDS = 120; // a full match lasts two real minutes
export const PLAYER_R = 15;
export const BALL_R = 8;
export const PLAYER_SPEED = 235; // px per second, walking pace
export const SPRINT_MULT = 1.45;
export const GK_SPEED = 230;
export const BALL_FRICTION = 0.4; // per second, exponential damping
export const BALL_MAX_SPEED = 980;
export const SHOOT_POWER = 860;
export const PASS_POWER = 520;
export const DRIBBLE_OFFSET = 20; // ball sits this far ahead of its carrier
export const TACKLE_RANGE = 30; // contact tackle: must exceed the 28 px
// player-separation distance, or a tackle could never trigger at 120 Hz
export const TACKLE_COOLDOWN = 0.9;
export const STEAL_GRACE = 0.5; // after a steal, the losing team cannot
// immediately win the ball back, so a crowd cannot ping-pong possession
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 34; // per second while sprinting
export const STAMINA_REGEN = 16; // per second while not sprinting
export const GOAL_CELEBRATION = 2.6; // seconds the goal banner stays up
export const KICKOFF_PAUSE = 0.8; // seconds frozen at kickoff so the player can see the setup

export const TEAMS = {
  home: {
    name: 'Ember FC',
    short: 'EMB',
    color: '#e23b2e',
    trim: '#ffd23f',
    attacks: 1, // attacks the right-hand goal
  },
  away: {
    name: 'Azure Rovers',
    short: 'AZR',
    color: '#2563eb',
    trim: '#ffffff',
    attacks: -1, // attacks the left-hand goal
  },
};

// Formation anchors as fractions of the pitch, measured from the team's own
// goal line (x = 0) toward the opponent's (x = 1). Index 0 is the keeper.
export const FORMATION = [
  { x: 0.045, y: 0.5, role: 'GK' },
  { x: 0.24, y: 0.26, role: 'DF' },
  { x: 0.24, y: 0.74, role: 'DF' },
  { x: 0.46, y: 0.5, role: 'MF' },
  { x: 0.64, y: 0.5, role: 'FW' },
];
