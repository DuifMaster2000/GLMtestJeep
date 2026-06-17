// main.js — Entry point: scene setup, driving physics, camera, HUD.
(function () {
  let scene, camera, renderer, clock;
  let jeep, world;
  let headlightsOn = true;
  const headlights = [];
  let particles = []; // dust kicked up from tires
  let particleSystem;

  // Driving state
  const drive = {
    speed: 0,           // m/s along forward axis
    steering: 0,        // current steer angle (radians, front wheels)
    steerTarget: 0,
    throttle: 0,        // -1..1
    brake: 0,
    handbrake: false,
    gear: 1,            // 1 = forward, -1 = reverse, 0 = neutral
    heading: 0,         // yaw radians
    position: new THREE.Vector3(0, 0, 0),
    wheelRotation: 0,
    bodyPitch: 0,
    bodyRoll: 0,
    bodyPitchVel: 0,
    bodyRollVel: 0,
    rpm: 0
  };

  // Vehicle tuning (Jeep Wrangler-ish)
  const PARAMS = {
    maxSpeed: 22,        // m/s (~80 km/h on gravel)
    maxReverse: 8,
    accel: 8,            // m/s^2
    brakeForce: 18,
    engineBrake: 2,
    rollingResistance: 0.6,
    maxSteer: 0.55,      // radians
    steerSpeed: 3.0,
    steerReturn: 4.0,
    wheelBase: 2.7,
    trackWidth: 2.1,
    downforce: 0.02
  };

  const keys = {};

  function init() {
    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9bb5cc);
    scene.fog = new THREE.Fog(0x9bb5cc, 60, 280);

    // Camera
    camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1000);
    camera.position.set(0, 4, -8);

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    document.getElementById('container').appendChild(renderer.domElement);

    clock = new THREE.Clock();

    // Textures
    const textures = window.makeTextures();

    // Sky (gradient dome)
    buildSky();

    // Lighting
    buildLights();

    // World (terrain spans 1000m so the 800m road fits inside)
    world = window.buildWorld(textures, { seed: 1337, size: 1000, roadLength: 800 });
    scene.add(world.group);

    // Jeep — start at z=0, facing -Z (heading = π) so it drives along the road
    jeep = window.buildJeep(textures);
    const startZ = 0;
    const startRoadX = world.roadXAt(startZ);
    const startY = world.roadHeightAt(startZ) + 0.05;
    jeep.position.set(startRoadX, startY, startZ);
    scene.add(jeep);
    drive.position.set(startRoadX, startY, startZ);
    drive.heading = Math.PI; // face -Z so the road is ahead

    // Headlights (actual SpotLights for night/evening ambience)
    addHeadlights();

    // Dust particles behind wheels
    setupParticles();

    // Events
    addEventListener('resize', onResize);
    addEventListener('keydown', onKeyDown);
    addEventListener('keyup', onKeyUp);

    // HUD
    setupHUD();

    // Start
    animate();
  }

  function buildSky() {
    // gradient sky dome
    const skyGeo = new THREE.SphereGeometry(500, 32, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        topColor: { value: new THREE.Color(0x4a78b8) },
        bottomColor: { value: new THREE.Color(0xc7d8e5) },
        offset: { value: 80 },
        exponent: { value: 0.7 }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPosition = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float offset;
        uniform float exponent;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
          float t = max(pow(max(h, 0.0), exponent), 0.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
        }`
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Sun disc glow (small bright sphere far away)
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(15, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff4d0, fog: false })
    );
    sunDisc.position.set(-180, 120, -300);
    scene.add(sunDisc);
    // halo
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(30, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0xfff0c0, transparent: true, opacity: 0.2, fog: false
      })
    );
    halo.position.copy(sunDisc.position);
    scene.add(halo);
  }

  function buildLights() {
    // Hemisphere light (sky/ground bounce)
    const hemi = new THREE.HemisphereLight(0xbcd6ef, 0x4a5a32, 0.55);
    scene.add(hemi);

    // Sun (directional)
    const sun = new THREE.DirectionalLight(0xfff2d5, 1.4);
    sun.position.set(-80, 100, -60);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 300;
    sun.shadow.camera.left = -60;
    sun.shadow.camera.right = 60;
    sun.shadow.camera.top = 60;
    sun.shadow.camera.bottom = -60;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.04;
    scene.add(sun);
    scene.add(sun.target);
    jeep && (sun.target = jeep); // will reassign after jeep exists
    scene.userData.sun = sun;
  }

  function addHeadlights() {
    const lightL = new THREE.SpotLight(0xfff6e0, 1.5, 35, Math.PI / 6, 0.4, 1.2);
    lightL.position.set(-0.6, 1.0, -2.2);
    lightL.target.position.set(-1.2, -2, -12);
    jeep.add(lightL);
    jeep.add(lightL.target);
    headlights.push(lightL);

    const lightR = new THREE.SpotLight(0xfff6e0, 1.5, 35, Math.PI / 6, 0.4, 1.2);
    lightR.position.set(0.6, 1.0, -2.2);
    lightR.target.position.set(1.2, -2, -12);
    jeep.add(lightR);
    jeep.add(lightR.target);
    headlights.push(lightR);
  }

  function setupParticles() {
    const count = 500;
    const positions = new Float32Array(count * 3);
    const life = new Float32Array(count);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      life[i] = 0;
      positions[i * 3] = 0;
      positions[i * 3 + 1] = -100; // hidden
      positions[i * 3 + 2] = 0;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // create circular dust sprite
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(200,180,150,0.9)');
    g.addColorStop(0.5, 'rgba(180,160,130,0.5)');
    g.addColorStop(1, 'rgba(180,160,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);

    const mat = new THREE.PointsMaterial({
      size: 3.0,
      map: tex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.NormalBlending,
      color: 0xc8b896
    });
    particleSystem = new THREE.Points(geo, mat);
    particleSystem.userData = { life, vel, count, next: 0 };
    scene.add(particleSystem);
  }

  function emitDust(x, y, z) {
    const ud = particleSystem.userData;
    const i = ud.next;
    ud.next = (ud.next + 1) % ud.count;
    const pos = particleSystem.geometry.attributes.position;
    pos.array[i * 3] = x + (Math.random() - 0.5) * 0.6;
    pos.array[i * 3 + 1] = y + 0.15;
    pos.array[i * 3 + 2] = z + (Math.random() - 0.5) * 0.6;
    ud.vel[i * 3] = (Math.random() - 0.5) * 2.0;
    ud.vel[i * 3 + 1] = 1.0 + Math.random() * 1.5;
    ud.vel[i * 3 + 2] = (Math.random() - 0.5) * 2.0;
    ud.life[i] = 1.5;
    pos.needsUpdate = true;
  }

  function updateParticles(dt) {
    const ud = particleSystem.userData;
    const pos = particleSystem.geometry.attributes.position;
    for (let i = 0; i < ud.count; i++) {
      if (ud.life[i] > 0) {
        ud.life[i] -= dt * 0.6;
        pos.array[i * 3]     += ud.vel[i * 3] * dt;
        pos.array[i * 3 + 1] += ud.vel[i * 3 + 1] * dt;
        pos.array[i * 3 + 2] += ud.vel[i * 3 + 2] * dt;
        ud.vel[i * 3 + 1] -= 0.8 * dt; // gentle gravity
        // spread sideways
        ud.vel[i * 3] *= (1 - 0.5 * dt);
        ud.vel[i * 3 + 2] *= (1 - 0.5 * dt);
        if (ud.life[i] <= 0) {
          pos.array[i * 3 + 1] = -100; // hide
        }
      }
    }
    pos.needsUpdate = true;
  }

  // ---------- Input ----------
  function onKeyDown(e) {
    keys[e.code] = true;
    if (e.code === 'KeyH') {
      headlightsOn = !headlightsOn;
      headlights.forEach(l => l.visible = headlightsOn);
    }
    if (e.code === 'KeyR') {
      // reset to road — face -Z so road is ahead (matches initial heading)
      const z = 0;
      const rx = world.roadXAt(z);
      const ry = world.roadHeightAt(z) + 0.05;
      drive.position.set(rx, ry, z);
      drive.speed = 0;
      drive.heading = Math.PI;
      drive.steering = 0;
      drive.bodyPitch = 0;
      drive.bodyRoll = 0;
    }
    if (e.code === 'KeyC') {
      cycleCamera();
    }
  }
  function onKeyUp(e) { keys[e.code] = false; }

  let cameraMode = 0; // 0 = chase, 1 = hood, 2 = far
  function cycleCamera() { cameraMode = (cameraMode + 1) % 3; }

  function onResize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  }

  // ---------- HUD ----------
  function setupHUD() {
    // Build speedometer as SVG
    const hud = document.getElementById('hud');
    hud.innerHTML = `
      <div id="speedo">
        <svg viewBox="0 0 200 200" width="220" height="220">
          <defs>
            <linearGradient id="needle" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#ff4020"/>
              <stop offset="100%" stop-color="#ffb060"/>
            </linearGradient>
          </defs>
          <circle cx="100" cy="100" r="92" fill="rgba(10,10,12,0.7)" stroke="#444" stroke-width="2"/>
          <circle cx="100" cy="100" r="86" fill="none" stroke="#222" stroke-width="6"/>
          ${(() => {
            let ticks = '';
            for (let i = 0; i <= 10; i++) {
              const a = -Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
              const x1 = 100 + Math.cos(a) * 78;
              const y1 = 100 + Math.sin(a) * 78;
              const x2 = 100 + Math.cos(a) * 70;
              const y2 = 100 + Math.sin(a) * 70;
              const col = i >= 8 ? '#ff4030' : '#888';
              ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${i % 2 === 0 ? 3 : 1.5}"/>`;
              if (i % 2 === 0) {
                const tx = 100 + Math.cos(a) * 58;
                const ty = 100 + Math.sin(a) * 58 + 4;
                ticks += `<text x="${tx}" y="${ty}" fill="#aaa" font-size="11" text-anchor="middle" font-family="monospace">${i * 10}</text>`;
              }
            }
            return ticks;
          })()}
          <g id="needle-group" transform="rotate(-135 100 100)">
            <polygon points="100,100 96,100 100,18 104,100" fill="url(#needle)"/>
            <circle cx="100" cy="100" r="6" fill="#222" stroke="#666" stroke-width="1.5"/>
          </g>
          <text x="100" y="140" fill="#fff" font-size="14" text-anchor="middle" font-family="monospace">km/h</text>
          <text id="speed-text" x="100" y="160" fill="#ffaa44" font-size="22" text-anchor="middle" font-family="monospace" font-weight="bold">0</text>
        </svg>
      </div>
      <div id="gear-box">
        <div id="gear-text">D</div>
        <div id="rpm-bar"><div id="rpm-fill"></div></div>
      </div>
      <div id="info">
        <div><b>WASD / Arrows:</b> Drive</div>
        <div><b>Space:</b> Handbrake &nbsp; <b>H:</b> Headlights</div>
        <div><b>C:</b> Camera &nbsp; <b>R:</b> Reset to road</div>
      </div>
      <div id="title">JEEP WRANGLER — FOREST TRAIL SIM</div>
    `;
  }

  function updateHUD() {
    const kmh = Math.abs(drive.speed) * 3.6;
    const needle = document.getElementById('needle-group');
    if (needle) {
      const angle = -135 + (Math.min(kmh, 100) / 100) * 270;
      needle.setAttribute('transform', `rotate(${angle} 100 100)`);
    }
    const st = document.getElementById('speed-text');
    if (st) st.textContent = Math.round(kmh);
    const gt = document.getElementById('gear-text');
    if (gt) {
      if (drive.speed < -0.2) gt.textContent = 'R';
      else if (Math.abs(drive.speed) < 0.2) gt.textContent = 'N';
      else gt.textContent = 'D';
    }
    const rf = document.getElementById('rpm-fill');
    if (rf) {
      const rpmPct = Math.min(1, Math.abs(drive.speed) / PARAMS.maxSpeed);
      rf.style.width = (rpmPct * 100) + '%';
      rf.style.background = rpmPct > 0.85 ? '#ff3020' :
                            rpmPct > 0.6 ? '#ffa820' : '#40b860';
    }
  }

  // ---------- Physics ----------
  function updatePhysics(dt) {
    // Throttle / brake / steer input
    let throttle = 0;
    let brake = 0;
    if (keys['KeyW'] || keys['ArrowUp']) throttle += 1;
    if (keys['KeyS'] || keys['ArrowDown']) throttle -= 1;
    if (keys['Space']) drive.handbrake = true; else drive.handbrake = false;

    // steering input
    let steerInput = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) steerInput += 1;
    if (keys['KeyD'] || keys['ArrowRight']) steerInput -= 1;
    drive.steerTarget = steerInput * PARAMS.maxSteer;
    // smooth steering
    if (Math.abs(drive.steerTarget - drive.steering) > 0.001) {
      const diff = drive.steerTarget - drive.steering;
      const rate = diff > 0 ? PARAMS.steerSpeed : PARAMS.steerReturn;
      drive.steering += Math.sign(diff) * Math.min(Math.abs(diff), rate * dt);
    } else {
      drive.steering = drive.steerTarget;
    }

    // longitudinal dynamics
    if (throttle > 0) {
      // accelerate forward (less effective at high speed)
      const remaining = PARAMS.maxSpeed - drive.speed;
      drive.speed += Math.min(throttle * PARAMS.accel * dt, Math.max(0, remaining));
      drive.gear = 1;
    } else if (throttle < 0) {
      if (drive.speed > 0.1) {
        // braking
        drive.speed -= Math.min(PARAMS.brakeForce * dt, drive.speed);
      } else {
        // reverse
        drive.speed -= Math.min(PARAMS.accel * 0.6 * dt, PARAMS.maxReverse + drive.speed);
        drive.gear = -1;
      }
    } else {
      // engine + rolling resistance
      const drag = PARAMS.engineBrake + PARAMS.rollingResistance * Math.abs(drive.speed) * 0.1;
      if (drive.speed > 0) drive.speed = Math.max(0, drive.speed - drag * dt);
      else if (drive.speed < 0) drive.speed = Math.min(0, drive.speed + drag * dt);
    }

    // Handbrake — strong deceleration + reduces traction
    if (drive.handbrake) {
      const hb = 14;
      if (drive.speed > 0) drive.speed = Math.max(0, drive.speed - hb * dt);
      else if (drive.speed < 0) drive.speed = Math.min(0, drive.speed + hb * dt);
    }

    // Steering affects heading based on speed (bicycle model)
    if (Math.abs(drive.speed) > 0.05) {
      const turnRate = (drive.speed / PARAMS.wheelBase) * Math.tan(drive.steering);
      drive.heading += turnRate * dt;
    }

    // Update position
    const forward = new THREE.Vector3(
      Math.sin(drive.heading), 0, Math.cos(drive.heading)
    );
    // note: jeep's "forward" is -Z in local space, but we orient with heading around Y
    // We'll align forward to (sin, 0, cos) meaning moving along +Z direction.
    // Jeep forward should be along -Z local, so heading 0 -> moving +Z world.
    // Actually let's drive the model facing +Z (front of jeep at +Z). The grille is at -Z in jeep.js.
    // To match: we'll rotate jeep so its -Z faces the heading direction.
    // We'll handle rotation below.

    drive.position.addScaledVector(forward, drive.speed * dt);

    // Keep on terrain — use road height when near road, else terrain height
    const rx = world.roadXAt(drive.position.z);
    const distToRoad = Math.abs(drive.position.x - rx);
    let groundY;
    if (distToRoad < world.roadWidth * 0.8) {
      groundY = world.roadHeightAt(drive.position.z) + 0.05;
    } else {
      groundY = world.heightAt(drive.position.x, drive.position.z);
    }
    drive.position.y = groundY;

    // Body pitch/roll from acceleration & steering (visual only)
    const targetPitch = -throttle * 0.04 + (drive.handbrake ? 0.06 : 0);
    const targetRoll = -drive.steering * 0.05 * Math.sign(drive.speed) * Math.min(1, Math.abs(drive.speed) / 8);
    drive.bodyPitch += (targetPitch - drive.bodyPitch) * Math.min(1, dt * 5);
    drive.bodyRoll += (targetRoll - drive.bodyRoll) * Math.min(1, dt * 5);

    // Apply to jeep transform
    // Jeep was built facing -Z (grille at -Z). Forward = (sin(h), 0, cos(h)) corresponds to facing +Z when h=0.
    // So we rotate the jeep by (heading + PI) around Y so its -Z faces the forward vector.
    // Use YXZ order so yaw is applied first, then pitch & roll in local frame.
    jeep.rotation.order = 'YXZ';
    jeep.position.copy(drive.position);
    jeep.rotation.set(drive.bodyPitch, drive.heading + Math.PI, drive.bodyRoll);

    // Wheel spin & steering visualization
    drive.wheelRotation += (drive.speed / 0.42) * dt; // angular vel = v / r
    const wheels = jeep.userData.wheels;
    for (const w of wheels) {
      w.obj.rotation.y = w.isFront ? drive.steering : 0;
      // wheel spin: rotate around X axis (wheels are oriented with X = axle)
      // Actually our wheels are built with axle along X, so spin around X.
      w.obj.children.forEach(c => { /* can't easily spin tire without separating — leave hub */ });
    }
    // Spin wheels (separate front-axle spin via group rotation)
    // Our wheel.group rotates the whole wheel including hub — but we already use rotation.y for steering.
    // To spin tires, we'd need an inner group. For visual hint, we'll rotate wheel lugs visually via
    // the parent's X rotation only on the rear wheels (which don't steer). For front wheels, we keep steer.
    // Better: apply spin to wheel by re-using rotation order — set rotation order to 'YXZ'.
    for (const w of wheels) {
      w.obj.rotation.order = 'YXZ';
      w.obj.rotation.x = drive.wheelRotation;
      w.obj.rotation.y = w.isFront ? drive.steering : 0;
    }

    // Emit dust when moving fast on gravel
    if (Math.abs(drive.speed) > 2) {
      const intensity = Math.min(1, (Math.abs(drive.speed) - 2) / 12);
      // emit from rear wheels (more particles for visible dust cloud)
      const rearOffset = 1.35;
      const trackW = 1.05;
      const emitCount = Math.ceil(intensity * 4);
      for (let n = 0; n < emitCount; n++) {
        for (const side of [-1, 1]) {
          if (Math.random() < intensity * 0.9) {
            const local = new THREE.Vector3(side * trackW, 0, rearOffset);
            local.applyEuler(jeep.rotation);
            local.add(jeep.position);
            emitDust(local.x, local.y, local.z);
          }
        }
      }
      // Also front wheels when steering hard
      if (Math.abs(drive.steering) > 0.2 && Math.abs(drive.speed) > 4) {
        for (const side of [-1, 1]) {
          if (Math.random() < intensity * 0.5) {
            const local = new THREE.Vector3(side * trackW, 0, -rearOffset);
            local.applyEuler(jeep.rotation);
            local.add(jeep.position);
            emitDust(local.x, local.y, local.z);
          }
        }
      }
    }

    // Update sun target
    if (scene.userData.sun) {
      scene.userData.sun.target.position.copy(jeep.position);
      scene.userData.sun.position.set(jeep.position.x - 80, 100, jeep.position.z - 60);
    }
  }

  // ---------- Camera ----------
  function updateCamera(dt) {
    let desired;
    if (cameraMode === 0) {
      // Chase cam
      const back = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(0, drive.heading + Math.PI, 0));
      desired = jeep.position.clone()
        .addScaledVector(back, 7)
        .add(new THREE.Vector3(0, 3.2, 0));
    } else if (cameraMode === 1) {
      // Hood cam — sitting on the hood, looking forward over the grille
      const fwd = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, drive.heading + Math.PI, 0));
      desired = jeep.position.clone()
        .addScaledVector(fwd, 1.5)   // forward 1.5m (on the hood, in front of cabin)
        .add(new THREE.Vector3(0, 1.7, 0));  // height 1.7m (just above hood + windshield base)
    } else {
      // Far cinematic
      const back = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(0, drive.heading + Math.PI, 0));
      desired = jeep.position.clone()
        .addScaledVector(back, 12)
        .add(new THREE.Vector3(0, 5, 0));
    }
    // Smooth follow
    const lerpFactor = cameraMode === 1 ? 1 : 1 - Math.pow(0.001, dt);
    camera.position.lerp(desired, lerpFactor);

    // Look slightly ahead of car
    const lookAhead = jeep.position.clone()
      .addScaledVector(
        new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, drive.heading + Math.PI, 0)),
        cameraMode === 1 ? 8 : 4
      )
      .add(new THREE.Vector3(0, 1.2, 0));
    camera.lookAt(lookAhead);
  }

  // ---------- Loop ----------
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    updatePhysics(dt);
    updateParticles(dt);
    updateCamera(dt);
    updateHUD();
    renderer.render(scene, camera);
  }

  // Bootstrap
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
