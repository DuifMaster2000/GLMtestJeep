// world.js — Procedurally generated forest with a winding gravel road.
window.buildWorld = (function () {

  // Lightweight 2D value-noise (deterministic, seedable)
  function makeNoise(seed) {
    const perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    let s = seed | 0 || 1;
    function rand() {
      s = (s * 1664525 + 1013904223) | 0;
      return ((s >>> 0) / 4294967296);
    }
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = p[i]; p[i] = p[j]; p[j] = t;
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function grad(h, x, y) {
      const u = (h & 1) ? x : -x;
      const v = (h & 2) ? y : -y;
      return u + v;
    }
    return function (x, y) {
      const X = Math.floor(x) & 255;
      const Y = Math.floor(y) & 255;
      x -= Math.floor(x);
      y -= Math.floor(y);
      const u = fade(x), v = fade(y);
      const A = perm[X] + Y, B = perm[X + 1] + Y;
      return lerp(
        lerp(grad(perm[A], x, y), grad(perm[B], x - 1, y), u),
        lerp(grad(perm[A + 1], x, y - 1), grad(perm[B + 1], x - 1, y - 1), u),
        v
      );
    };
  }

  // Build a winding road spline (centerline sampled along +Z direction).
  // Returns array of {x, z} points, plus a function for lateral offset.
  function buildRoadPath(seed, length, segments) {
    const noise = makeNoise(seed);
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const z = -t * length;
      // road curves left/right using noise
      const x = Math.sin(t * 6) * 6 + noise(t * 2, 0) * 8;
      pts.push(new THREE.Vector2(x, z));
    }
    return pts;
  }

  // For a given z, find nearest road segment and return the road's x position.
  function roadXAt(path, z) {
    // path is sorted by decreasing z (z=0 at start, z=-length at end)
    if (z > 0) return path[0].x;
    if (z < -1000) return path[path.length - 1].x;
    // linear scan (could binary search)
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1];
      if (z <= a.y && z >= b.y) {
        const t = (a.y - z) / (a.y - b.y || 1);
        return a.x + (b.x - a.x) * t;
      }
    }
    return path[path.length - 1].x;
  }

  function buildPineTree(textures, height) {
    const g = new THREE.Group();
    // trunk
    const trunkH = height * 0.35;
    const trunkGeo = new THREE.CylinderGeometry(0.12, 0.2, trunkH, 8);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x4a3526, roughness: 0.9, map: textures.bark
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    g.add(trunk);
    // foliage: stacked cones (3 levels)
    const folMat = new THREE.MeshStandardMaterial({
      color: 0x1f3d22, roughness: 0.85, map: textures.leavesPine,
      flatShading: false
    });
    const levels = 3;
    for (let i = 0; i < levels; i++) {
      const r = (height * 0.55) * (1 - i * 0.2);
      const h = (height * 0.4);
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 8),
        folMat
      );
      cone.position.y = trunkH + i * (h * 0.55);
      cone.castShadow = true;
      g.add(cone);
    }
    return g;
  }

  function buildBroadleafTree(textures, height) {
    const g = new THREE.Group();
    const trunkH = height * 0.4;
    const trunkGeo = new THREE.CylinderGeometry(0.15, 0.25, trunkH, 8);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5a4030, roughness: 0.9, map: textures.bark
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    g.add(trunk);
    // foliage: 3-4 spheres
    const folMat = new THREE.MeshStandardMaterial({
      color: 0x2d5230, roughness: 0.9, map: textures.leavesBroad
    });
    const ballCount = 4;
    for (let i = 0; i < ballCount; i++) {
      const r = height * (0.25 + Math.random() * 0.1);
      const ball = new THREE.Mesh(
        new THREE.IcosahedronGeometry(r, 1),
        folMat
      );
      const ang = (i / ballCount) * Math.PI * 2;
      ball.position.set(
        Math.cos(ang) * height * 0.15,
        trunkH + height * 0.25 + Math.sin(i) * height * 0.1,
        Math.sin(ang) * height * 0.15
      );
      ball.castShadow = true;
      g.add(ball);
    }
    return g;
  }

  function buildRock(scale) {
    const geo = new THREE.DodecahedronGeometry(scale, 0);
    // perturb vertices for natural look
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const n = 0.7 + Math.random() * 0.5;
      pos.setXYZ(i, x * n, y * n, z * n);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x6b6b6b, roughness: 0.95, metalness: 0.05,
      flatShading: true
    });
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function buildBush(scale) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x2a4020, roughness: 0.9, flatShading: true
    });
    for (let i = 0; i < 4; i++) {
      const r = scale * (0.4 + Math.random() * 0.4);
      const ball = new THREE.Mesh(
        new THREE.IcosahedronGeometry(r, 0),
        mat
      );
      ball.position.set(
        (Math.random() - 0.5) * scale,
        r * 0.7,
        (Math.random() - 0.5) * scale
      );
      ball.castShadow = true;
      g.add(ball);
    }
    return g;
  }

  function buildGrassClump(textures) {
    // Cross-billboard grass tuft
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      map: textures.grassBlade,
      transparent: true,
      alphaTest: 0.3,
      side: THREE.DoubleSide,
      roughness: 0.9
    });
    for (let i = 0; i < 2; i++) {
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.4, 0.4),
        mat
      );
      plane.rotation.y = i * Math.PI / 2;
      plane.position.y = 0.2;
      g.add(plane);
    }
    return g;
  }

  return function (textures, opts) {
    opts = opts || {};
    const seed = opts.seed || 1337;
    const worldSize = opts.size || 400;       // total span (meters)
    const roadLength = opts.roadLength || 1000;
    const halfWorld = worldSize / 2;

    const group = new THREE.Group();
    const noise = makeNoise(seed);

    // ---------- Build road path FIRST so terrain can flatten around it ----------
    const path = buildRoadPath(seed, roadLength, 200);
    const roadWidth = 5.5;

    // Smooth road height function (gentle rolling hills along the road)
    function roadHeightAt(z) {
      return Math.sin(z * 0.008) * 2.5
           + Math.sin(z * 0.023) * 1.2
           + noise(z * 0.01, 0) * 1.0;
    }

    // Terrain height with flattening near road
    const heightAt = function (x, z) {
      // base rolling hills
      const baseH = noise(x * 0.02, z * 0.02) * 4
                  + noise(x * 0.05, z * 0.05) * 1.5
                  + noise(x * 0.1, z * 0.1) * 0.5;
      // Flatten near road
      const rx = roadXAt(path, z);
      const distToRoad = Math.abs(x - rx);
      const flattenRadius = roadWidth * 1.4 + 2;
      if (distToRoad < flattenRadius) {
        const t = distToRoad / flattenRadius;
        const flatness = 1 - t;
        // smoothstep
        const blend = flatness * flatness * (3 - 2 * flatness);
        const roadH = roadHeightAt(z);
        return baseH * (1 - blend) + roadH * blend;
      }
      return baseH;
    };

    // ---------- Terrain (heightmap-based, displaced plane) ----------
    const terrainSegs = 256;
    const terrainGeo = new THREE.PlaneGeometry(worldSize, worldSize, terrainSegs, terrainSegs);
    terrainGeo.rotateX(-Math.PI / 2);
    const tpos = terrainGeo.attributes.position;
    for (let i = 0; i < tpos.count; i++) {
      const x = tpos.getX(i);
      const z = tpos.getZ(i);
      tpos.setY(i, heightAt(x, z));
    }
    terrainGeo.computeVertexNormals();
    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0x4d5a32, roughness: 1.0, metalness: 0.0
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    group.add(terrain);

    // ---------- Road (gravel ribbon following spline, on flattened terrain) ----------
    const roadSegs = 600;
    const roadGeo = new THREE.BufferGeometry();
    const roadVerts = [];
    const roadUvs = [];
    const roadIndices = [];
    for (let i = 0; i <= roadSegs; i++) {
      const t = i / roadSegs;
      const idx = t * (path.length - 1);
      const i0 = Math.floor(idx);
      const i1 = Math.min(i0 + 1, path.length - 1);
      const f = idx - i0;
      const p0 = path[i0], p1 = path[i1];
      const cx = p0.x + (p1.x - p0.x) * f;
      const cz = p0.y + (p1.y - p0.y) * f;
      // tangent
      const dx = p1.x - p0.x, dz = p1.y - p0.y;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len;
      // left & right edge
      const lx = cx + nx * roadWidth / 2, lz = cz + nz * roadWidth / 2;
      const rx = cx - nx * roadWidth / 2, rz = cz - nz * roadWidth / 2;
      // Road surface sits at roadHeightAt (terrain is flattened to same height).
      // Add small +0.05 to avoid z-fighting at the seams.
      const y = roadHeightAt(cz) + 0.05;
      roadVerts.push(lx, y, lz);
      roadVerts.push(rx, y, rz);
      roadUvs.push(0, t * 60);
      roadUvs.push(1, t * 60);
      if (i < roadSegs) {
        const a = i * 2;
        roadIndices.push(a, a + 1, a + 2);
        roadIndices.push(a + 1, a + 3, a + 2);
      }
    }
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();
    const gravelMat = new THREE.MeshStandardMaterial({
      map: textures.gravel,
      normalMap: textures.gravelNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.95, metalness: 0.0
    });
    textures.gravel.repeat.set(6, 60);
    textures.gravelNormal.repeat.set(6, 60);
    const road = new THREE.Mesh(roadGeo, gravelMat);
    road.receiveShadow = true;
    group.add(road);

    // ---------- Roadside dust/edge fade (subtle darker band) ----------
    // (Skipped for performance; gravel normal map already gives edge feel.)

    // ---------- Scattered trees, rocks, bushes ----------
    // Concentrate trees along the road corridor for a forested trail feel.
    let s = seed + 1;
    function rng() {
      s = (s * 1664525 + 1013904223) | 0;
      return ((s >>> 0) / 4294967296);
    }

    // Place trees in a corridor ±80m from the road centerline, along full length.
    const treeCount = 1800;
    const corridorHalf = 80;
    const placedTrees = [];
    for (let i = 0; i < treeCount; i++) {
      const t = rng();              // 0..1 along road
      const z = -t * roadLength;
      const rx = roadXAt(path, z);
      const side = rng() > 0.5 ? 1 : -1;
      const offset = roadWidth * 0.7 + 1.5 + rng() * corridorHalf;
      const x = rx + side * offset;
      if (Math.abs(x) > halfWorld - 5) continue;
      placedTrees.push({ x, z });
    }

    // Build & place trees individually (each tree can be slightly different)
    for (const p of placedTrees) {
      const isPine = rng() > 0.35;
      const h = 5 + rng() * 7;
      const tree = isPine ? buildPineTree(textures, h) : buildBroadleafTree(textures, h);
      const y = heightAt(p.x, p.z);
      tree.position.set(p.x, y, p.z);
      tree.rotation.y = rng() * Math.PI * 2;
      const sc = 0.7 + rng() * 0.6;
      tree.scale.setScalar(sc);
      group.add(tree);
    }

    // Rocks scattered along roadside & forest floor
    const rockCount = 400;
    for (let i = 0; i < rockCount; i++) {
      const t = rng();
      const z = -t * roadLength;
      const rx = roadXAt(path, z);
      const side = rng() > 0.5 ? 1 : -1;
      const offset = roadWidth * 0.7 + rng() * corridorHalf;
      const x = rx + side * offset;
      if (Math.abs(x) > halfWorld - 5) continue;
      const sc = 0.3 + rng() * 1.8;
      const rock = buildRock(sc);
      rock.position.set(x, heightAt(x, z) + sc * 0.2, z);
      rock.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      group.add(rock);
    }

    // Bushes near roadside
    const bushCount = 400;
    for (let i = 0; i < bushCount; i++) {
      const t = rng();
      const z = -t * roadLength;
      const rx = roadXAt(path, z);
      const side = rng() > 0.5 ? 1 : -1;
      const offset = roadWidth * 0.7 + 0.5 + rng() * 6;
      const x = rx + side * offset;
      if (Math.abs(x) > halfWorld - 5) continue;
      const sc = 0.5 + rng() * 0.9;
      const bush = buildBush(sc);
      bush.position.set(x, heightAt(x, z), z);
      bush.rotation.y = rng() * Math.PI * 2;
      group.add(bush);
    }

    // Grass clumps scattered
    const grassCount = 600;
    for (let i = 0; i < grassCount; i++) {
      const t = rng();
      const z = -t * roadLength;
      const rx = roadXAt(path, z);
      const side = rng() > 0.5 ? 1 : -1;
      const offset = roadWidth * 0.7 + 1 + rng() * 20;
      const x = rx + side * offset;
      if (Math.abs(x) > halfWorld - 5) continue;
      const clump = buildGrassClump(textures);
      clump.position.set(x, heightAt(x, z), z);
      clump.rotation.y = rng() * Math.PI * 2;
      group.add(clump);
    }

    // ---------- Distant tree line (low-detail billboards around horizon) ----------
    // Skip for now — fog + terrain edge handles horizon.

    return {
      group,
      heightAt,
      roadHeightAt,
      roadXAt: (z) => roadXAt(path, z),
      path,
      roadWidth
    };
  };
})();
