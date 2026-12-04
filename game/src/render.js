// Everything drawn on the canvas: the starfield and nebulae, the planets and sites, the ship
// with its thrust flame, the scan pulse, and the whole interface — resource gauges, mission
// clock, minimap, discovery log, and the title / end screens.
import { HOME, PALETTE, SCAN, SHIP, VIEW, WORLD } from './config.js';
import { PHASE_LOST, PHASE_PLAY, PHASE_TITLE, PHASE_WON, nearestPointOfInterest } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function fmtMissionTime(elapsed) {
  const s = Math.floor(elapsed);
  return `T+${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Camera: follows the ship, clamped to the world, in world coordinates. */
export function cameraFor(state, canvasW, canvasH) {
  const scale = Math.min(canvasW / VIEW.width, canvasH / VIEW.height);
  const vw = canvasW / scale;
  const vh = canvasH / scale;
  const cx = Math.max(vw / 2, Math.min(WORLD.width - vw / 2, state.ship.x));
  const cy = Math.max(vh / 2, Math.min(WORLD.height - vh / 2, state.ship.y));
  return { x: cx - vw / 2, y: cy - vh / 2, scale, vw, vh };
}

function drawStarfield(ctx, world, cam, elapsed) {
  for (const neb of world.nebulae) {
    const sx = (neb.x - cam.x) * cam.scale;
    const sy = (neb.y - cam.y) * cam.scale;
    if (sx < -neb.r * cam.scale || sx > cam.vw * cam.scale + neb.r * cam.scale) continue;
    if (sy < -neb.r * cam.scale || sy > cam.vh * cam.scale + neb.r * cam.scale) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r * cam.scale);
    g.addColorStop(0, neb.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = g;
    ctx.fillRect(sx - neb.r * cam.scale, sy - neb.r * cam.scale, neb.r * 2 * cam.scale, neb.r * 2 * cam.scale);
  }
  ctx.globalAlpha = 1;
  for (const star of world.stars) {
    const sx = (star.x - cam.x) * cam.scale;
    const sy = (star.y - cam.y) * cam.scale;
    if (sx < 0 || sx > cam.vw * cam.scale || sy < 0 || sy > cam.vh * cam.scale) continue;
    const tw = 0.55 + 0.45 * Math.sin(elapsed * 1.7 + star.twinkle);
    ctx.globalAlpha = tw * star.depth;
    ctx.fillStyle = star.warm ? '#ffe6b8' : '#cfe4ff';
    ctx.beginPath();
    ctx.arc(sx, sy, star.r * cam.scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, site, cam) {
  const sx = (site.x - cam.x) * cam.scale;
  const sy = (site.y - cam.y) * cam.scale;
  const r = site.radius * cam.scale;
  if (sx < -r - 80 || sx > cam.vw * cam.scale + r + 80 || sy < -r - 80 || sy > cam.vh * cam.scale + r + 80) return;
  if (site.ring) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(220, 200, 150, 0.55)';
    ctx.lineWidth = Math.max(2, 7 * cam.scale);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r);
  g.addColorStop(0, site.color);
  g.addColorStop(0.75, shade(site.color, -0.35));
  g.addColorStop(1, shade(site.color, -0.7));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface markings, placed deterministically per site.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  const seed = site.x * 7 + site.y * 13;
  for (let i = 0; i < 5; i += 1) {
    const a = ((seed + i * 97) % 360) * (Math.PI / 180);
    const d = r * (0.25 + ((seed + i * 31) % 50) / 100);
    ctx.beginPath();
    ctx.ellipse(sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.7, r * 0.34, r * 0.16, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = site.scanned ? 'rgba(127, 212, 255, 0.9)' : 'rgba(255,255,255,0.16)';
  ctx.lineWidth = site.scanned ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  if (!site.scanned) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold ${Math.max(13, 15 * cam.scale)}px ${'system-ui, sans-serif'}`;
    ctx.textAlign = 'center';
    ctx.fillText('?', sx, sy - r - 10);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `${Math.max(12, 14 * cam.scale)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(site.name, sx, sy + r + 20);
  if (site.scanned && !site.collected) {
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`${site.resource} — dock to collect`, sx, sy + r + 38);
  } else if (site.collected) {
    ctx.fillStyle = PALETTE.green;
    ctx.fillText('✓ surveyed', sx, sy + r + 38);
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + 255 * amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + 255 * amt));
  const b = Math.max(0, Math.min(255, (n & 255) + 255 * amt));
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function drawStation(ctx, x, y, radius, cam, label, color) {
  const sx = (x - cam.x) * cam.scale;
  const sy = (y - cam.y) * cam.scale;
  const r = radius * cam.scale;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.moveTo(0, -r);
  ctx.lineTo(0, r);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(3, r * 0.18), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `${Math.max(12, 14 * cam.scale)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, sx, sy + r + 20);
}

