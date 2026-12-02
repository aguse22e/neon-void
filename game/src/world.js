// Neon Void world: the player ship, waves of neon enemies, bullets, power-ups,
// particles and the score/combo rules. Everything is stepped in fixed 1/60 s
// slices; the ship fires automatically, so the game is always busy.
import {
  COLORS,
  COMBO_WINDOW,
  ENEMY_BULLET_RADIUS,
  ENEMY_BULLET_SPEED,
  ENEMY_TYPES,
  FIELD,
  LIVES,
  PLAYER,
  POWERUP_DROP_CHANCE,
  POWERUP_FALL_SPEED,
  SPREAD_SECONDS,
  WAVE_CLEAR_BONUS,
} from './config.js';

export const EVENT_KILL = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_POWER = 16;

const TAU = Math.PI * 2;

function makeStars(random) {
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = 34 + layer * 22;
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: random.range(0, FIELD.width),
        y: random.range(0, FIELD.height),
        layer,
        size: 0.6 + layer * 0.7,
        twinkle: random.range(0, TAU),
        speed: 8 + layer * 18,
      });
    }
  }
  return stars;
}

export function createWorld(random) {
  const state = {
    score: 0,
    lives: LIVES,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    mult: 1,
    time: 0,
    shake: 0,
    over: false,
    waveState: 'spawning',
    waveTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    player: null,
    enemies: [],
    bullets: [],
    ebullets: [],
    powerups: [],
    particles: [],
    floats: [],
    stars: makeStars(random),
  };

  function freshPlayer() {
    return {
      x: PLAYER.x,
      y: PLAYER.y,
      vx: 0,
      vy: 0,
      radius: PLAYER.radius,
      fireTimer: 0.2,
      invuln: 0,
      spread: 0,
      shield: false,
      tilt: 0,
      flame: 0,
    };
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random.range(0, TAU);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: random.range(0.35, 0.8),
        maxLife: 0.8,
        size: random.range(1.5, 3.5),
        color,
      });
    }
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  function wavePlan(n) {
    // Wave n: more ships, tougher mix as the waves climb.
    const queue = [];
    const total = 6 + n * 2;
    const tankEvery = n >= 2 ? Math.max(4, 8 - n) : 999;
    const darterEvery = n >= 3 ? Math.max(3, 7 - n) : 999;
    for (let i = 0; i < total; i += 1) {
      let type = 'drone';
      if (i % darterEvery === 0 && i > 0) type = 'darter';
      else if (i % tankEvery === 0 && i > 0) type = 'tank';
      else if (random.chance(0.35)) type = 'weaver';
      queue.push({
        type,
        delay: 0.5 + i * Math.max(0.35, 0.85 - n * 0.05),
        x: random.range(50, FIELD.width - 50),
      });
    }
    return queue;
  }

  function startWave(n) {
    state.wave = n;
    state.waveState = 'spawning';
    state.spawnQueue = wavePlan(n);
    state.spawnTimer = 0;
  }

  function spawnEnemy(type, x) {
    const def = ENEMY_TYPES[type];
    state.enemies.push({
      type,
      x,
      y: -30,
      baseX: x,
      hp: def.hp,
      maxHp: def.hp,
      radius: def.radius,
      speed: def.speed * random.range(0.9, 1.15),
      score: def.score,
      color: def.color,
      phase: random.range(0, TAU),
      t: 0,
      fireTimer: random.range(1.2, 2.2),
      vx: 0,
      vy: 0,
      aimed: false,
    });
  }

  function dropPowerup(x, y) {
    if (!random.chance(POWERUP_DROP_CHANCE)) return;
    const kind = random.pick(['spread', 'shield', 'star']);
    state.powerups.push({ kind, x, y, t: 0 });
  }

  function firePlayer() {
    const p = state.player;
    const shots = p.spread > 0 ? [-0.16, 0, 0.16] : [0];
    for (const angle of shots) {
      state.bullets.push({
        x: p.x + Math.sin(angle) * 10,
        y: p.y - 20,
        vx: Math.sin(angle) * PLAYER.bulletSpeed,
        vy: -Math.cos(angle) * PLAYER.bulletSpeed,
        radius: PLAYER.bulletRadius,
      });
    }
  }

  function fireEnemy(e) {
    const p = state.player;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    state.ebullets.push({
      x: e.x,
      y: e.y + e.radius,
      vx: (dx / d) * ENEMY_BULLET_SPEED,
      vy: (dy / d) * ENEMY_BULLET_SPEED,
      radius: ENEMY_BULLET_RADIUS,
    });
  }

  function killEnemy(index, award) {
    const e = state.enemies[index];
    state.enemies.splice(index, 1);
    burst(e.x, e.y, e.color, 26, 260);
    burst(e.x, e.y, '#ffffff', 8, 180);
    if (award) {
      const gained = e.score * state.mult;
      state.score += gained;
      state.combo += 1;
      state.comboTimer = COMBO_WINDOW;
      state.mult = Math.min(5, 1 + Math.floor(state.combo / 4));
      addFloat(e.x, e.y - 10, `+${gained}`, e.color);
      dropPowerup(e.x, e.y);
    }
  }

  function hitPlayer() {
    const p = state.player;
    if (p.invuln > 0 || state.over) return 0;
    if (p.shield) {
      p.shield = false;
      p.invuln = 1;
      burst(p.x, p.y, COLORS.shield, 22, 240);
      return EVENT_HIT;
    }
    state.lives -= 1;
    state.combo = 0;
    state.mult = 1;
    state.comboTimer = 0;
    p.spread = 0;
    burst(p.x, p.y, COLORS.player, 42, 340);
    burst(p.x, p.y, '#ffffff', 14, 240);
    state.shake = 0.45;
    if (state.lives <= 0) {
      state.over = true;
      state.floats = [];
      return EVENT_HIT | EVENT_OVER;
    }
    p.invuln = PLAYER.invulnSeconds;
    return EVENT_HIT;
  }

  function applyPowerup(kind) {
    const p = state.player;
    if (kind === 'spread') {
      p.spread = SPREAD_SECONDS;
      addFloat(p.x, p.y - 30, 'TRIPLE SHOT!', COLORS.spread);
    } else if (kind === 'shield') {
      p.shield = true;
      addFloat(p.x, p.y - 30, 'SHIELD UP!', COLORS.shield);
    } else {
      state.score += 500;
      addFloat(p.x, p.y - 30, '+500', COLORS.star);
    }
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.combo = 0;
    state.comboTimer = 0;
    state.mult = 1;
    state.time = 0;
    state.shake = 0;
    state.over = false;
    state.player = freshPlayer();
    state.enemies = [];
    state.bullets = [];
    state.ebullets = [];
    state.powerups = [];
    state.particles = [];
    state.floats = [];
    state.stars = makeStars(random);
    startWave(1);
  }

  function step(dt, mx, my, attract) {
    let events = 0;
    state.time += dt;
    const p = state.player;

    for (const s of state.stars) {
      s.y += s.speed * dt;
      s.twinkle += dt * 3;
      if (s.y > FIELD.height + 2) {
        s.y = -2;
        s.x = random.range(0, FIELD.width);
      }
    }

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    // Particles and floating score text always animate.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.985;
      pt.vy *= 0.985;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const f = state.floats[i];
      f.y -= 42 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }

    if (attract) {
      // Title screen: ships drift in, the player ship hovers with its engine lit.
      if (state.enemies.length < 7 && random.chance(dt * 1.4)) {
        spawnEnemy(random.pick(['drone', 'weaver', 'drone']), random.range(60, FIELD.width - 60));
      }
      for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
        const e = state.enemies[i];
        e.t += dt;
        e.y += e.speed * 0.6 * dt;
        e.x = e.baseX + Math.sin(e.t * 1.5 + e.phase) * 30;
        if (e.y > FIELD.height + 40) state.enemies.splice(i, 1);
      }
      p.flame = 0.5 + Math.sin(state.time * 9) * 0.2;
      p.y = PLAYER.y + Math.sin(state.time * 1.4) * 8;
      return 0;
    }

    if (state.over) return 0;

    // Player steering: accelerate toward the input vector, ease to a stop.
    p.vx += mx * PLAYER.accel * dt;
    p.vy += my * PLAYER.accel * dt;
    p.vx *= Math.pow(0.0001, dt);
    p.vy *= Math.pow(0.0001, dt);
    p.x = Math.min(FIELD.width - p.radius, Math.max(p.radius, p.x + p.vx * dt));
    p.y = Math.min(FIELD.height - p.radius - 8, Math.max(90, p.y + p.vy * dt));
    p.tilt = Math.max(-0.35, Math.min(0.35, p.vx / 1400));
    p.flame = 0.6 + Math.sin(state.time * 14) * 0.25;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.spread > 0) p.spread -= dt;
    p.fireTimer -= dt;
    if (p.fireTimer <= 0) {
      firePlayer();
      p.fireTimer = PLAYER.fireInterval;
    }

    // Combo decays when the chain goes quiet.
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.mult = 1;
      }
    }

    // Wave spawning.
    if (state.waveState === 'spawning') {
      state.spawnTimer += dt;
      while (state.spawnQueue.length > 0 && state.spawnQueue[0].delay <= state.spawnTimer) {
        const next = state.spawnQueue.shift();
        spawnEnemy(next.type, next.x);
      }
      if (state.spawnQueue.length === 0) state.waveState = 'fighting';
    }

    // Enemies.
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      e.t += dt;
      if (e.type === 'drone') {
        e.y += e.speed * dt;
        e.x = e.baseX + Math.sin(e.t * 2 + e.phase) * 42;
      } else if (e.type === 'weaver') {
        e.y += e.speed * dt;
        e.x = e.baseX + Math.sin(e.t * 4.2 + e.phase) * 95;
      } else if (e.type === 'tank') {
        e.y += e.speed * dt;
        e.x = e.baseX + Math.sin(e.t * 1.1 + e.phase) * 26;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 0 && e.y < 420) {
          fireEnemy(e);
          e.fireTimer = Math.max(0.9, 1.9 - state.wave * 0.08);
        }
      } else if (e.type === 'darter') {
        if (!e.aimed && e.t > 0.45) {
          const dx = p.x - e.x;
          const dy = p.y - e.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          e.vx = (dx / d) * e.speed * 1.5;
          e.vy = (dy / d) * e.speed * 1.5;
          e.aimed = true;
        }
        if (e.aimed) {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
        } else {
          e.y += e.speed * dt;
        }
      }
      if (e.y > FIELD.height + 50 || e.x < -60 || e.x > FIELD.width + 60) {
        state.enemies.splice(i, 1);
      }
    }

    // Player bullets.
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) {
        state.bullets.splice(i, 1);
        continue;
      }
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const e = state.enemies[j];
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const r = b.radius + e.radius;
        if (dx * dx + dy * dy < r * r) {
          state.bullets.splice(i, 1);
          e.hp -= 1;
          burst(b.x, b.y, e.color, 5, 140);
          if (e.hp <= 0) {
            killEnemy(j, true);
            events |= EVENT_KILL;
          }
          break;
        }
      }
    }

    // Enemy bullets.
    for (let i = state.ebullets.length - 1; i >= 0; i -= 1) {
      const b = state.ebullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > FIELD.height + 20 || b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) {
        state.ebullets.splice(i, 1);
        continue;
      }
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const r = b.radius + p.radius - 4;
      if (dx * dx + dy * dy < r * r) {
        state.ebullets.splice(i, 1);
        events |= hitPlayer();
        if (state.over) events |= EVENT_OVER;
      }
    }

    // Enemy rams.
    if (!state.over) {
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const e = state.enemies[j];
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const r = e.radius + p.radius - 4;
        if (dx * dx + dy * dy < r * r) {
          killEnemy(j, false);
          events |= hitPlayer();
          if (state.over) events |= EVENT_OVER;
          break;
        }
      }
    }

    // Power-ups.
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const u = state.powerups[i];
      u.t += dt;
      u.y += POWERUP_FALL_SPEED * dt;
      if (u.y > FIELD.height + 20) {
        state.powerups.splice(i, 1);
        continue;
      }
      const dx = u.x - p.x;
      const dy = u.y - p.y;
      const r = 20 + p.radius;
      if (dx * dx + dy * dy < r * r) {
        state.powerups.splice(i, 1);
        applyPowerup(u.kind);
        events |= EVENT_POWER;
      }
    }

    // Wave cleared: everyone spawned and gone (not on the run that just ended).
    if (!state.over && state.waveState === 'fighting' && state.enemies.length === 0 && state.ebullets.length === 0) {
      const bonus = WAVE_CLEAR_BONUS * state.wave;
      state.score += bonus;
      addFloat(FIELD.width / 2, 300, `WAVE ${state.wave} CLEAR  +${bonus}`, COLORS.star);
      events |= EVENT_WAVE;
      state.waveTimer = 1.4;
      state.waveState = 'clear';
    }
    if (state.waveState === 'clear') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) startWave(state.wave + 1);
    }

    return events;
  }

  reset();
  return { state, reset, step, startWave };
}
