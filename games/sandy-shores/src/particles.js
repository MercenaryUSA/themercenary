import * as THREE from 'three';

const N = 5000;

export class Particles {
  constructor(scene, sand) {
    this.sand = sand;
    this.pos = new Float32Array(N * 3);
    this.col = new Float32Array(N * 3);
    this.vel = new Float32Array(N * 3);
    this.life = new Float32Array(N);
    for (let i = 0; i < N; i++) this.pos[i * 3 + 1] = -999;
    this.next = 0;
    this.alive = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.075, vertexColors: true, sizeAttenuation: true }));
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  emit(x, y, z, vx, vy, vz, life, r, g, b) {
    const i = this.next; this.next = (i + 1) % N;
    const o = i * 3;
    this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
    this.vel[o] = vx; this.vel[o + 1] = vy; this.vel[o + 2] = vz;
    this.col[o] = r; this.col[o + 1] = g; this.col[o + 2] = b;
    this.life[i] = life;
  }
  sandGrain(x, y, z, vx, vy, vz, life = 1.2) {
    const s = 0.85 + Math.random() * 0.25;
    this.emit(x, y, z, vx, vy, vz, life, 0.95 * s, 0.8 * s, 0.55 * s);
  }
  droplet(x, y, z, vx, vy, vz, life = 1.0) {
    this.emit(x, y, z, vx, vy, vz, life, 0.75, 0.93, 1.0);
  }
  burst(x, y, z, radius, count, power = 2) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      this.sandGrain(x + c * radius, y + Math.random() * 0.3, z + s * radius,
        c * power * (0.4 + Math.random()), 1 + Math.random() * power, s * power * (0.4 + Math.random()), 0.9);
    }
  }

  update(dt) {
    const { pos, vel, life, sand } = this;
    let alive = 0;
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) continue;
      const o = i * 3;
      vel[o + 1] -= 14 * dt;
      pos[o] += vel[o] * dt; pos[o + 1] += vel[o + 1] * dt; pos[o + 2] += vel[o + 2] * dt;
      life[i] -= dt;
      if (life[i] <= 0 || (vel[o + 1] < 0 && pos[o + 1] < sand.heightAt(pos[o], pos[o + 2]))) {
        life[i] = 0; pos[o + 1] = -999;
      } else alive++;
    }
    if (alive || this.alive) {
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.color.needsUpdate = true;
    }
    this.alive = alive;
  }
}
