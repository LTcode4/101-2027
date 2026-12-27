#!/usr/bin/env node
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'src/game/map/xinyi.json');
const CACHE = resolve(ROOT, 'scripts/.osm-cache.json');
const DETAIL_CACHE = resolve(ROOT, 'scripts/.osm-detail-cache.json');

const ORIGIN = { lat: 25.033964, lon: 121.564468 };
const BBOX = { s: 25.0275, w: 121.5455, n: 25.0565, e: 121.5805 };

const KLAT = 110574;
const KLON = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);
const proj = (lat, lon) => [
  Math.round((lon - ORIGIN.lon) * KLON),
  Math.round(-(lat - ORIGIN.lat) * KLAT),
];

const QUERY = `
[out:json][timeout:180];
(
  way["highway"](${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e});
  way["building"](${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e});
  way["leisure"~"park|garden|pitch"](${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e});
  way["landuse"~"grass|forest|recreation_ground"](${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e});
  way["natural"~"wood|scrub"](${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e});
  node["railway"="subway_entrance"](${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e});
  node["railway"="station"](${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e});
  node["public_transport"="station"](${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e});
);
out body;
>;
out skel qt;
`;

const B = `${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e}`;
const DETAIL_QUERY = `
[out:json][timeout:180];
(
  node["natural"="tree"](${B});
  way["natural"="tree_row"](${B});
  node["highway"~"street_lamp|traffic_signals"](${B});
  node["amenity"~"bench|waste_basket|bicycle_rental|vending_machine|telephone"](${B});
  node["shop"="convenience"](${B});
);
out body;
>;
out skel qt;
`;

async function fetchOsm(query = QUERY, cache = CACHE) {
  if (existsSync(cache)) return JSON.parse(readFileSync(cache, 'utf8'));
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass-api.de/api/interpreter',
  ];
  for (const url of endpoints) {
    try {
      console.log('fetch', url);
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'map-bake-script',
        },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      writeFileSync(cache, JSON.stringify(json));
      return json;
    } catch (e) {
      console.warn('failed', url, e.message);
    }
  }
  throw new Error('all overpass endpoints failed');
}

function simplify(pts, tol) {
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, az] = pts[a];
    const [bx, bz] = pts[b];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz) || 1;
    let best = -1;
    let idx = -1;
    for (let i = a + 1; i < b; i += 1) {
      const d = Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / len;
      if (d > best) {
        best = d;
        idx = i;
      }
    }
    if (best > tol) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

function area(pts) {
  let s = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
    s += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
  }
  return s / 2;
}

const ROAD_WIDTH = {
  motorway: 22,
  trunk: 26,
  primary: 24,
  secondary: 18,
  tertiary: 13,
  unclassified: 8,
  residential: 7,
  living_street: 6,
  service: 5,
  pedestrian: 10,
  footway: 3,
  path: 2.5,
  steps: 3,
  cycleway: 3,
};
const ROAD_KIND = {
  motorway: 0,
  trunk: 0,
  primary: 0,
  secondary: 1,
  tertiary: 2,
  unclassified: 3,
  residential: 3,
  living_street: 3,
  service: 4,
  pedestrian: 5,
  footway: 6,
  path: 6,
  steps: 6,
  cycleway: 6,
};

function buildingLevels(t) {
  const l = parseFloat(t['building:levels'] ?? '');
  return Number.isFinite(l) ? Math.round(l) : 0;
}

function buildingHeight(t) {
  if (t.height) {
    const h = parseFloat(t.height);
    if (Number.isFinite(h)) return h;
  }
  if (t['building:levels']) {
    const l = parseFloat(t['building:levels']);
    if (Number.isFinite(l)) return l * 3.4;
  }
  if (t.building === 'house' || t.building === 'roof') return 6;
  return 0;
}

const flat = (pts) => pts.flatMap((p) => p);

function twd97ToLatLon(x, y) {
  const a = 6378137;
  const f = 1 / 298.257222101;
  const b = a * (1 - f);
  const e2 = 1 - (b * b) / (a * a);
  const ep2 = e2 / (1 - e2);
  const k0 = 0.9999;
  const lon0 = (121 * Math.PI) / 180;
  const X = x - 250000;
  const M = y / k0;
  const mu = M / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256));
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const fp =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
  const C1 = ep2 * Math.cos(fp) ** 2;
  const T1 = Math.tan(fp) ** 2;
  const N1 = a / Math.sqrt(1 - e2 * Math.sin(fp) ** 2);
  const R1 = (a * (1 - e2)) / (1 - e2 * Math.sin(fp) ** 2) ** 1.5;
  const D = X / (N1 * k0);
  const lat =
    fp -
    ((N1 * Math.tan(fp)) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6) / 720);
  const lon =
    lon0 +
    (D -
      ((1 + 2 * T1 + C1) * D ** 3) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5) / 120) /
      Math.cos(fp);
  return [(lat * 180) / Math.PI, (lon * 180) / Math.PI];
}

