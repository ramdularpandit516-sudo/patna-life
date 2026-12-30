// Sanity-check that key gameplay positions are on open ground and near roads, using the real collision index.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as C from '../src/core/content.js';
import { GeoIndex } from '../src/world/geo.js';
import { HERO_ZONES } from '../src/world/heroes.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(path.join(dir, '../src/data/patna.json'), 'utf8'));
const geo = new GeoIndex(data, { skipHeroZones: HERO_ZONES });

const rows = [];
const add = (kind, id, x, z, r = 0.38) => {
  const blocked = geo.blocked(x, z, r, true);
  const bld = !!geo.buildingAt(x, z, r);
  const wat = !!geo.waterAt(x, z, r);
  const nr = geo.nearestRoadPoint(x, z, { maxD: 400 });
  const nm = geo.nearestRoadName(x, z, 40);
  rows.push({ kind, id, x, z, blocked, bld, wat, roadDist: nr ? nr.dist.toFixed(1) : '>400', roadName: nr?.name || nm?.name || '-' });
};
add('spawn', 'spawn', C.WORLD.spawn[0], C.WORLD.spawn[1], 0.36);
for (const [id, s] of Object.entries(C.SHOPS)) add('shop', id, s.pos[0], s.pos[1], 0.6);
for (const n of C.NPCS) add('npc', n.id, n.pos[0], n.pos[1], 0.3);
for (const p of C.PROPERTIES) add('prop', p.id, p.pos[0], p.pos[1], 0.6);
for (const j of C.JOBS) { add('job', j.id, j.pos[0], j.pos[1], 0.6); for (const s of (j.stops || [])) add('stop', j.id + ':' + s.name.en, s.pos[0], s.pos[1], 1.2); }
for (const l of C.LANDMARKS) add('landmark', l.id, l.pos[0], l.pos[1], 0.6);
for (const v of [[-624, -371], [-615.5, -359], [-606, -374], [-642, -381], [-1206, 1143], [478, 1931], [1355, 947], [7894, 1790]]) add('parked', 'parked', v[0], v[1], 1.0);
console.log('kind     id                        x       z       blocked bld wat roadDist road');
for (const r of rows) {
  const flag = r.blocked ? ' <<< BLOCKED' : (parseFloat(r.roadDist) > 60 ? ' <<< FAR FROM ROAD' : '');
  console.log(`${r.kind.padEnd(8)} ${r.id.padEnd(25)} ${String(r.x).padStart(7)} ${String(r.z).padStart(7)} ${String(r.blocked).padEnd(7)} ${r.bld ? 'B' : '-'}   ${r.wat ? 'W' : '-'}   ${String(r.roadDist).padStart(7)}  ${r.roadName}${flag}`);
}
