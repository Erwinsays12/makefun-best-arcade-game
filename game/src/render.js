// Renderer: every pixel the game shows, drawn on one canvas. Background starfield and
// nebulae, planets with gravity rings, shards, asteroids, the comet and its tail, then the
// HUD (wave left, score centre, lives right) and the title / pause / game-over screens.
import { COLORS, FIELD } from './config.js';

const TAU = Math.PI * 2;

function makeStars(random, count, width, height) {
  return Array.from({ length: count }, () => ({
    x: random.next() * width,
    y: random.next() * height,
    r: random.next() * 1.4 + 0.4,
    phase: random.next() * TAU,
    speed: random.next() * 0.8 + 0.2,
  }));
}

function makeNebulae(random) {
  return [
    { x: 180, y: 120, r: 260, color: 'rgba(155, 93, 229, 0.16)' },
    { x: 780, y: 480, r: 300, color: 'rgba(46, 196, 182, 0.12)' },
    { x: 520, y: 560, r: 220, color: 'rgba(255, 122, 60, 0.10)' },
  ].map((n) => ({ ...n, x: n.x + (random.next() - 0.5) * 60, y: n.y + (random.next() - 0.5) * 60 }));
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  const starsFar = makeStars(random, 90, FIELD.width, FIELD.height);
  const starsNear = makeStars(random, 50, FIELD.width, FIELD.height);
  const nebulae = makeNebulae(random);

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
  }
  resize();
  window.addEventListener('resize', resize);

  function frameTransform() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    return { dpr, scale, ox, oy };
  }

  function drawBackground(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, COLORS.backgroundTop);
    grad.addColorStop(1, COLORS.backgroundBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const n of nebulae) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (const layer of [starsFar, starsNear]) {
      for (const s of layer) {
        const tw = 0.55 + 0.45 * Math.sin(time * s.speed + s.phase);
        ctx.globalAlpha = tw;
        ctx.fillStyle = '#dfe9ff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(x, y, r, color, time, phase) {
    const pulse = 1 + 0.18 * Math.sin(time * 2.4 + phase);
    const rr = r * pulse;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -rr);
    ctx.quadraticCurveTo(rr * 0.22, -rr * 0.22, rr, 0);
    ctx.quadraticCurveTo(rr * 0.22, rr * 0.22, 0, rr);
    ctx.quadraticCurveTo(-rr * 0.22, rr * 0.22, -rr, 0);
    ctx.quadraticCurveTo(-rr * 0.22, -rr * 0.22, 0, -rr);
    ctx.fill();
    ctx.restore();
  }

  function drawPlanet(planet, comet, time) {
    const g = ctx.createRadialGradient(
      planet.x - planet.r * 0.35, planet.y - planet.r * 0.4, planet.r * 0.1,
      planet.x, planet.y, planet.r,
    );
    g.addColorStop(0, planet.light);
    g.addColorStop(0.55, planet.body);
    g.addColorStop(1, planet.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (const c of planet.craters) {
      ctx.beginPath();
      ctx.arc(planet.x + c.dx, planet.y + c.dy, c.cr, 0, TAU);
      ctx.fill();
    }
    if (planet.ring) {
      ctx.save();
      ctx.translate(planet.x, planet.y);
      ctx.rotate(-0.4);
      ctx.strokeStyle = 'rgba(234, 252, 255, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, planet.r * 1.55, planet.r * 0.42, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // The gravity ring: faint while the comet is near, so the pull reads before it kills.
    const d = Math.hypot(comet.x - planet.x, comet.y - planet.y);
    const near = planet.r + 130;
    if (comet.alive && d < near) {
      const alpha = 0.28 * (1 - d / near) + 0.06;
      ctx.save();
      ctx.strokeStyle = `rgba(127, 231, 255, ${alpha.toFixed(3)})`;
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, planet.r + 34, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawAsteroid(a) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = COLORS.asteroidBody;
    ctx.beginPath();
    a.verts.forEach((v, i) => {
      const x = Math.cos(v.a) * v.d;
      const y = Math.sin(v.a) * v.d;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.asteroidDark;
    ctx.beginPath();
    ctx.arc(-a.r * 0.25, -a.r * 0.2, a.r * 0.22, 0, TAU);
    ctx.arc(a.r * 0.3, a.r * 0.25, a.r * 0.16, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawComet(comet, time, withTrail) {
    // Tail: the last trail points, fading and narrowing toward the back.
    const trail = comet.trail;
    if (withTrail) {
      for (let i = 0; i < trail.length; i += 1) {
        const p = trail[i];
        const f = i / trail.length;
        ctx.globalAlpha = f * 0.55;
        ctx.fillStyle = i % 3 === 0 ? COLORS.cometTail : COLORS.cometCore;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1 + f * 5, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    const blink = comet.shield > 0 && Math.floor(time * 10) % 2 === 0;
    if (!blink) {
      ctx.save();
      ctx.shadowColor = COLORS.cometCore;
      ctx.shadowBlur = 18;
      const g = ctx.createRadialGradient(comet.x, comet.y, 0, comet.x, comet.y, 14);
      g.addColorStop(0, COLORS.cometHead);
      g.addColorStop(0.5, COLORS.cometCore);
      g.addColorStop(1, 'rgba(127, 231, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(comet.x, comet.y, 14, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = COLORS.cometHead;
      ctx.beginPath();
      ctx.arc(comet.x, comet.y, 6, 0, TAU);
      ctx.fill();
    }
    if (comet.shield > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(127, 231, 255, ${blink ? 0.9 : 0.45})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(comet.x, comet.y, 22, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Draw `fn` at (x, y) and at the wrapped copies, so a body crossing an edge is visible
  // on both sides instead of popping out of existence.
  function drawWrapped(x, y, fn) {
    const offsets = [];
    for (const ox of [-FIELD.width, 0, FIELD.width]) {
      for (const oy of [-FIELD.height, 0, FIELD.height]) {
        const px = x + ox;
        const py = y + oy;
        if (px > -80 && px < FIELD.width + 80 && py > -80 && py < FIELD.height + 80) offsets.push([px, py]);
      }
    }
    for (const [px, py] of offsets) fn(px, py);
  }

  function drawHud(state, best, screen) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText('WAVE', 18, 12);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = '800 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText(String(state.wave), 18, 30);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText('SCORE', FIELD.width / 2, 12);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = '800 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText(state.score.toLocaleString('en-US'), FIELD.width / 2, 30);
    if (state.chain > 1) {
      ctx.fillStyle = COLORS.shard;
      ctx.font = '800 16px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`CHAIN x${state.chain}`, FIELD.width / 2, 64);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText('LIVES', FIELD.width - 18, 12);
    for (let i = 0; i < state.lives; i += 1) {
      const x = FIELD.width - 26 - i * 26;
      const y = 44;
      ctx.fillStyle = COLORS.cometCore;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = COLORS.cometTail;
      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x - 16, y - 3);
      ctx.lineTo(x - 16, y + 3);
      ctx.closePath();
      ctx.fill();
    }
    // The game-over screen shows the best itself, so the HUD leaves it out there.
    if (best > 0 && screen !== 'over') {
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.hudDim;
      ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`BEST ${best.toLocaleString('en-US')}`, FIELD.width / 2, FIELD.height - 22);
    }
  }

  function drawBanner(banner) {
    if (!banner) return;
    const alpha = Math.min(1, banner.timer * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.banner;
    ctx.font = '800 44px "Segoe UI", Arial, sans-serif';
    ctx.shadowColor = 'rgba(255, 217, 74, 0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText(banner.text, FIELD.width / 2, 150);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.hudText;
    ctx.font = '600 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText(banner.sub, FIELD.width / 2, 204);
    ctx.restore();
  }

  function centerText(text, y, font, color) {
    ctx.textAlign = 'center';
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, FIELD.width / 2, y);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    centerText('COMET COURIER', 150, '800 64px "Segoe UI", Arial, sans-serif', COLORS.hudText);
    ctx.save();
    ctx.shadowColor = COLORS.cometCore;
    ctx.shadowBlur = 24;
    centerText('COMET COURIER', 150, '800 64px "Segoe UI", Arial, sans-serif', COLORS.cometHead);
    ctx.restore();
    centerText('Ride the gravity. Grab the stars. Don\'t hit anything.', 232, '600 20px "Segoe UI", Arial, sans-serif', COLORS.hudDim);
    centerText('ARROWS / WASD — thrust      MOUSE — hold to steer toward the cursor', 300, '600 17px "Segoe UI", Arial, sans-serif', COLORS.hudText);
    centerText('Close pass by a planet: GRAZE +25 and a slingshot boost', 328, '600 17px "Segoe UI", Arial, sans-serif', COLORS.hudText);
    centerText('Chain shards fast to multiply your score  •  P pause  •  M mute', 356, '600 17px "Segoe UI", Arial, sans-serif', COLORS.hudText);
    if (best > 0) centerText(`BEST ${best.toLocaleString('en-US')}`, 410, '800 20px "Segoe UI", Arial, sans-serif', COLORS.shard);
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
    ctx.save();
    ctx.globalAlpha = pulse;
    centerText('PRESS ENTER OR CLICK TO FLY', 470, '800 24px "Segoe UI", Arial, sans-serif', COLORS.cometCore);
    ctx.restore();
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    centerText('PAUSED', 260, '800 52px "Segoe UI", Arial, sans-serif', COLORS.hudText);
    centerText('Press P or click to keep flying', 330, '600 18px "Segoe UI", Arial, sans-serif', COLORS.hudDim);
  }

  function drawOver(state, best, isNewBest) {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    centerText('GAME OVER', 140, '800 60px "Segoe UI", Arial, sans-serif', COLORS.danger);
    if (state.deathReason) {
      centerText(state.deathReason, 216, '700 19px "Segoe UI", Arial, sans-serif', COLORS.hudText);
    }
    centerText('FINAL SCORE', 280, '700 16px "Segoe UI", Arial, sans-serif', COLORS.hudDim);
    centerText(state.score.toLocaleString('en-US'), 306, '800 52px "Segoe UI", Arial, sans-serif', COLORS.hudText);
    if (isNewBest) {
      centerText('NEW BEST!', 372, '800 22px "Segoe UI", Arial, sans-serif', COLORS.shard);
    } else {
      centerText(`BEST ${best.toLocaleString('en-US')}`, 372, '700 20px "Segoe UI", Arial, sans-serif', COLORS.hudDim);
    }
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
    ctx.save();
    ctx.globalAlpha = pulse;
    centerText('PRESS R OR CLICK TO FLY AGAIN', 450, '800 22px "Segoe UI", Arial, sans-serif', COLORS.cometCore);
    ctx.restore();
  }

  function draw(state, screen, best, isNewBest) {
    const { scale, ox, oy } = frameTransform();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#040612';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    const time = state.time;
    drawBackground(time);
    for (const shard of state.shards) {
      if (shard.taken) continue;
      const y = shard.y + Math.sin(time * 2 + shard.phase) * shard.bob;
      drawStar(shard.x, y, 11, COLORS.shard, time, shard.phase);
    }
    for (const planet of state.planets) drawPlanet(planet, state.comet, time);
    for (const a of state.asteroids) {
      drawWrapped(a.x, a.y, (px, py) => {
        ctx.save();
        ctx.translate(px - a.x, py - a.y);
        drawAsteroid(a);
        ctx.restore();
      });
    }
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.min(1, f.life / 0.5);
      ctx.textAlign = 'center';
      ctx.font = '800 18px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    if (state.comet.alive) {
      drawComet(state.comet, time, true);
      // A wrapped copy shows only the head, never a second tail.
      const cx = state.comet.x;
      const cy = state.comet.y;
      for (const ox of [-FIELD.width, FIELD.width]) {
        if (cx + ox > -30 && cx + ox < FIELD.width + 30) {
          state.comet.x = cx + ox;
          drawComet(state.comet, time, false);
        }
      }
      for (const oy of [-FIELD.height, FIELD.height]) {
        if (cy + oy > -30 && cy + oy < FIELD.height + 30) {
          state.comet.x = cx;
          state.comet.y = cy + oy;
          drawComet(state.comet, time, false);
        }
      }
      state.comet.x = cx;
      state.comet.y = cy;
    }
    drawHud(state, best, screen);
    drawBanner(state.banner);
    if (screen === 'title') drawTitle(state, best);
    else if (screen === 'paused') drawPaused();
    else if (screen === 'over') drawOver(state, best, isNewBest);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  return { draw };
}