function treeShape(type = '') {
  if (/椰|蒲葵|檳榔/.test(type)) return 3;
  if (/榕/.test(type)) return 1;
  if (/欖仁/.test(type)) return 4;
  if (/櫻|紫薇|羊蹄甲|木棉/.test(type)) return 5;
  if (/阿勃勒|欒樹|黃花風鈴/.test(type)) return 6;
  if (/楓香|黑板樹|白千層|落羽|羅漢松|龍柏|南洋杉|肯氏|竹柏/.test(type)) return 2;
  return 0;
}

const OPENDATA = resolve(ROOT, 'scripts/opendata');
function readOpenData(name) {
  const f = resolve(OPENDATA, `${name}.json`);
  if (!existsSync(f)) return null;
  return JSON.parse(readFileSync(f, 'utf8'));
}
const inBox = (lat, lon) => lat > BBOX.s && lat < BBOX.n && lon > BBOX.w && lon < BBOX.e;

async function main() {
  const osm = await fetchOsm();
  const nodes = new Map();
  osm.elements.filter((e) => e.type === 'node').forEach((n) => nodes.set(n.id, n));

  const roads = [];
  const buildings = [];
  const parks = [];
  const entrances = [];
  const stations = [];
  const sidewalks = [];
  const crossings = [];
  const trees = [];
  const lamps = [];
  const signals = [];
  const props = [];

  for (const el of osm.elements) {
    const t = el.tags ?? {};
    if (el.type === 'node') {
      if (t.railway === 'subway_entrance') {
        const [x, z] = proj(el.lat, el.lon);
        entrances.push([x, z, t.ref ?? '', t.name ?? t['name:zh'] ?? '']);
      } else if ((t.railway === 'station' || t.public_transport === 'station') && t.name) {
        const [x, z] = proj(el.lat, el.lon);
        if (
          t.station === 'subway' ||
          t.subway === 'yes' ||
          /站$|Station/.test(t.name) ||
          t.railway === 'station'
        )
          stations.push([x, z, t.name, t['name:en'] ?? '']);
      }
      continue;
    }
    if (el.type !== 'way' || !el.nodes) continue;
    const pts = el.nodes
      .map((id) => nodes.get(id))
      .filter(Boolean)
      .map((n) => proj(n.lat, n.lon));
    if (pts.length < 2) continue;

    if (t.highway === 'footway' && (t.footway === 'sidewalk' || t.footway === 'crossing')) {
      if (t.tunnel === 'yes' || t.bridge === 'yes' || t.indoor === 'yes') continue;
      (t.footway === 'sidewalk' ? sidewalks : crossings).push(flat(simplify(pts, 1)));
      continue;
    }
    if (t.highway && ROAD_KIND[t.highway] !== undefined) {
      if (t.area === 'yes' || t.tunnel === 'yes' || t.indoor === 'yes') continue;
      if (t.layer && Number(t.layer) < 0) continue;
      const kind = ROAD_KIND[t.highway];
      let w = ROAD_WIDTH[t.highway];
      if (t.lanes) w = Math.max(w * 0.5, Math.min(w * 1.4, Number(t.lanes) * 3.3 + 4));
      const s = simplify(pts, kind >= 5 ? 1.5 : 2);
      let len = 0;
      for (let i = 1; i < s.length; i += 1)
        len += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
      if ((kind === 6 && len < 35) || (kind === 4 && len < 30)) continue;
      roads.push([kind, Math.round(w * 10) / 10, t.name ?? '', flat(s)]);
    } else if (t.building && t.building !== 'no' && el.nodes[0] === el.nodes[el.nodes.length - 1]) {
      if (t.layer && Number(t.layer) < 0) continue;
      if (t.building === 'underground' || t.location === 'underground') continue;
      let ring = simplify(pts.slice(0, -1), 1.2);
      if (ring.length < 3) continue;
      const a = area(ring);
      if (Math.abs(a) < 30) continue;
      if (a < 0) ring = ring.reverse();
      const minH = t.min_height ? parseFloat(t.min_height) || 0 : 0;
      buildings.push([
        Math.round(buildingHeight(t)),
        Math.round(minH),
        t.name ?? '',
        flat(ring),
        buildingLevels(t),
      ]);
    } else if (
      (t.leisure || t.landuse || t.natural) &&
      el.nodes[0] === el.nodes[el.nodes.length - 1]
    ) {
      let ring = simplify(pts.slice(0, -1), 2);
      if (ring.length < 3 || Math.abs(area(ring)) < 150) continue;
      if (area(ring) < 0) ring = ring.reverse();
      const kind = t.natural === 'wood' || t.landuse === 'forest' || t.natural === 'scrub' ? 1 : 0;
      parks.push([kind, t.name ?? '', flat(ring)]);
    }
  }

  const detail = await fetchOsm(DETAIL_QUERY, DETAIL_CACHE);
  const dn = new Map();
  detail.elements.filter((e) => e.type === 'node').forEach((n) => dn.set(n.id, n));
  const PROP = { bench: 0, waste_basket: 1, vending_machine: 2, telephone: 3 };
  for (const el of detail.elements) {
    const t = el.tags ?? {};
    if (el.type === 'node') {
      const [x, z] = proj(el.lat, el.lon);
      if (t.natural === 'tree') trees.push(x, z);
      else if (t.highway === 'street_lamp') lamps.push(x, z);
      else if (t.highway === 'traffic_signals') signals.push(x, z);
      else if (t.amenity === 'bicycle_rental') props.push(4, x, z);
      else if (t.shop === 'convenience') props.push(5, x, z);
      else if (PROP[t.amenity] !== undefined) props.push(PROP[t.amenity], x, z);
    } else if (el.type === 'way' && t.natural === 'tree_row' && el.nodes) {
      const pts = el.nodes
        .map((id) => dn.get(id))
        .filter(Boolean)
        .map((n) => proj(n.lat, n.lon));
      for (let i = 0; i + 1 < pts.length; i += 1) {
        const [x0, z0] = pts[i];
        const [x1, z1] = pts[i + 1];
        const len = Math.hypot(x1 - x0, z1 - z0);
        const n = Math.max(1, Math.round(len / 7));
        for (let k = 0; k < n; k += 1)
          trees.push(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(z0 + ((z1 - z0) * k) / n));
      }
    }
  }

  const cityTrees = [];
  let treeSrc = 'osm';
  ['TaipeiTree', 'TaipeiParkTree'].forEach((name) => {
    const rows = readOpenData(name);
    if (!rows) return;
    treeSrc = 'taipei-opendata';
    rows.forEach((r) => {
      const [lat, lon] = twd97ToLatLon(Number(r.TWD97X), Number(r.TWD97Y));
      if (!inBox(lat, lon)) return;
      const [x, z] = proj(lat, lon);
      const h = Math.max(2, Math.min(25, Number(r.TreeHeight) || 7));
      cityTrees.push(x, z, Math.round(h * 10) / 10, treeShape(r.TreeType));
    });
  });
  const cityLamps = [];
  const lampRows = readOpenData('TaipeiLight');
  if (lampRows)
    lampRows.forEach((r) => {
      const [lat, lon] = twd97ToLatLon(Number(r.TWD97X), Number(r.TWD97Y));
      if (!inBox(lat, lon)) return;
      const [x, z] = proj(lat, lon);
      const h = Math.max(3, Math.min(14, Number(r.LightHeight) || 8));
      cityLamps.push(x, z, h, Math.max(1, Math.min(4, Number(r.Quantity) || 1)));
    });
  if (cityTrees.length) {
    trees.length = 0;
    trees.push(...cityTrees);
  } else {
    const osm = trees.splice(0);
    for (let i = 0; i < osm.length; i += 2) trees.push(osm[i], osm[i + 1], 7, 0);
  }
  if (cityLamps.length) {
    lamps.length = 0;
    lamps.push(...cityLamps);
  } else {
    const osm = lamps.splice(0);
    for (let i = 0; i < osm.length; i += 2) lamps.push(osm[i], osm[i + 1], 8, 1);
  }

  const out = {
    attribution: '© OpenStreetMap contributors (ODbL)',
    origin: ORIGIN,
    bbox: BBOX,
    roads,
    buildings,
    parks,
    entrances,
    stations,
    sidewalks,
    crossings,
    treeSource: treeSrc,
    trees,
    lamps,
    signals,
    props,
  };
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out));
  const kb = (JSON.stringify(out).length / 1024).toFixed(0);
  console.log(
    `roads ${roads.length}, buildings ${buildings.length}, parks ${parks.length}, entrances ${entrances.length}, stations ${stations.length}, sidewalks ${sidewalks.length}, crossings ${crossings.length}, trees ${trees.length / 4} (${treeSrc}), lamps ${lamps.length / 4}, signals ${signals.length / 2}, props ${props.length / 3} → ${kb} KB`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
