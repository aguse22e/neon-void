// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot, so the frame is what a short game really looks like and the
// same seed always gives the same frame. The play pilot dodges and hunts; the
// end pilot only hunts, so the swarm catches it — as a hurried player would be.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 34;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** The ship's steering vector: chase the lowest enemy, dodge the nearest bullet. */
function autopilot(state, dodge) {
  const p = state.player;
  let tx = p.x;
  let ty = 600;
  // Nearest live enemy: get under it so the autofire hits.
  let enemy = null;
  for (const e of state.enemies) {
    if (e.y < 0) continue;
    if (enemy === null || e.y > enemy.y) enemy = e;
  }
  if (enemy) {
    tx = enemy.x;
    ty = Math.min(600, enemy.y + 260);
  }
  // Dodge: the closest enemy bullet above the ship pushes it sideways.
  if (dodge) {
    let threat = null;
    for (const b of state.ebullets) {
      if (b.y < p.y && p.y - b.y < 210 && Math.abs(b.x - p.x) < 75) {
        if (threat === null || b.y > threat.y) threat = b;
      }
    }
    if (threat) {
      tx = threat.x < p.x ? p.x + 180 : p.x - 180;
    }
    // And a darter on a collision course pushes the ship aside too.
    for (const e of state.enemies) {
      if (e.type === 'darter' && e.aimed && Math.abs(e.x - p.x) < 70 && e.y < p.y && p.y - e.y < 200) {
        tx = e.x < p.x ? p.x + 200 : p.x - 200;
        break;
      }
    }
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 12) return { x: 0, y: 0 };
  const s = Math.min(1, d / 110);
  return { x: (dx / d) * s, y: (dy / d) * s };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, 0, 0, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const dodge = name === 'play';
  let events = 0;
  // Play runs the whole window so the frame lands mid-wave, with the swarm
  // on screen; end runs until the swarm wins.
  for (let i = 0; i < limit / STEP; i += 1) {
    const move = autopilot(world.state, dodge);
    events = world.step(STEP, move.x, move.y, false);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
