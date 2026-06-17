// textures.js — Procedural canvas textures for photorealistic materials.
// All textures generated on the fly so the simulator runs fully offline.
window.makeTextures = (function () {

  function makeCanvas(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  }

  // Simple value-noise helper for natural-looking surfaces.
  function valueNoise(ctx, size, scale, baseColor, variation) {
    const img = ctx.getImageData(0, 0, size, size);
    const d = img.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        // multi-octave noise using sin hashing
        let n = 0;
        let amp = 1, freq = scale, total = 0;
        for (let o = 0; o < 4; o++) {
          n += amp * (Math.sin(x * freq * 0.013 + y * freq * 0.017) * 0.5 + 0.5);
          total += amp;
          amp *= 0.5;
          freq *= 2;
        }
        n /= total;
        const v = (n - 0.5) * variation;
        d[i]   = Math.max(0, Math.min(255, baseColor[0] + v));
        d[i+1] = Math.max(0, Math.min(255, baseColor[1] + v));
        d[i+2] = Math.max(0, Math.min(255, baseColor[2] + v));
        d[i+3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function gravel() {
    const size = 1024;
    const c = makeCanvas(size);
    const ctx = c.getContext('2d');
    // base brown-grey
    ctx.fillStyle = '#4a3f33';
    ctx.fillRect(0, 0, size, size);
    valueNoise(ctx, size, 1, [88, 76, 60], 40);
    // pebbles
    const pebbleColors = ['#7a6a55', '#5b4d3b', '#8a7866', '#665544', '#9a8870', '#3d3329'];
    for (let i = 0; i < 3500; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 2 + Math.random() * 8;
      ctx.fillStyle = pebbleColors[(Math.random() * pebbleColors.length) | 0];
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.6 + Math.random() * 0.4), Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      // highlight
      ctx.fillStyle = 'rgba(255,240,210,0.08)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // small dark grains
    for (let i = 0; i < 8000; i++) {
      ctx.fillStyle = `rgba(20,15,10,${0.2 + Math.random() * 0.3})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 1, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    return tex;
  }

  function gravelNormal() {
    const size = 1024;
    const c = makeCanvas(size);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8080ff'; // flat normal (0,0,1)
    ctx.fillRect(0, 0, size, size);
    // pebble bumps
    for (let i = 0; i < 2000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 3 + Math.random() * 10;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      // simulate bump: normal tilts outward from pebble center
      g.addColorStop(0, 'rgba(128,128,255,1)');
      g.addColorStop(0.5, 'rgba(180,180,255,1)');
      g.addColorStop(1, 'rgba(128,128,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function bark() {
    const size = 512;
    const c = makeCanvas(size);
    const ctx = c.getContext('2d');
    // dark brown base
    ctx.fillStyle = '#3b2a1c';
    ctx.fillRect(0, 0, size, size);
    // vertical bark streaks
    for (let i = 0; i < 80; i++) {
      const x = Math.random() * size;
      const w = 4 + Math.random() * 18;
      const shade = 30 + Math.random() * 60;
      ctx.fillStyle = `rgb(${shade + 20},${shade},${shade - 20})`;
      ctx.fillRect(x, 0, w, size);
    }
    // noise
    valueNoise(ctx, size, 2, [60, 42, 28], 50);
    // cracks
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = 'rgba(20,12,5,0.6)';
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath();
      let x = Math.random() * size;
      ctx.moveTo(x, 0);
      for (let y = 0; y < size; y += 8) {
        x += (Math.random() - 0.5) * 6;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function leaves(type) {
    // type: 'pine' or 'broadleaf'
    const size = 256;
    const c = makeCanvas(size);
    const ctx = c.getContext('2d');
    if (type === 'pine') {
      ctx.fillStyle = '#1d3a1d';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 6000; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = 1 + Math.random() * 3;
        const g = 40 + Math.random() * 60;
        ctx.fillStyle = `rgb(${g * 0.4},${g},${g * 0.4})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // broadleaf with alpha
      ctx.clearRect(0, 0, size, size);
      for (let i = 0; i < 400; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = 4 + Math.random() * 10;
        const hue = 80 + Math.random() * 50;
        const sat = 40 + Math.random() * 30;
        const lig = 25 + Math.random() * 25;
        ctx.fillStyle = `hsla(${hue},${sat}%,${lig}%,0.9)`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.8, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function tireTread() {
    const size = 512;
    const c = makeCanvas(size);
    const ctx = c.getContext('2d');
    // dark rubber base
    ctx.fillStyle = '#0e0e0f';
    ctx.fillRect(0, 0, size, size);
    valueNoise(ctx, size, 1, [18, 18, 20], 12);
    // tread blocks
    const blockW = 32;
    const blockH = 48;
    for (let y = 0; y < size; y += blockH) {
      for (let x = 0; x < size; x += blockW) {
        const offset = (Math.floor(y / blockH) % 2) * (blockW / 2);
        const px = x + offset;
        // outer block face (lighter)
        ctx.fillStyle = '#1c1c1f';
        ctx.fillRect(px + 3, y + 3, blockW - 6, blockH - 6);
        // highlight top edge
        ctx.fillStyle = '#2c2c30';
        ctx.fillRect(px + 3, y + 3, blockW - 6, 4);
        // sipes (thin slits)
        ctx.strokeStyle = '#080809';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px + blockW / 2, y + 4);
        ctx.lineTo(px + blockW / 2, y + blockH - 4);
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function tireNormal() {
    const size = 512;
    const c = makeCanvas(size);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, size, size);
    const blockW = 32, blockH = 48;
    for (let y = 0; y < size; y += blockH) {
      for (let x = 0; x < size; x += blockW) {
        const offset = (Math.floor(y / blockH) % 2) * (blockW / 2);
        const px = x + offset;
        // raised block: brighter center
        const g = ctx.createLinearGradient(px, y, px, y + blockH);
        g.addColorStop(0, 'rgba(180,180,255,1)');
        g.addColorStop(0.5, 'rgba(128,128,255,1)');
        g.addColorStop(1, 'rgba(80,80,255,1)');
        ctx.fillStyle = g;
        ctx.fillRect(px + 3, y + 3, blockW - 6, blockH - 6);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function headlightLens() {
    const size = 256;
    const c = makeCanvas(size);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, '#fffbe0');
    g.addColorStop(1, '#a0a090');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // lens fluting lines
    ctx.strokeStyle = 'rgba(80,80,70,0.3)';
    for (let i = 0; i < size; i += 8) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    return new THREE.CanvasTexture(c);
  }

  function grassBlade() {
    const size = 64;
    const c = makeCanvas(size);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    // a few grass blades
    for (let i = 0; i < 8; i++) {
      const x = Math.random() * size;
      const y = size - Math.random() * 10;
      const h = 20 + Math.random() * 30;
      const w = 2 + Math.random() * 2;
      const hue = 80 + Math.random() * 40;
      ctx.fillStyle = `hsl(${hue},40%,${20 + Math.random() * 20}%)`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w/2, y - h);
      ctx.lineTo(x + w, y);
      ctx.closePath();
      ctx.fill();
    }
    return new THREE.CanvasTexture(c);
  }

  return function () {
    return {
      gravel: gravel(),
      gravelNormal: gravelNormal(),
      bark: bark(),
      leavesPine: leaves('pine'),
      leavesBroad: leaves('broadleaf'),
      tireTread: tireTread(),
      tireNormal: tireNormal(),
      headlight: headlightLens(),
      grassBlade: grassBlade()
    };
  };
})();