function drawAsteroids(ctx, world, cam) {
  for (const rock of world.asteroids) {
    const sx = (rock.x - cam.x) * cam.scale;
    const sy = (rock.y - cam.y) * cam.scale;
    const r = rock.r * cam.scale;
    if (sx < -r || sx > cam.vw * cam.scale + r || sy < -r || sy > cam.vh * cam.scale + r) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.angle);
    ctx.fillStyle = '#6f7482';
    ctx.strokeStyle = '#9aa0b0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const rr = r * (0.75 + ((i * 37) % 10) / 28);
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawShip(ctx, state, cam) {
  const ship = state.ship;
  const sx = (ship.x - cam.x) * cam.scale;
  const sy = (ship.y - cam.y) * cam.scale;
  const r = SHIP.radius * cam.scale;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting && ship.fuel > 0) {
    const flick = 0.8 + Math.random() * 0.5;
    ctx.fillStyle = PALETTE.flame;
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, r * 0.55);
    ctx.lineTo(0, r * (1.35 * flick + 0.5));
    ctx.lineTo(r * 0.42, r * 0.55);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ship;
  ctx.strokeStyle = '#7fa8e0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.25);
  ctx.lineTo(r * 0.85, r * 0.8);
  ctx.lineTo(r * 0.3, r * 0.45);
  ctx.lineTo(-r * 0.3, r * 0.45);
  ctx.lineTo(-r * 0.85, r * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3fd2ff';
  ctx.beginPath();
  ctx.arc(0, -r * 0.35, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Velocity drift vector, so drift is visible even at a glance.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 40) {
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (ship.vx / speed) * 52, sy + (ship.vy / speed) * 52);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawScanPulse(ctx, state, cam) {
  const pulse = state.scanPulse;
  if (!pulse) return;
  const sx = (pulse.x - cam.x) * cam.scale;
  const sy = (pulse.y - cam.y) * cam.scale;
  const progress = Math.min(1, pulse.t / SCAN.sweepSeconds);
  const radius = (pulse.r + progress * SCAN.range) * cam.scale;
  ctx.strokeStyle = `rgba(127, 212, 255, ${0.9 - progress * 0.6})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING… ${Math.round(progress * 100)}%`, sx, sy - radius - 12);
}

function drawNavLine(ctx, state, cam) {
  const target = state.navTarget;
  if (!target) return;
  const ship = state.ship;
  const sx = (ship.x - cam.x) * cam.scale;
  const sy = (ship.y - cam.y) * cam.scale;
  const tx = (target.x - cam.x) * cam.scale;
  const ty = (target.y - cam.y) * cam.scale;
  const d = Math.hypot(target.x - ship.x, target.y - ship.y);
  ctx.strokeStyle = 'rgba(242, 201, 76, 0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${target.name} — ${Math.round(d)} km`, tx + 12, ty - 12);
}

function gauge(ctx, x, y, w, label, value, max, color, text) {
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, value / max)), 12);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, 12);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w, y - 6);
}

