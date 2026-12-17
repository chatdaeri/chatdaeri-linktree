// 히어로: 지금 대시보드의 세컨드 브레인 구체를 흰 바탕 다이아몬드 점으로 그린다.
// 구 표면에 자료 점을 고르게 뿌리고(피보나치 구), 점마다 가장 가까운 분야 허브에 선으로 잇는다. 허브 하나는 오렌지.
// 천천히 돌고, 마우스 쪽으로 살짝 기울며, 바깥에서 자료 점이 허브로 빨려 들어간다. 움직임 줄이기면 한 장만 그린다.
(() => {
  const cv = document.querySelector('.hero-art');
  if (!cv) return;
  const g = cv.getContext('2d');
  const INK = '28,26,22', ORANGE = '255,126,95';
  const N = 520, HUBS = 7;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // 고정 난수(새로고침해도 같은 모양)
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const unit = () => { const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z); return [Math.cos(a) * r, z, Math.sin(a) * r]; };
  const hubs = [...Array(HUBS)].map((_, i) => ({ p: unit(), hot: i === 0 }));
  const pts = [...Array(N)].map((_, i) => {
    const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    const p = [Math.cos(a) * r, y, Math.sin(a) * r];
    let h = 0, best = -9;
    hubs.forEach((q, k) => { const d = p[0] * q.p[0] + p[1] * q.p[1] + p[2] * q.p[2]; if (d > best) { best = d; h = k; } });
    return { p, h, link: best > 0.82 && rnd() < 0.55, s: 0.7 + rnd() * 0.6 };
  });
  let W = 0, H = 0, R = 0, cx = 0, cy = 0, yaw = 0.6, tx = 0, ty = 0, mx = 0, my = 0, last = 0, visible = true;
  const bits = [];

  const fit = () => {
    const box = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    W = box.width; H = box.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(W, H) * 0.42; cx = W / 2; cy = H / 2;
  };
  // 3D → 화면: yaw로 돌고 pitch만큼 기운다. z가 클수록 앞
  const proj = (p, yw, pt) => {
    const x1 = p[0] * Math.cos(yw) - p[2] * Math.sin(yw), z1 = p[0] * Math.sin(yw) + p[2] * Math.cos(yw);
    const y2 = p[1] * Math.cos(pt) - z1 * Math.sin(pt), z2 = p[1] * Math.sin(pt) + z1 * Math.cos(pt);
    const k = 1 / (1 - z2 * 0.18);
    return { x: cx + x1 * R * k, y: cy + y2 * R * k, z: z2 };
  };
  const dia = (x, y, q) => { g.moveTo(x, y - q); g.lineTo(x + q, y); g.lineTo(x, y + q); g.lineTo(x - q, y); g.closePath(); };
  const spawn = () => {
    const side = Math.random() * Math.PI * 2, far = 1.45 + Math.random() * 0.4;
    bits.push({ x: Math.cos(side) * far, y: Math.sin(side) * far * 0.85, k: 0, s: 0.004 + Math.random() * 0.005, to: Math.floor(Math.random() * HUBS), hot: Math.random() < 0.25 });
  };
  for (let i = 0; i < 18; i++) { spawn(); bits[i].k = Math.random(); }

  const draw = () => {
    g.clearRect(0, 0, W, H);
    const yw = yaw + tx * 0.4, pt = -0.32 + ty * 0.25;
    const H2 = hubs.map(h => proj(h.p, yw, pt));
    const P2 = pts.map(o => proj(o.p, yw, pt));
    // 테두리 원
    g.lineWidth = 1; g.strokeStyle = `rgba(${INK},.12)`;
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    // 허브로 가는 선
    pts.forEach((o, i) => {
      if (!o.link) return;
      const a = P2[i], b = H2[o.h], f = (a.z + b.z + 2) / 4;
      g.strokeStyle = `rgba(${hubs[o.h].hot ? ORANGE : INK},${0.05 + f * 0.22})`;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    });
    // 자료 점(뒤쪽은 옅고 작게)
    pts.forEach((o, i) => {
      const a = P2[i], f = (a.z + 1) / 2;
      g.fillStyle = `rgba(${hubs[o.h].hot ? ORANGE : INK},${0.18 + f * 0.72})`;
      g.beginPath(); dia(a.x, a.y, (1.2 + f * 1.8) * o.s); g.fill();
    });
    // 허브
    H2.forEach((a, k) => {
      const f = (a.z + 1) / 2, c = hubs[k].hot ? ORANGE : INK;
      g.fillStyle = `rgba(${c},${0.12 * (0.4 + f)})`; g.beginPath(); g.arc(a.x, a.y, 12 + f * 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = `rgba(${c},${0.45 + f * 0.55})`; g.beginPath(); dia(a.x, a.y, 4 + f * 3); g.fill();
    });
    // 바깥 자료 점이 허브로 빨려 들어간다
    for (const p of bits) {
      const t = H2[p.to], e = p.k * p.k;
      const x = cx + p.x * R + (t.x - cx - p.x * R) * e, y = cy + p.y * R + (t.y - cy - p.y * R) * e;
      g.globalAlpha = Math.min(1, p.k * 4) * (1 - Math.max(0, p.k - 0.85) / 0.15);
      g.fillStyle = `rgb(${p.hot ? ORANGE : INK})`;
      g.beginPath(); dia(x, y, p.hot ? 3.4 : 2.6); g.fill();
    }
    g.globalAlpha = 1;
  };
  const tick = now => {
    if (!visible || still.matches) { last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    yaw += dt * 0.16;
    tx += (mx - tx) * 0.06; ty += (my - ty) * 0.06;
    for (let i = bits.length - 1; i >= 0; i--) { bits[i].k += bits[i].s * dt * 60; if (bits[i].k >= 1) { bits.splice(i, 1); spawn(); } }
    draw();
    requestAnimationFrame(tick);
  };
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
  new ResizeObserver(() => { fit(); draw(); }).observe(cv);
  new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && !was) requestAnimationFrame(tick); }).observe(cv);
  fit(); draw(); requestAnimationFrame(tick);
})();
