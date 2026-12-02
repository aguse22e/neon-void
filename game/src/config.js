// Neon Void configuration: field, player, enemies, bullets, waves, steps.
export const STEP = 1 / 60;
export const FIELD = { width: 1280, height: 720 };
export const BEST_KEY = 'neon-void-best';
export const LIVES = 3;
export const COMBO_WINDOW = 2.5;

export const PLAYER = {
  x: 640,
  y: 600,
  radius: 16,
  speed: 480,
  accel: 2800,
  fireInterval: 1 / 7,
  bulletSpeed: 820,
  bulletRadius: 5,
  invulnSeconds: 2,
};

export const ENEMY_TYPES = {
  drone: { radius: 18, hp: 1, speed: 95, score: 50, color: '#ff2fd6' },
  weaver: { radius: 16, hp: 1, speed: 155, score: 100, color: '#ffb020' },
  tank: { radius: 27, hp: 3, speed: 55, score: 250, color: '#a06bff' },
  darter: { radius: 13, hp: 1, speed: 230, score: 150, color: '#ff4040' },
};

export const ENEMY_BULLET_SPEED = 270;
export const ENEMY_BULLET_RADIUS = 6;
export const POWERUP_FALL_SPEED = 110;
export const POWERUP_DROP_CHANCE = 0.15;
export const SPREAD_SECONDS = 10;

export const COLORS = {
  bgTop: '#0a0624',
  bgBottom: '#020108',
  player: '#2ef2ff',
  playerBullet: '#7df9ff',
  enemyBullet: '#ff4fd8',
  star: '#ffd94d',
  spread: '#3dff7a',
  shield: '#4da6ff',
  text: '#eaf6ff',
  dim: '#8fa8c8',
};

export const WAVE_CLEAR_BONUS = 250;