function drawHud(ctx, state, canvasW, canvasH) {
  const ship = state.ship;
  const pad = 16;
  const panelW = 300;
  const panelH = 96;
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(pad, pad, panelW, panelH, 10);
  ctx.fill();
  ctx.stroke();
  const fuelColor = ship.fuel < 25 ? PALETTE.red : ship.fuel < 50 ? PALETTE.orange : PALETTE.accent;
  gauge(ctx, pad + 14, pad + 34, panelW - 28, 'FUEL', ship.fuel, SHIP.fuelMax, fuelColor, `${Math.round(ship.fuel)}`);
  const hullColor = ship.hull < 30 ? PALETTE.red : PALETTE.green;
  gauge(ctx, pad + 14, pad + 66, panelW - 28, 'HULL', ship.hull, SHIP.hullMax, hullColor, `${Math.round(ship.hull)}`);

  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(canvasW - 316, pad, 300, panelH, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`◈ ${state.credits.toLocaleString('en-US')} cr`, canvasW - 300, pad + 28);
  ctx.fillStyle = state.timeLeft < 60 ? PALETTE.red : PALETTE.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`⏱ ${fmtTime(state.timeLeft)}`, canvasW - 300, pad + 58);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Surveyed ${state.discoveries} / ${state.sites.length} sites`, canvasW - 300, pad + 82);

  drawMinimap(ctx, state, canvasW, canvasH);
  drawLog(ctx, state, canvasW, canvasH);

  const poi = nearestPointOfInterest(state, SCAN.range);
  // Top centre, clear of the log panel and the minimap: the hint must never cover the log.
  const hintY = 132;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  let hint = 'WASD / arrows thrust · Space brake · Click a site to set course · Esc clears course · M mute';
  if (poi && poi.kind === 'site' && !poi.ref.scanned) hint = `Press E to scan ${poi.ref.name}  (${Math.round(poi.d)} km)`;
  else if (poi && poi.kind === 'site' && poi.ref.scanned && !poi.ref.collected) hint = `Dock with ${poi.ref.name} (slow down close in) to collect ${poi.ref.resource}`;
  else if (poi && poi.kind === 'cache') hint = `Dock at ${poi.ref.name} to refuel`;
  else if (poi && poi.kind === 'home') hint = 'Docked at Hearthgate — refuelling';
  ctx.fillText(hint, canvasW / 2, hintY);

  if (state.flash) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.flash.t);
    ctx.fillStyle = PALETTE.logNew;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.flash.text, canvasW / 2, 182);
    ctx.restore();
  }
}

function drawMinimap(ctx, state, canvasW, canvasH) {
  const w = 190;
  const h = 132;
  const x = canvasW - w - 16;
  const y = canvasH - h - 16;
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STAR CHART', x + 10, y + 16);
  const sx = (wx) => x + 10 + (wx / WORLD.width) * (w - 20);
  const sy = (wy) => y + 24 + (wy / WORLD.height) * (h - 34);
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.arc(sx(HOME.x), sy(HOME.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  for (const site of state.sites) {
    ctx.fillStyle = site.collected ? PALETTE.green : site.scanned ? PALETTE.accent : PALETTE.gold;
    ctx.beginPath();
    ctx.arc(sx(site.x), sy(site.y), site.scanned ? 3 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (!site.scanned) {
      ctx.strokeStyle = 'rgba(242, 201, 76, 0.6)';
      ctx.beginPath();
      ctx.arc(sx(site.x), sy(site.y), 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const cache of state.caches) {
    if (cache.used) continue;
    ctx.fillStyle = PALETTE.orange;
    ctx.fillRect(sx(cache.x) - 2.5, sy(cache.y) - 2.5, 5, 5);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(state.ship.x), sy(state.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(sx(state.ship.x), sy(state.ship.y), 6.5, 0, Math.PI * 2);
  ctx.stroke();
}

function drawLog(ctx, state, canvasW, canvasH) {
  const w = 430;
  const h = 24 + state.log.length * 20 + 10;
  const x = 16;
  const y = canvasH - h - 16;
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SHIP LOG', x + 12, y + 17);
  ctx.font = '13px system-ui, sans-serif';
  state.log.forEach((entry, i) => {
    const fresh = i === 0 && state.logFresh > 0;
    ctx.fillStyle = fresh ? PALETTE.logNew : PALETTE.text;
    ctx.fillText(`${fmtMissionTime(entry.t)}  ${entry.text}`, x + 12, y + 40 + i * 20);
  });
}

function drawTitle(ctx, state, canvasW, canvasH) {
  // Light dim so the star map and Hearthgate still show through behind the title.
  ctx.fillStyle = 'rgba(3, 5, 12, 0.38)';
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('STARWARD SURVEY', canvasW / 2, canvasH / 2 - 90);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Pilot the survey ship Wayfinder across the Vey Reach', canvasW / 2, canvasH / 2 - 52);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Scan all eight sites and bring their finds home before the mission clock runs out.', canvasW / 2, canvasH / 2 - 22);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — thrust    ·    E — scan    ·    Space — brake    ·    Click a site — set course', canvasW / 2, canvasH / 2 + 18);
  ctx.fillText('Fuel is life: Hearthgate and the fuel caches refill your tank. Hazards eat your hull.', canvasW / 2, canvasH / 2 + 44);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to launch', canvasW / 2, canvasH / 2 + 92);
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Best survey so far: ${state.best.toLocaleString('en-US')} cr`, canvasW / 2, canvasH / 2 + 122);
  }
}

function drawEnd(ctx, state, canvasW, canvasH, won) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.62)';
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? PALETTE.green : PALETTE.red;
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'MISSION OVER', canvasW / 2, canvasH / 2 - 80);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(state.endReason, canvasW / 2, canvasH / 2 - 40);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`◈ ${state.credits.toLocaleString('en-US')} credits   ·   ${state.discoveries} / ${state.sites.length} sites surveyed`, canvasW / 2, canvasH / 2 + 6);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Press R to fly again', canvasW / 2, canvasH / 2 + 48);
}

/** Draw one frame. `screen` is one of the SCREEN_* constants. */
export function render(ctx, world, screen, canvasW, canvasH) {
  const state = world.state;
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, canvasW, canvasH);
  const cam = cameraFor(state, canvasW, canvasH);
  ctx.save();
  ctx.scale(cam.scale, cam.scale);
  drawStarfield(ctx, world, cam, state.elapsed);
  drawAsteroids(ctx, world, cam);
  for (const site of state.sites) drawPlanet(ctx, site, cam);
  for (const cache of state.caches) {
    if (!cache.used) drawStation(ctx, cache.x, cache.y, cache.radius, cam, cache.name, PALETTE.orange);
  }
  drawStation(ctx, HOME.x, HOME.y, HOME.radius, cam, HOME.name, PALETTE.accent);
  drawNavLine(ctx, state, cam);
  drawScanPulse(ctx, state, cam);
  drawShip(ctx, state, cam);
  ctx.restore();

  if (screen === SCREEN_PLAY || screen === SCREEN_WON || screen === SCREEN_LOST) drawHud(ctx, state, canvasW, canvasH);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state, canvasW, canvasH);
  if (screen === SCREEN_WON) drawEnd(ctx, state, canvasW, canvasH, true);
  if (screen === SCREEN_LOST) drawEnd(ctx, state, canvasW, canvasH, false);
}
