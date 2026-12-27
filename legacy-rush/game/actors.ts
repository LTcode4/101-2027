import {
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  Vector3,
  Euler,
  BoxGeometry,
  RingGeometry,
} from 'three';
import type { ActorKind } from './events';
import {
  createBear,
  createCat,
  createDamperBall,
  createDrunk,
  createGhost,
  createPolice,
  createRat,
  createSelfieCrowd,
  createShiba,
  createStall,
  createUfo,
  personGeometry,
  pigeonGeometry,
} from './models';
import { createDitherMaterial, createGlowMaterial, Tint } from './dither';

export interface Actor {
  kind: ActorKind;
  root: Object3D;
  /** 0 進場中、1 事件進行、2 退場 */
  phase: number;
  t: number;
  leaveT: number;
  update(dt: number, t: number, player: Vector3, ahead: Vector3): void;
}

const m4 = new Matrix4();
const q = new Quaternion();
const e = new Euler();
const v = new Vector3();
const one = new Vector3(1, 1, 1);

function face(obj: Object3D, target: Vector3) {
  obj.rotation.y = Math.atan2(target.x - obj.position.x, target.z - obj.position.z) + Math.PI;
}

/** 依事件種類生出 3D 角色，放在主角附近並做簡單動畫 */
export function spawnActor(kind: ActorKind, player: Vector3, ahead: Vector3): Actor | null {
  const side = new Vector3(-(ahead.z - player.z), 0, ahead.x - player.x).normalize();
  const fwd = new Vector3(ahead.x - player.x, 0, ahead.z - player.z).normalize();
  const root = new Group();
  const actor: Actor = { kind, root, phase: 0, t: 0, leaveT: 0, update: () => {} };
  const place = (o: Object3D, f: number, s: number) =>
    o.position.set(player.x + fwd.x * f + side.x * s, 0, player.z + fwd.z * f + side.z * s);

  switch (kind) {
    case 'shiba': {
      const dog = createShiba();
      dog.scale.setScalar(1.6);
      place(dog, 14, 4);
      root.add(dog);
      actor.update = (dt, t, p) => {
        const target = v.set(p.x + Math.sin(t * 2) * 1.6, 0, p.z + Math.cos(t * 2) * 1.6);
        dog.position.lerp(target, Math.min(1, dt * (actor.phase === 2 ? 0 : 4)));
        if (actor.phase === 2) dog.position.addScaledVector(fwd, dt * 12);
        dog.position.y = Math.abs(Math.sin(t * 10)) * 0.4;
        face(dog, actor.phase === 2 ? v.copy(dog.position).add(fwd) : p);
      };
      break;
    }
    case 'pigeons': {
      const n = 60;
      const im = new InstancedMesh(
        pigeonGeometry(),
        createDitherMaterial({ albedo: 0.85, tint: 'blue', emissive: 0.1 }),
        n,
      );
      im.frustumCulled = false;
      const seeds = Array.from({ length: n }, () => [
        Math.random() * 6,
        2 + Math.random() * 4,
        0.5 + Math.random() * 2.5,
      ]);
      root.add(im);
      actor.update = (dt, t, p) => {
        const up = actor.phase === 2 ? actor.leaveT * 15 : 0;
        seeds.forEach(([a, r, h], i) => {
          const ang = a + t * (1.2 + (i % 5) * 0.2);
          const rr = r * Math.min(1, 0.3 + actor.t);
          e.set(0, -ang, Math.sin(t * 20 + i) * 0.4);
          q.setFromEuler(e);
          v.set(
            p.x + Math.cos(ang) * rr,
            0.5 + h + Math.sin(t * 3 + i) * 0.5 + up,
            p.z + Math.sin(ang) * rr,
          );
          m4.compose(v, q, one);
          im.setMatrixAt(i, m4);
        });
        im.instanceMatrix.needsUpdate = true;
      };
      break;
    }
    case 'bear': {
      const bear = createBear();
      bear.scale.setScalar(1.3);
      place(bear, 9, -4);
      root.add(bear);
      actor.update = (dt, t, p) => {
        if (actor.phase < 2) {
          const target = v.set(p.x + fwd.x * 2, 0, p.z + fwd.z * 2);
          bear.position.lerp(target, Math.min(1, dt * 1.2));
        } else bear.position.addScaledVector(side, -dt * 6);
        bear.rotation.z = Math.sin(t * 5) * 0.12;
        face(bear, p);
      };
      break;
    }
    case 'cat': {
      const cat = createCat();
      cat.scale.setScalar(2.2);
      place(cat, 3, 0);
      root.add(cat);
      actor.update = (dt, t, p) => {
        face(cat, p);
        cat.children[6].rotation.z = Math.sin(t * 3) * 0.6;
        if (actor.phase === 2) cat.position.addScaledVector(side, dt * 8);
      };
      break;
    }
    case 'rat': {
      const rat = createRat();
      rat.scale.setScalar(2.4);
      root.add(rat);
      actor.update = (dt, t, p) => {
        const a = t * 3.2;
        const r = actor.phase === 2 ? 2.4 + actor.leaveT * 20 : 2.4;
        rat.position.set(
          p.x + Math.cos(a) * r,
          Math.abs(Math.sin(t * 14)) * 0.15,
          p.z + Math.sin(a) * r,
        );
        rat.rotation.y = -a;
      };
      break;
    }
    case 'ghost': {
      const ghost = createGhost();
      ghost.scale.setScalar(1.15);
      // 出現在主角背後（往鏡頭這邊）
      place(ghost, -2, 0.5);
      root.add(ghost);
      actor.update = (dt, t, p) => {
        ghost.position.x += (p.x - fwd.x * 1.8 - ghost.position.x) * dt * 2;
        ghost.position.z += (p.z - fwd.z * 1.8 - ghost.position.z) * dt * 2;
        ghost.position.y =
          0.4 + Math.sin(t * 2) * 0.25 + (actor.phase === 2 ? actor.leaveT * 8 : 0);
        ghost.visible = Math.random() > (actor.phase === 2 ? 0.5 : 0.06);
        face(ghost, p);
      };
      break;
    }
    case 'drunk': {
      const d = createDrunk();
      d.scale.setScalar(1.2);
      place(d, 8, 2);
      root.add(d);
      actor.update = (dt, t, p) => {
        if (actor.phase < 2) {
          v.set(p.x + fwd.x * 1.2, 0, p.z + fwd.z * 1.2);
          d.position.lerp(v, Math.min(1, dt * 2.5));
        } else d.position.addScaledVector(side, dt * 4);
        d.rotation.z = Math.sin(t * 3) * 0.25;
        d.position.y = 0;
        face(d, p);
      };
      break;
    }
    case 'ufo': {
      const u = createUfo();
      u.position.set(player.x, 60, player.z);
      root.add(u);
      actor.update = (dt, t, p) => {
        const targetY = actor.phase === 2 ? 160 : 14;
        u.position.x += (p.x - u.position.x) * dt * 2;
        u.position.z += (p.z - u.position.z) * dt * 2;
        u.position.y += (targetY - u.position.y) * dt * 1.5;
        u.scale.setScalar(0.45);
        u.rotation.y = t * 2;
        const beam = u.getObjectByName('beam');
        if (beam) beam.visible = Math.sin(t * 25) > -0.6;
      };
      break;
    }
    case 'damper': {
      const ball = createDamperBall();
      ball.scale.setScalar(0.55);
      const from = new Vector3(22, 0, 15);
      const dir = new Vector3(player.x - from.x, 0, player.z - from.z);
      const startDist = Math.min(40, dir.length());
      dir.normalize();
      ball.position.copy(player).addScaledVector(dir, -startDist);
      root.add(ball);
      actor.update = (dt, t, p) => {
        if (actor.phase < 2) {
          v.set(p.x, 0, p.z);
          ball.position.lerp(v, Math.min(1, dt * 1.2));
        }
        ball.rotation.x += dt * 3;
        ball.position.y = Math.abs(Math.sin(t * 4)) * 0.8;
      };
      break;
    }
    case 'selfie': {
      const s = createSelfieCrowd();
      place(s, 2, 0);
      root.add(s);
      actor.update = (dt, t, p) => {
        s.position.x += (p.x - s.position.x) * dt * 3;
        s.position.z += (p.z - s.position.z) * dt * 3;
        s.rotation.y = t * 0.8;
        if (actor.phase === 2) s.scale.setScalar(1 + actor.leaveT * 3);
      };
      break;
    }
    case 'police': {
      const pol = createPolice();
      place(pol, 4, 0);
      root.add(pol);
      actor.update = (dt, t, p) => {
        face(pol, p);
        pol.children[0].rotation.z = Math.sin(t * 8) * 0.1;
      };
      break;
    }
    case 'stall': {
      const st = createStall('gold');
      place(st, 3.5, 3.5);
      face(st, player);
      root.add(st);
      actor.update = () => {};
      break;
    }
    case 'friends':
    case 'fans': {
      const tint: Tint = kind === 'fans' ? 'pink' : 'purple';
      const mat = createDitherMaterial({ tint, albedo: 0.95, emissive: 0.15, ink: true });
      const geo = personGeometry(true);
      const n = kind === 'fans' ? 14 : 6;
      const people: Mesh[] = [];
      for (let i = 0; i < n; i += 1) {
        const m = new Mesh(geo, mat);
        root.add(m);
        people.push(m);
      }
      actor.update = (dt, t, p) => {
        people.forEach((m, i) => {
          const a = (i / n) * Math.PI * 2 + t * (kind === 'fans' ? 1.4 : 0.3);
          const r = (kind === 'fans' ? 1.9 : 1.6) + (actor.phase === 2 ? actor.leaveT * 12 : 0);
          m.position.set(
            p.x + Math.cos(a) * r,
            Math.abs(Math.sin(t * 9 + i)) * 0.5,
            p.z + Math.sin(a) * r,
          );
          face(m, p);
        });
      };
      break;
    }
    case 'phone': {
      const ph = new Mesh(
        new BoxGeometry(1.2, 2.2, 0.15),
        createGlowMaterial('red', { emissive: 0.6, glow: true }),
      );
      root.add(ph);
      actor.update = (dt, t, p) => {
        ph.position.set(p.x, 4.2 + Math.sin(t * 3) * 0.2, p.z);
        ph.rotation.y = t;
        ph.visible = Math.sin(t * 12) > -0.3;
      };
      break;
    }
    case 'clock': {
      const ring = new Mesh(
        new RingGeometry(3, 3.6, 32),
        createGlowMaterial('gold', { emissive: 0.7, glow: true }),
      );
      const hand = new Mesh(
        new BoxGeometry(0.2, 2.8, 0.1),
        createGlowMaterial('white', { emissive: 0.8 }),
      );
      hand.geometry.translate(0, 1.4, 0);
      const g = new Group();
      g.add(ring, hand);
      root.add(g);
      actor.update = (dt, t, p) => {
        g.position.set(p.x, 5, p.z);
        g.lookAt(p.x, 5, p.z + 10);
        g.rotation.x = -0.9;
        hand.rotation.z = t * 8;
      };
      break;
    }
    default:
      return null;
  }
  return actor;
}
