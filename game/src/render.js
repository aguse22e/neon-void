// Neon Void renderer: a dark starfield, glowing neon shapes, particles and a
// HUD you cannot miss — score dead centre at the top, wave at the left, lives
// at the right, game over with the final score.
import { COLORS, FIELD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glowText(ctx, text, x, y, size, color, weight = 800) {
  ctx.save();
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = 22;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.85;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function screenToField(x, y) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (x / rect.width) * FIELD.width,
      y: (y / rect.height) * FIELD.height,
    };
  }

  function drawBackground(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, COLORS.bgTop);
    g.addColorStop(1, COLORS.bgBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Two soft nebulae drifting with time.
    ctx.save();
    ctx.globalAlpha = 0.16;
    const n1x = 300 + Math.sin(state.time * 0.07) * 60;
    const n2x = 980 + Math.cos(state.time * 0.05) * 70;
    let neb = ctx.createRadialGradient(n1x, 180, 10, n1x, 180, 260);
    neb.addColorStop(0, '#ff2fd6');
    neb.addColorStop(1, 'rgba(255,47,214,0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    neb = ctx.createRadialGradient(n2x, 520, 10, n2x, 520, 300);
    neb.addColorStop(0, '#2ef2ff');
    neb.addColorStop(1, 'rgba(46,242,255,0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.restore();

    // Parallax starfield, twinkling.
    for (const s of state.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(s.twinkle));
      ctx.globalAlpha = a * (0.4 + s.layer * 0.25);
      ctx.fillStyle = s.layer === 2 ? '#cfe9ff' : '#ffffff';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(x, y, radius, tilt, flame, color, ghost) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    if (ghost) ctx.globalAlpha = 0.35 + 0.3 * Math.sin(Date.now() / 90);
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    // Engine flame.
    ctx.fillStyle = '#ff9a3d';
    const fl = 14 + flame * 14;
    ctx.beginPath();
    ctx.moveTo(-7, radius - 2);
    ctx.lineTo(0, radius + fl);
    ctx.lineTo(7, radius - 2);
    ctx.closePath();
    ctx.fill();
    // Hull: a sleek dart.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -radius - 8);
    ctx.lineTo(radius * 0.95, radius * 0.8);
    ctx.lineTo(0, radius * 0.35);
    ctx.lineTo(-radius * 0.95, radius * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -radius - 2);
    ctx.lineTo(5, radius * 0.3);
    ctx.lineTo(-5, radius * 0.3);
    ctx.closePath();
    ctx.fill();
    // Cockpit.
    ctx.fillStyle = '#062a33';
    ctx.beginPath();
    ctx.arc(0, -4, 4.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = e.color;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2;
    if (e.type === 'drone') {
      ctx.rotate(e.t * 1.2);
      ctx.beginPath();
      ctx.moveTo(0, -e.radius);
      ctx.lineTo(e.radius * 0.8, 0);
      ctx.lineTo(0, e.radius);
      ctx.lineTo(-e.radius * 0.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#2a001f';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, TAU);
      ctx.fill();
    } else if (e.type === 'weaver') {
      ctx.rotate(Math.sin(e.t * 3) * 0.4);
      ctx.beginPath();
      ctx.moveTo(0, e.radius);
      ctx.lineTo(e.radius, -e.radius * 0.8);
      ctx.lineTo(-e.radius, -e.radius * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#2a1500';
      ctx.beginPath();
      ctx.arc(0, -2, 4, 0, TAU);
      ctx.fill();
    } else if (e.type === 'tank') {
      ctx.rotate(e.t * 0.5);
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU;
        const px = Math.cos(a) * e.radius;
        const py = Math.sin(a) * e.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.45, 0, TAU);
      ctx.stroke();
      // Hit points as pips above the hull.
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < e.maxHp; i += 1) {
        ctx.globalAlpha = i < e.hp ? 1 : 0.25;
        ctx.beginPath();
        ctx.arc(-10 + i * 10, -e.radius - 12, 3, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      // darter: a dart pointing along its velocity.
      const angle = Math.atan2(e.vy, e.vx) + Math.PI / 2;
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, -e.radius - 4);
      ctx.lineTo(e.radius * 0.9, e.radius);
      ctx.lineTo(0, e.radius * 0.4);
      ctx.lineTo(-e.radius * 0.9, e.radius);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPowerup(u) {
    const bob = Math.sin(u.t * 5) * 3;
    ctx.save();
    ctx.translate(u.x, u.y + bob);
    const color = u.kind === 'spread' ? COLORS.spread : u.kind === 'shield' ? COLORS.shield : COLORS.star;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(2,4,20,0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(u.kind === 'spread' ? 'S' : u.kind === 'shield' ? 'H' : '★', 0, 1);
    ctx.restore();
  }

  function drawHud(state, best, muted) {
    // Top bar: a translucent strip so the HUD reads over any action.
    ctx.save();
    ctx.fillStyle = 'rgba(2,6,26,0.55)';
    ctx.fillRect(0, 0, FIELD.width, 74);
    ctx.fillStyle = 'rgba(46,242,255,0.35)';
    ctx.fillRect(0, 74, FIELD.width, 2);
    ctx.restore();

    // Wave, top-left.
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
    ctx.shadowColor = '#a06bff';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#d9bfff';
    ctx.fillText(`WAVE ${state.wave}`, 22, 30);
    ctx.shadowBlur = 0;
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(state.waveState === 'clear' ? 'WAVE CLEAR!' : `${state.enemies.length} HOSTILES`, 22, 56);
    ctx.restore();

    // Score, top-centre.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
    ctx.shadowColor = COLORS.player;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.score.toLocaleString('en-US'), FIELD.width / 2, 28);
    ctx.shadowBlur = 0;
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(`BEST ${Math.max(best, state.score).toLocaleString('en-US')}`, FIELD.width / 2, 56);
    if (state.mult > 1) {
      ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = COLORS.star;
      ctx.shadowColor = COLORS.star;
      ctx.shadowBlur = 10;
      ctx.fillText(`x${state.mult} COMBO`, FIELD.width / 2 + 170, 30);
    }
    ctx.restore();

    // Lives, top-right, as little ships.
    ctx.save();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('SHIPS', FIELD.width - 22, 16);
    for (let i = 0; i < state.lives; i += 1) {
      const x = FIELD.width - 36 - i * 34;
      ctx.save();
      ctx.translate(x, 44);
      ctx.fillStyle = COLORS.player;
      ctx.shadowColor = COLORS.player;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(8, 8);
      ctx.lineTo(0, 3);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Power-up status under the lives.
    let py = 66;
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    if (state.player.spread > 0) {
      ctx.fillStyle = COLORS.spread;
      ctx.fillText(`TRIPLE ${Math.ceil(state.player.spread)}s`, FIELD.width - 22, py);
      py += 0; // single line; shield follows on the same row when both are up.
    }
    if (state.player.shield) {
      ctx.fillStyle = COLORS.shield;
      ctx.fillText('SHIELD', FIELD.width - (state.player.spread > 0 ? 120 : 22), 66);
    }
    ctx.restore();

    if (muted) {
      ctx.save();
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.dim;
      ctx.fillText('MUTED (M)', FIELD.width - 22, FIELD.height - 16);
      ctx.restore();
    }
  }

  function drawWorld(state) {
    for (const u of state.powerups) drawPowerup(u);
    for (const e of state.enemies) drawEnemy(e);

    // Bullets, additive so they glow.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of state.bullets) {
      ctx.fillStyle = COLORS.playerBullet;
      ctx.shadowColor = COLORS.playerBullet;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.45, 0, TAU);
      ctx.fill();
    }
    for (const b of state.ebullets) {
      ctx.fillStyle = COLORS.enemyBullet;
      ctx.shadowColor = COLORS.enemyBullet;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.4, 0, TAU);
      ctx.fill();
    }
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // The player ship (hidden while the game is over).
    if (!state.over) {
      const p = state.player;
      const ghost = p.invuln > 0 && Math.floor(state.time * 12) % 2 === 0;
      drawShip(p.x, p.y, p.radius, p.tilt, p.flame, COLORS.player, ghost);
      if (p.shield) {
        ctx.save();
        ctx.strokeStyle = COLORS.shield;
        ctx.globalAlpha = 0.7 + 0.3 * Math.sin(state.time * 6);
        ctx.lineWidth = 2.5;
        ctx.shadowColor = COLORS.shield;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 12, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Floating score text.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  function drawTitle(state, best) {
    drawWorld(state);
    ctx.save();
    ctx.fillStyle = 'rgba(2,4,20,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const pulse = 0.75 + 0.25 * Math.sin(state.time * 2.2);
    ctx.globalAlpha = pulse;
    glowText(ctx, 'NEON VOID', FIELD.width / 2, 210, 96, '#2ef2ff');
    ctx.globalAlpha = 1;
    glowText(ctx, 'A NEON SPACE SHOOTER', FIELD.width / 2, 290, 26, '#ff2fd6');
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '600 19px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = COLORS.text;
    ctx.fillText('Blast the swarm. Chain kills for a x5 combo. Grab S for triple shot, H for a shield.', FIELD.width / 2, 350);
    ctx.fillText('Steer with ARROWS / WASD or the MOUSE — autofire is always on.', FIELD.width / 2, 380);
    ctx.fillText('P pauses · M mutes · 3 ships per run', FIELD.width / 2, 410);
    const blink = Math.floor(state.time * 1.6 + 1e-6) % 2 === 0;
    if (blink) {
      ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = COLORS.player;
      ctx.shadowBlur = 14;
      ctx.fillText('PRESS ENTER OR CLICK TO PLAY', FIELD.width / 2, 480);
    }
    if (best > 0) {
      ctx.shadowBlur = 0;
      ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = COLORS.star;
      ctx.fillText(`BEST SCORE  ${best.toLocaleString('en-US')}`, FIELD.width / 2, 530);
    }
    ctx.restore();
  }

  function drawOver(state, best) {
    drawWorld(state);
    ctx.save();
    ctx.fillStyle = 'rgba(10,2,8,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    glowText(ctx, 'GAME OVER', FIELD.width / 2, 220, 84, '#ff4040');
    ctx.restore();

    const isBest = state.score > 0 && state.score >= best;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 320);
    ctx.font = '800 64px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = COLORS.star;
    ctx.shadowBlur = 18;
    ctx.fillText(state.score.toLocaleString('en-US'), FIELD.width / 2, 380);
    ctx.shadowBlur = 0;
    ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = COLORS.star;
    ctx.fillText(`BEST  ${Math.max(best, state.score).toLocaleString('en-US')}`, FIELD.width / 2, 440);
    if (isBest) {
      ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = COLORS.spread;
      ctx.shadowColor = COLORS.spread;
      ctx.shadowBlur = 12;
      ctx.fillText('★ NEW BEST! ★', FIELD.width / 2, 480);
    }
    const blink = Math.floor(state.time * 1.6 + 1e-6) % 2 === 0;
    if (blink) {
      ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = COLORS.player;
      ctx.shadowBlur = 12;
      ctx.fillText('PRESS ENTER TO RETRY', FIELD.width / 2, 540);
    }
    ctx.restore();
  }

  function draw(state, screen, best, muted) {
    ctx.save();
    if (state.shake > 0) {
      const s = state.shake * 14;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    drawBackground(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      ctx.restore();
      return;
    }
    if (screen === SCREEN_OVER) {
      drawOver(state, best);
      ctx.restore();
      return;
    }
    drawWorld(state);
    drawHud(state, best, muted);
    if (screen === SCREEN_PAUSED) {
      ctx.save();
      ctx.fillStyle = 'rgba(2,4,20,0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      glowText(ctx, 'PAUSED', FIELD.width / 2, 330, 64, '#2ef2ff');
      ctx.textAlign = 'center';
      ctx.font = '600 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = COLORS.text;
      ctx.fillText('Press P or Enter to resume', FIELD.width / 2, 400);
      ctx.restore();
    } else if (state.wave === 1 && state.time < 5) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(234,246,255,0.85)';
      ctx.fillText('ARROWS / WASD / MOUSE TO STEER  ·  AUTOFIRE ON  ·  P PAUSE  ·  M MUTE', FIELD.width / 2, FIELD.height - 18);
      ctx.restore();
    }
    ctx.restore();
  }

  return { draw, screenToField };
}
