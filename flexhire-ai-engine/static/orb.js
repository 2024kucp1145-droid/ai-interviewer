// Render a single frame and cache it for later preview updates.
let orbFrame;
function drawOrb(c) {
  const ctx = c.getContext('2d'),
    tau = Math.PI * 2;
  if (orbFrame) {
    ctx.drawImage(orbFrame, 0, 0);
    return;
  }
  let t = 0;
  ctx.clearRect(0, 0, 640, 640);
  ctx.globalCompositeOperation = 'lighter';
  for (let j = 0; j <= 98; j++) {
    let v = (j / 98 - 0.5) * Math.PI,
      s = Math.sin(v),
      a = Math.cos(v);
    for (let k = 0; k < 184; k++) {
      let u = (k / 184) * tau + t * 0.26,
        x = a * Math.cos(u),
        z = a * Math.sin(u);
      let r =
        227 +
        22 * Math.sin(5 * v + 3 * u + t) * a +
        15 * Math.sin(3 * v - 4 * u - t) * a +
        11 * Math.sin(4 * v + t);
      let h = s * 0.83 - z * 0.56,
        d = s * 0.56 + z * 0.83,
        X = 320 + r * (x * 0.904 - h * 0.427),
        Y = 320 + r * (h * 0.904 + x * 0.427);
      let lum = 0.18 + 0.74 * Math.pow(Math.abs(Math.cos(5 * v + u * 1.5 + t * 0.5)), 3);
      let size = (d + 1) * 1.04 + 0.8;
      ctx.fillStyle = d < 0 ? '#11625d' : x < -0.3 ? '#51f1ae' : x > 0.45 ? '#369cce' : '#54efdb';
      ctx.globalAlpha = lum * (0.72 + d * 0.26);
      ctx.fillRect(X, Y, size, size);
    }
  }
  ctx.globalAlpha = 1;
  orbFrame = c;
}

function voiceOrb(visual) {
  const mesh = visual.querySelector('#mesh');
  drawOrb(visual.querySelector('canvas'));
  // Build the sky once. Only the wave layer's transform animates.
  function buildSky() {
    let seed = 1289;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    let sky = '';
    for (let i = 0; i < 380; i++) {
      const x = random() * 600,
        y = random() * 840,
        size = 0.45 + random() ** 3 * 1.2;
      const opacity = (0.23 + random() * 0.68) * (Math.hypot(x - 300, y - 370) < 190 ? 0.18 : 1);
      sky += '<circle cx="' + x + '" cy="' + y + '" r="' + size + '" opacity="' + opacity + '"/>';
      if (size > 1.49 && opacity > 0.6) {
        sky +=
          '<path transform="translate(' +
          x +
          ' ' +
          y +
          ')" d="M0 -5L.8 -.8 4 0 .8 .8 0 5 -.8 .8 -4 0 -.8 -.8Z" opacity=".7"/>';
      }
    }
    let lines = '';
    for (let i = 0; i < 24; i++) {
      const k = i / 23;
      let d = '';
      for (let x = 0; x <= 600; x += 3) {
        const t = x / 600;
        const y =
          96 + Math.sin(t * 9.5 + k * 3.2) * 32 + Math.sin(t * 16 - k * 2.3) * 18 + (k - 0.5) * 38;
        d += (x ? 'L' : 'M') + x + ' ' + y.toFixed(1);
      }
      lines += '<path d="' + d + '" opacity="' + (0.13 + 0.46 * (1 - k) ** 3) + '"/>';
    }
    visual.insertAdjacentHTML(
      'afterbegin',
      '<svg id="stars" viewBox="0 0 600 840" preserveAspectRatio="xMidYMid slice" fill="#c3fff7">' +
        sky +
        '</svg>' +
        '<svg id="frequency" viewBox="0 0 600 200" preserveAspectRatio="none" fill="none" stroke="url(#signal)" stroke-width=".9"><defs><linearGradient id="signal"><stop stop-color="#3181bf"/><stop offset=".45" stop-color="#50ffce"/><stop offset="1" stop-color="#55b0f3"/></linearGradient></defs>' +
        lines +
        '</svg>',
    );
  }
  buildSky();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  visual.addEventListener(
    'pointermove',
    (e) => {
      if (reduceMotion.matches || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = visual.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const x = (e.clientX - r.left) / r.width - 0.5,
          y = (e.clientY - r.top) / r.height - 0.5;
        mesh.style.transform =
          'translate(' +
          x * 24 +
          '%,' +
          y * 24 +
          '%) perspective(900px) rotateX(' +
          -y * 54 +
          'deg) rotateY(' +
          x * 54 +
          'deg) rotateZ(' +
          x * 22 +
          'deg)';
      });
    },
    { passive: true },
  );
  function centerOrb() {
    cancelAnimationFrame(frame);
    frame = 0;
    mesh.style.transform = '';
  }
  visual.addEventListener('pointerleave', centerOrb);
  visual.addEventListener('pointercancel', centerOrb);
}
