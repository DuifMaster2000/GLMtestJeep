// jeep.js — Photorealistic Jeep Wrangler (JK generation) procedural model.
// Iconic features: 7-slot grille, round headlights, trapezoidal fender flares,
// external roll cage, spare tire on tailgate, off-road tires, rock rails.
window.buildJeep = (function () {

  // Helper: rounded box geometry using extrude for smooth edges.
  function roundedBox(w, h, d, r, segments) {
    r = Math.max(0.0001, Math.min(r, Math.min(w, h, d) / 2));
    const shape = new THREE.Shape();
    const x = -w/2, y = -h/2;
    shape.moveTo(x + r, y);
    shape.lineTo(x + w - r, y);
    shape.quadraticCurveTo(x + w, y, x + w, y + r);
    shape.lineTo(x + w, y + h - r);
    shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    shape.lineTo(x + r, y + h);
    shape.quadraticCurveTo(x, y + h, x, y + h - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: d, bevelEnabled: true, bevelSegments: segments || 2,
      bevelSize: 0.02, bevelThickness: 0.02, steps: 1
    });
    geo.translate(0, 0, -d/2);
    geo.computeVertexNormals();
    return geo;
  }

  function buildWheel(textures) {
    const group = new THREE.Group();

    // Tire (off-road, chunky) — axle along X (left-right)
    const tireRadius = 0.42;
    const tireWidth = 0.32;
    const tireGeo = new THREE.CylinderGeometry(tireRadius, tireRadius, tireWidth, 40, 1);
    tireGeo.rotateZ(Math.PI / 2);  // axle along X
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a0b,
      roughness: 0.85,
      metalness: 0.05,
      map: textures.tireTread,
      normalMap: textures.tireNormal,
      normalScale: new THREE.Vector2(0.8, 0.8)
    });
    textures.tireTread.repeat.set(8, 1);
    textures.tireNormal.repeat.set(8, 1);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    group.add(tire);

    // Sidewall ring (slight bevel look) — already in YZ plane (correct for axle along X)
    const sidewallGeo = new THREE.TorusGeometry(tireRadius - 0.01, 0.025, 8, 40);
    sidewallGeo.rotateY(Math.PI / 2);
    const sidewallMat = new THREE.MeshStandardMaterial({ color: 0x070708, roughness: 0.9 });
    const sw1 = new THREE.Mesh(sidewallGeo, sidewallMat);
    sw1.position.x = tireWidth / 2 + 0.005;
    group.add(sw1);
    const sw2 = new THREE.Mesh(sidewallGeo, sidewallMat);
    sw2.position.x = -(tireWidth / 2 + 0.005);
    group.add(sw2);

    // Tread lugs around outer circumference (chunky off-road look)
    const lugCount = 36;
    const lugGeo = new THREE.BoxGeometry(tireWidth + 0.02, 0.06, 0.08);
    const lugMat = new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.9 });
    for (let i = 0; i < lugCount; i++) {
      const a = (i / lugCount) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, lugMat);
      lug.position.set(0, Math.sin(a) * tireRadius, Math.cos(a) * tireRadius);
      lug.rotation.x = -a;
      lug.castShadow = true;
      group.add(lug);
    }

    // Rim — axle along X
    const rimRadius = 0.26;
    const rimGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, tireWidth - 0.02, 24);
    rimGeo.rotateZ(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x9a9a9d, roughness: 0.35, metalness: 0.9
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.castShadow = true;
    group.add(rim);

    // Spokes (5-spoke alloy)
    const spokeMat = new THREE.MeshStandardMaterial({
      color: 0xc8c8cc, roughness: 0.25, metalness: 0.95
    });
    const spokeCount = 5;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const spokeGeo = new THREE.BoxGeometry(tireWidth - 0.04, rimRadius * 0.9, 0.06);
      const spoke = new THREE.Mesh(spokeGeo, spokeMat);
      spoke.position.set(0, Math.sin(a) * rimRadius * 0.5, Math.cos(a) * rimRadius * 0.5);
      spoke.rotation.x = -a;
      spoke.castShadow = true;
      group.add(spoke);
    }

    // Hub cap — axle along X
    const hubGeo = new THREE.CylinderGeometry(0.07, 0.07, tireWidth + 0.02, 16);
    hubGeo.rotateZ(Math.PI / 2);
    const hubMat = new THREE.MeshStandardMaterial({
      color: 0x222226, roughness: 0.4, metalness: 0.7
    });
    const hub = new THREE.Mesh(hubGeo, hubMat);
    group.add(hub);

    // Center cap logo plate (disc facing +X)
    const capGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.01, 16);
    capGeo.rotateZ(Math.PI / 2);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x111114, roughness: 0.3, metalness: 0.8,
      emissive: 0x111111
    });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.x = tireWidth / 2 + 0.015;
    group.add(cap);

    // Lug nuts
    const lugNutGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.02, 6);
    lugNutGeo.rotateZ(Math.PI / 2);
    const lugNutMat = new THREE.MeshStandardMaterial({ color: 0x888890, roughness: 0.3, metalness: 0.95 });
    const lugNutCount = 5;
    for (let i = 0; i < lugNutCount; i++) {
      const a = (i / lugNutCount) * Math.PI * 2 + 0.3;
      const r = 0.13;
      const nut = new THREE.Mesh(lugNutGeo, lugNutMat);
      nut.position.set(tireWidth / 2, Math.sin(a) * r, Math.cos(a) * r);
      group.add(nut);
    }

    return { group, radius: tireRadius, width: tireWidth };
  }

  return function (textures) {
    const jeep = new THREE.Group();

    // ---- Materials ----
    const bodyColor = 0xd8281c; // vibrant fire-cracker red
    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyColor, roughness: 0.3, metalness: 0.6,
      envMapIntensity: 1.2
    });
    const blackMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a0a, roughness: 0.55, metalness: 0.35
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x141414, roughness: 0.6, metalness: 0.2
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xdadce0, roughness: 0.15, metalness: 1.0
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x1a2030, roughness: 0.08, metalness: 0.4,
      transparent: true, opacity: 0.55
    });
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbe0, roughness: 0.2, metalness: 0.1,
      emissive: 0xfffbe0, emissiveIntensity: 0.4
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff3018, roughness: 0.3, metalness: 0.1,
      emissive: 0xff2010, emissiveIntensity: 0.5
    });
    const orangeMat = new THREE.MeshStandardMaterial({
      color: 0xff6618, roughness: 0.4, metalness: 0.1,
      emissive: 0xff4400, emissiveIntensity: 0.6
    });

    // ---- Main body (lower section) ----
    const body = new THREE.Mesh(roundedBox(2.0, 0.7, 4.2, 0.12, 3), bodyMat);
    body.position.y = 0.85;
    body.castShadow = true;
    body.receiveShadow = true;
    jeep.add(body);

    // Hood (slightly raised and sloped at front)
    const hood = new THREE.Mesh(roundedBox(1.85, 0.18, 1.4, 0.08, 2), bodyMat);
    hood.position.set(0, 1.24, -1.35);
    hood.castShadow = true;
    jeep.add(hood);

    // Hood bulge (power dome)
    const bulge = new THREE.Mesh(roundedBox(0.7, 0.05, 1.2, 0.04, 2), bodyMat);
    bulge.position.set(0, 1.35, -1.35);
    jeep.add(bulge);

    // Hood vents
    for (let i = -1; i <= 1; i += 2) {
      const vent = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.04, 0.4),
        blackMat
      );
      vent.position.set(i * 0.55, 1.34, -1.7);
      jeep.add(vent);
    }

    // ---- Cabin / roof (hardtop) ----
    const cabin = new THREE.Mesh(roundedBox(1.85, 0.85, 1.95, 0.1, 3), bodyMat);
    cabin.position.set(0, 1.55, 0.35);
    cabin.castShadow = true;
    jeep.add(cabin);

    // Hardtop roof (black, slightly smaller)
    const roof = new THREE.Mesh(roundedBox(1.78, 0.12, 1.9, 0.06, 2), darkMat);
    roof.position.set(0, 2.04, 0.35);
    roof.castShadow = true;
    jeep.add(roof);

    // Roof side rails
    for (let i = -1; i <= 1; i += 2) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.04, 1.85),
        blackMat
      );
      rail.position.set(i * 0.86, 2.1, 0.35);
      jeep.add(rail);
    }

    // ---- Windshield (raked) ----
    // Jeep windshield is known to fold down — model as separate frame
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.7, 0.04),
      glassMat
    );
    windshield.position.set(0, 1.7, -0.62);
    windshield.rotation.x = -0.18; // rake angle
    jeep.add(windshield);

    // Windshield frame (black surround)
    const wsFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 0.78, 0.03),
      blackMat
    );
    wsFrame.position.set(0, 1.7, -0.625);
    wsFrame.rotation.x = -0.18;
    jeep.add(wsFrame);
    // move windshield slightly forward so it sits in front of frame
    windshield.position.z = -0.61;

    // A-pillars
    for (let i = -1; i <= 1; i += 2) {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.78, 0.06),
        blackMat
      );
      pillar.position.set(i * 0.83, 1.7, -0.58);
      pillar.rotation.x = -0.18;
      jeep.add(pillar);
    }

    // Side windows
    for (let i = -1; i <= 1; i += 2) {
      const sw = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.6, 1.5),
        glassMat
      );
      sw.position.set(i * 0.86, 1.65, 0.35);
      jeep.add(sw);
    }

    // Rear window
    const rw = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.6, 0.04),
      glassMat
    );
    rw.position.set(0, 1.6, 1.32);
    jeep.add(rw);

    // ---- Iconic 7-slot grille ----
    const grilleGroup = new THREE.Group();
    const grilleX = 0, grilleY = 1.05, grilleZ = -2.05;
    // Grille backing panel (slightly recessed)
    const grilleBack = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.55, 0.04),
      blackMat
    );
    grilleBack.position.set(grilleX, grilleY, grilleZ);
    grilleGroup.add(grilleBack);
    // 7 vertical slots — actual openings (use chrome slats between slots)
    const slotCount = 7;
    const slotWidth = 0.07;
    const slotSpacing = 0.16;
    const totalWidth = (slotCount - 1) * slotSpacing;
    for (let i = 0; i < slotCount; i++) {
      const x = -totalWidth / 2 + i * slotSpacing;
      // recessed slot (dark)
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(slotWidth, 0.42, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 })
      );
      slot.position.set(x, grilleY, grilleZ + 0.025);
      grilleGroup.add(slot);
      // chrome slat edge
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.44, 0.02),
        chromeMat
      );
      slat.position.set(x + slotSpacing/2, grilleY, grilleZ + 0.04);
      grilleGroup.add(slat);
    }
    jeep.add(grilleGroup);

    // ---- Round headlights (iconic Jeep) ----
    function makeHeadlight(x) {
      const g = new THREE.Group();
      // housing
      const housing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.17, 0.17, 0.06, 24),
        chromeMat
      );
      housing.rotation.x = Math.PI / 2;
      g.add(housing);
      // lens (emissive)
      const lensGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.02, 24);
      lensGeo.rotateX(Math.PI / 2);
      const lens = new THREE.Mesh(lensGeo, lightMat);
      lens.position.z = -0.035;
      g.add(lens);
      // inner reflector ring
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.012, 8, 24),
        chromeMat
      );
      ring.position.z = -0.03;
      g.add(ring);
      g.position.set(x, 1.05, -2.07);
      return g;
    }
    jeep.add(makeHeadlight(-0.6));
    jeep.add(makeHeadlight(0.6));

    // ---- Front bumper with winch ----
    const frontBumper = new THREE.Mesh(
      roundedBox(2.1, 0.18, 0.35, 0.04, 2),
      darkMat
    );
    frontBumper.position.set(0, 0.62, -2.18);
    frontBumper.castShadow = true;
    jeep.add(frontBumper);

    // Bumper end caps (square Jeep style)
    for (let i = -1; i <= 1; i += 2) {
      const cap = new THREE.Mesh(
        roundedBox(0.18, 0.22, 0.42, 0.03, 2),
        darkMat
      );
      cap.position.set(i * 1.0, 0.62, -2.18);
      jeep.add(cap);
    }

    // Winch
    const winchBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.22, 0.22),
      blackMat
    );
    winchBody.position.set(0, 0.72, -2.25);
    jeep.add(winchBody);
    const winchDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.42, 16),
      chromeMat
    );
    winchDrum.rotation.z = Math.PI / 2;
    winchDrum.position.set(0, 0.72, -2.37);
    jeep.add(winchDrum);
    // roller fairlead
    const fairlead = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.16, 0.06),
      chromeMat
    );
    fairlead.position.set(0, 0.72, -2.42);
    jeep.add(fairlead);

    // Tow hooks (orange)
    for (let i = -1; i <= 1; i += 2) {
      const hook = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.05, 0.08),
        orangeMat
      );
      hook.position.set(i * 0.4, 0.74, -2.32);
      jeep.add(hook);
    }

    // ---- Fog lights on bumper ----
    for (let i = -1; i <= 1; i += 2) {
      const fog = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.04, 16),
        lightMat
      );
      fog.rotation.x = Math.PI / 2;
      fog.position.set(i * 0.75, 0.62, -2.36);
      jeep.add(fog);
    }

    // ---- Rear bumper ----
    const rearBumper = new THREE.Mesh(
      roundedBox(2.1, 0.18, 0.35, 0.04, 2),
      darkMat
    );
    rearBumper.position.set(0, 0.62, 2.18);
    rearBumper.castShadow = true;
    jeep.add(rearBumper);

    // Tow hitch
    const hitch = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.1, 0.12),
      blackMat
    );
    hitch.position.set(0, 0.55, 2.38);
    jeep.add(hitch);

    // ---- Tail lights (rectangular) ----
    for (let i = -1; i <= 1; i += 2) {
      const tl = new THREE.Mesh(
        roundedBox(0.28, 0.45, 0.05, 0.02, 2),
        tailMat
      );
      tl.position.set(i * 0.75, 0.95, 2.12);
      jeep.add(tl);
      // backup light strip
      const bl = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.06, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xc0c0c8, roughness: 0.3 })
      );
      bl.position.set(i * 0.75, 1.05, 2.14);
      jeep.add(bl);
    }

    // ---- Fender flares (trapezoidal, black, signature Jeep) ----
    function makeFender(x, z) {
      const g = new THREE.Group();
      // main flare box (slightly arched)
      const flare = new THREE.Mesh(
        roundedBox(0.55, 0.35, 1.0, 0.08, 2),
        blackMat
      );
      flare.position.set(0, 0.95, 0);
      flare.castShadow = true;
      g.add(flare);
      // lower lip
      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.06, 1.05),
        blackMat
      );
      lip.position.set(0, 0.78, 0);
      g.add(lip);
      g.position.set(x, 0, z);
      return g;
    }
    jeep.add(makeFender(-1.05, -1.35));
    jeep.add(makeFender(1.05, -1.35));
    jeep.add(makeFender(-1.05, 1.35));
    jeep.add(makeFender(1.05, 1.35));

    // ---- Rock rails (side protection) ----
    for (let i = -1; i <= 1; i += 2) {
      const rail = new THREE.Mesh(
        roundedBox(0.08, 0.1, 2.6, 0.02, 2),
        blackMat
      );
      rail.position.set(i * 1.05, 0.5, 0);
      jeep.add(rail);
      // step ridges
      for (let j = -1; j <= 1; j++) {
        const ridge = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.04, 0.4),
          chromeMat
        );
        ridge.position.set(i * 1.09, 0.5, j * 0.7);
        jeep.add(ridge);
      }
    }

    // ---- Side mirrors ----
    for (let i = -1; i <= 1; i += 2) {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.04, 0.04),
        blackMat
      );
      arm.position.set(i * 1.02, 1.55, -0.4);
      jeep.add(arm);
      const mirror = new THREE.Mesh(
        roundedBox(0.06, 0.22, 0.14, 0.02, 2),
        blackMat
      );
      mirror.position.set(i * 1.15, 1.55, -0.4);
      jeep.add(mirror);
      // mirror glass
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(0.04, 0.18),
        chromeMat
      );
      glass.position.set(i * 1.185, 1.55, -0.4);
      glass.rotation.y = i * Math.PI / 2;
      jeep.add(glass);
    }

    // ---- External roll cage (sport bar) ----
    const cageMat = new THREE.MeshStandardMaterial({
      color: 0x141414, roughness: 0.5, metalness: 0.4
    });
    const cageR = 0.04;
    // vertical bars at corners of cabin
    const cagePositions = [
      [-0.85, -0.55], [0.85, -0.55],
      [-0.85, 1.25], [0.85, 1.25]
    ];
    cagePositions.forEach(([x, z]) => {
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(cageR, cageR, 1.2, 12),
        cageMat
      );
      bar.position.set(x, 1.65, z);
      jeep.add(bar);
    });
    // top horizontal bars (front-to-back)
    for (let i = -1; i <= 1; i += 2) {
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(cageR, cageR, 1.8, 12),
        cageMat
      );
      bar.rotation.x = Math.PI / 2;
      bar.position.set(i * 0.85, 2.25, 0.35);
      jeep.add(bar);
    }
    // side-to-side bars
    for (let i = -1; i <= 1; i += 2) {
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(cageR, cageR, 1.7, 12),
        cageMat
      );
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 2.25, i * 0.9);
      jeep.add(bar);
    }
    // diagonal supports
    const diag = new THREE.Mesh(
      new THREE.CylinderGeometry(cageR, cageR, 1.4, 12),
      cageMat
    );
    diag.position.set(-0.85, 2.0, -0.1);
    diag.rotation.set(Math.PI / 2, 0, 0.7);
    jeep.add(diag);

    // ---- Door handles & details ----
    for (let i = -1; i <= 1; i += 2) {
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.04, 0.12),
        chromeMat
      );
      handle.position.set(i * 1.01, 1.0, 0.2);
      jeep.add(handle);
    }

    // ---- Spare tire on tailgate ----
    const spareMount = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.15, 8),
      blackMat
    );
    spareMount.rotation.x = Math.PI / 2;
    spareMount.position.set(0, 1.1, 2.15);
    jeep.add(spareMount);
    // Spare tire — rotate 90° around Y so its axle points along Z (faces rear)
    const spare = buildWheel(textures);
    spare.group.position.set(0, 1.1, 2.28);
    spare.group.rotation.y = Math.PI / 2;
    spare.group.scale.set(0.92, 0.92, 0.92);
    jeep.add(spare.group);
    // spare tire cover (vinyl) — also rotated to face +Z
    const cover = new THREE.Mesh(
      new THREE.CylinderGeometry(0.37, 0.37, 0.04, 24),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.85 })
    );
    cover.rotation.x = Math.PI / 2;
    cover.position.set(0, 1.1, 2.45);
    jeep.add(cover);

    // ---- Gas cap ----
    const gasCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16),
      chromeMat
    );
    gasCap.rotation.z = Math.PI / 2;
    gasCap.position.set(-1.005, 1.0, 0.8);
    jeep.add(gasCap);

    // ---- Antenna ----
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.6, 6),
      blackMat
    );
    antenna.position.set(-0.95, 2.3, -0.3);
    jeep.add(antenna);

    // ---- Wheels ----
    const wheelFL = buildWheel(textures);
    wheelFL.group.position.set(-1.05, 0.42, -1.35);
    jeep.add(wheelFL.group);

    const wheelFR = buildWheel(textures);
    wheelFR.group.position.set(1.05, 0.42, -1.35);
    jeep.add(wheelFR.group);

    const wheelRL = buildWheel(textures);
    wheelRL.group.position.set(-1.05, 0.42, 1.35);
    jeep.add(wheelRL.group);

    const wheelRR = buildWheel(textures);
    wheelRR.group.position.set(1.05, 0.42, 1.35);
    jeep.add(wheelRR.group);

    // ---- Headlight actual lights (for night effect — emissive plane) ----
    // Two small SpotLights would be costly; use emissive only.

    // Return with wheel references for animation
    jeep.userData = {
      wheels: [
        { obj: wheelFL.group, isFront: true, side: -1 },
        { obj: wheelFR.group, isFront: true, side: 1 },
        { obj: wheelRL.group, isFront: false, side: -1 },
        { obj: wheelRR.group, isFront: false, side: 1 }
      ],
      wheelRadius: wheelFL.radius,
      bodyMat: bodyMat
    };

    return jeep;
  };
})();
