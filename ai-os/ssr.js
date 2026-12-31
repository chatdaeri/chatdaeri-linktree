// SSR+ 입자 모션: 히어로 구체의 점 → 아이콘 네 개 → SSR+ 글자
// 레퍼런스: 모션·디자인 레퍼런스 "입자가 뭉쳐 네온 글자와 아이콘이 되기", "입자 구 속으로 들어갔다가 원형 지도로 바뀌기"
(() => {
  const root = document.querySelector('.ssrp'); if (!root) return;
  const cv = root.querySelector('canvas'), g = cv.getContext('2d'), labels = [...root.querySelectorAll('li')], word = root.querySelector('p');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, INK = '#1c1a16', HOT = '#FF7E5F', CH = ['S', 'S', 'R', '+'];
  // 아이콘 선(24칸): 뇌 · 문서 · 시계 · 플러그
  const ICON = [
    'M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4',
    'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z M14 2v4a2 2 0 0 0 2 2h4 M8 9h2 M8 13h8 M8 17h8',
    'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0 M12 6v6l4 2',
    'M12 22v-5 M9 8V2 M15 8V2 M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z'];
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cl = x => Math.max(0, Math.min(1, x)), io = k => k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2, out = k => 1 - (1 - k) ** 3;
  // 시각(초): 구체 → 아이콘(칸마다 .16초 간격) → 글자
  const T1 = 1.1, T2 = 3.5, GAP = .16, MOVE = 1.05, END = T2 + 3 * GAP + MOVE + .4, BACK = END + 3.2, LOOP = BACK + 1.5;  // 글자를 3초쯤 보여 준 뒤 다시 구체로 풀려 되풀이한다
  let W, H, q, pts = [], t0 = 0, now = 0, spin = 0, again = false, on = false, raf = 0, mx = -999, my = -999;

  const sample = (w, h, paint, step) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); paint(x);
    const d = x.getImageData(0, 0, w, h).data, o = [];
    for (let j = step / 2, r = 0; j < h; j += step / 2, r++) for (let i = (r % 2 ? step / 2 : 0) + step / 2; i < w; i += step) if (d[((j | 0) * w + (i | 0)) * 4 + 3] > 120) o.push([i, j]);
    return o;
  };
  const build = () => {
    const box = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); if (!box.width) return;
    W = box.width; H = box.height; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); seed = 11;
    const col = W / 4, small = W < 560, fs = Math.min(col * (small ? 1.28 : 1.42), H * 1.02), step = small ? 4.2 : 6.6; q = step * .5;
    const isz = Math.min(col * .62, H * .58), cw = Math.ceil(col * 1.1), all = [];
    CH.forEach((ch, c) => {
      const ox = c * col + col / 2 - cw / 2;
      const L = sample(cw, Math.ceil(H), x => { x.font = `800 ${fs}px Hahmlet`; x.textAlign = 'center'; const m = x.measureText(ch); x.fillText(ch, cw / 2, H / 2 + (ch === '+' ? (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 : fs * .355)); }, step);
      const I = sample(cw, Math.ceil(H), x => { x.translate(cw / 2 - isz / 2, H / 2 - isz / 2); x.scale(isz / 24, isz / 24); x.lineWidth = 1.7; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(ICON[c])); }, small ? 3 : 4.4);
      // 가까운 자리끼리 잇되 조금 섞어서, 덩어리가 풀렸다가 다시 짜이는 느낌을 낸다
      const key = p => p[0] + p[1] * .6 + rnd() * col * .3; L.sort((a, b) => key(a) - key(b)); I.sort((a, b) => key(a) - key(b));
      L.forEach((l, i) => { const k = I[Math.floor(i / L.length * I.length)]; all.push({ c, ix: ox + k[0], iy: k[1], lx: ox + l[0], ly: l[1], dup: L.length / I.length, d: rnd(), w: (rnd() - .5) * 2 }); });
    });
    // 구체 자리: 피보나치 구를 섞어서 나눠 준다
    const idx = all.map((_, i) => i); for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    all.forEach((p, i) => { const n = idx[i], y = 1 - (n + .5) / all.length * 2, r = Math.sqrt(1 - y * y), a = n * 2.39996; p.s = [Math.cos(a) * r, y, Math.sin(a) * r]; });
    pts = all;
  };
  const draw = t => {
    g.clearRect(0, 0, W, H);
    const R = Math.min(W, H) * .43, yaw = spin * .7, grow = again ? 1 : out(cl(t / .7)), P = [new Path2D(), new Path2D()], done = t > END && t < BACK;
    for (const p of pts) {
      const a = io(cl((t - T1 - p.c * GAP - p.d * .35) / MOVE)), u = io(cl((t - BACK - p.d * .35) / 1.1)), b = io(cl((t - T2 - p.c * GAP - p.d * .3) / MOVE));
      let x, y, s;
      if (b < 1 || u > 0) {
        const X = p.s[0] * Math.cos(yaw) - p.s[2] * Math.sin(yaw), Z = p.s[0] * Math.sin(yaw) + p.s[2] * Math.cos(yaw), f = (Z + 1) / 2;
        const sx = W / 2 + X * R * (.6 + .4 * grow), sy = H / 2 + p.s[1] * R * (.6 + .4 * grow), ss = q * (.22 + f * .5) * grow;
        const w1 = Math.sin(Math.PI * a) * p.w * 46, w2 = Math.sin(Math.PI * b) * p.w * 38;
        x = sx + (p.ix - sx) * a; y = sy + (p.iy - sy) * a + w1; s = ss + (q * .62 - ss) * a;
        x += (p.lx - x) * b + w2 * .5; y += (p.ly - y) * b + w2; s += (q * .92 - s) * b;
        if (u > 0) { const w3 = Math.sin(Math.PI * u) * p.w * 46; x += (sx - x) * u + w3 * .5; y += (sy - y) * u + w3; s += (ss - s) * u; }
      } else { x = p.lx; y = p.ly; s = q * .92; }
      if (done && !calm) {
        // 다 모인 뒤: 비스듬한 물결이 지나가고, 마우스 근처 점은 비켜선다
        const wave = Math.sin((x + y * .7) / 90 - (t - END) * 1.7); s *= 1 - .24 * cl((wave - .55) / .45);
        const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy; if (d2 < 4900) { const d = Math.sqrt(d2) || 1, f = (1 - d / 70) * 20; x += dx / d * f; y += dy / d * f; }
      }
      const k = P[p.c === 3 ? 1 : 0]; k.moveTo(x, y - s); k.lineTo(x + s, y); k.lineTo(x, y + s); k.lineTo(x - s, y); k.closePath();
    }
    g.fillStyle = INK; g.fill(P[0]); g.fillStyle = HOT; g.fill(P[1]);
    labels.forEach((l, c) => l.classList.toggle('on', t > T1 + c * GAP + .8 && t < BACK)); word.classList.toggle('on', t > END - .55 && t < BACK);
  };
  const loop = ms => { raf = 0; if (!on) { t0 = 0; return; } if (t0) { const d = Math.min(.05, (ms - t0) / 1000); now += d; spin += d; } if (now > LOOP) { now = .4; again = true; } t0 = ms; draw(now); raf = requestAnimationFrame(loop); };
  Promise.all([document.fonts.load('800 100px Hahmlet', 'SR+')]).catch(() => {}).then(() => {
    build(); if (calm) { draw(END + .1); return; } draw(0);
    new ResizeObserver(() => { const w = cv.getBoundingClientRect().width; if (Math.abs(w - W) > 1) { build(); draw(now); } }).observe(cv);
    new IntersectionObserver(e => { on = e[0].isIntersecting; if (on && !raf) raf = requestAnimationFrame(loop); }, { threshold: .35 }).observe(root);
    root.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(); mx = e.clientX - b.left; my = e.clientY - b.top; }); root.addEventListener('pointerleave', () => { mx = my = -999; });
  });
})();

// 비교 영상: 폰에서는 위아래로 나눈 세로판을 쓴다
document.querySelectorAll('video.cmp').forEach(v => {
  const m = matchMedia('(max-width: 640px)'), wide = v.getAttribute('poster'), set = () => { const s = m.matches; const [w, h] = (s ? v.dataset.sizeM : '1800x1060').split('x'); v.width = w; v.height = h; v.poster = s ? v.dataset.posterM : wide; v.src = s ? v.dataset.srcM : v.dataset.src; };
  set(); m.addEventListener('change', () => { const p = !v.paused; set(); if (p) v.play().catch(() => {}); });
});

// 단계 그림 속 구체: 히어로 구체와 같은 점을 작게 돌린다
(() => {
  const list = [...document.querySelectorAll('.orb')]; if (!list.length) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const orbs = list.map(e => { const r = +e.dataset.r, n = +e.dataset.n; return { r, ps: e.querySelectorAll('path'), p: [...Array(n)].map((_, i) => { const y = 1 - (i + .5) / n * 2, k = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * k, y, Math.sin(a) * k, i % 7 === 0]; }) }; });
  const draw = t => orbs.forEach(o => {
    const d = ['', ''], c = Math.cos(t * .5), s = Math.sin(t * .5);
    for (const [x, y, z, hot] of o.p) { const X = (x * c - z * s) * o.r * .92, Z = x * s + z * c, q = (o.r < 20 ? .9 : 1.1) + (Z + 1) * (o.r < 20 ? .4 : 1.05), Y = y * o.r * .92; d[hot ? 1 : 0] += `M${X.toFixed(1)} ${(Y - q).toFixed(1)}l${q.toFixed(1)} ${q.toFixed(1)}l${-q.toFixed(1)} ${q.toFixed(1)}l${-q.toFixed(1)} ${-q.toFixed(1)}z`; }
    o.ps[0].setAttribute('d', d[0]); o.ps[1].setAttribute('d', d[1]);
  });
  draw(0); if (still) return;
  let on = false, last = 0; const loop = ms => { if (!on) return; if (ms - last > 45) { last = ms; draw(ms / 1000); } requestAnimationFrame(loop); };
  new IntersectionObserver(e => { const w = on; on = e[0].isIntersecting; if (on && !w) requestAnimationFrame(loop); }).observe(document.querySelector('.lvls'));
})();

// 유튜브: 누르면 그때 플레이어를 불러온다
document.querySelectorAll('.yt-play').forEach(b => b.addEventListener('click', () => {
  const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.id}?autoplay=1&rel=0`; f.title = b.getAttribute('aria-label'); f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; b.replaceWith(f);
}));

// 커리큘럼: 전부 펼치기 / 접기
(() => {
  const btn = document.querySelector('.pt-all'), pts = [...document.querySelectorAll('.pt')];
  if (!btn) return;
  const sync = () => { const all = pts.every(p => p.open); btn.textContent = all ? '전부 접기' : '전부 펼치기'; btn.setAttribute('aria-expanded', all); };
  btn.addEventListener('click', () => { const open = !pts.every(p => p.open); pts.forEach(p => { p.open = open; }); });
  pts.forEach(p => p.addEventListener('toggle', sync));
})();

// 폰: 영상 속 글자가 읽히게 확대하고, 재생 시각에 맞춰 볼 곳으로 옮긴다 (확대 배율은 ssr.css .cam)
document.querySelectorAll('video[data-pan]').forEach(v => {
  const keys = (matchMedia('(max-width: 640px)').matches && v.dataset.panM || v.dataset.pan).split('|').map(k => { const [t, p] = k.split(':'); const [x, y, z] = p.split(' '); return [+t, `${x}% ${y}%`, z || 1.75]; });
  const go = () => { const k = keys.filter(k => k[0] <= v.currentTime + .05).pop(); v.style.transformOrigin = k[1]; v.style.setProperty('--p', k[1]); v.style.setProperty('--z', k[2]); };
  go(); v.addEventListener('timeupdate', go); v.addEventListener('seeked', go);
});

// 개인정보 가리기: 화면에 들어오면 원본 위로 가린 결과가 지나간다
(() => {
  const w = document.querySelector('.wipe'); if (!w) return;
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); w.classList.add('on'); } }, { threshold: .6 }).observe(w);
})();

// 단계 길: 플러스 캐릭터가 1 → 2 → 3으로 뛰고, 도착한 단계의 카드가 도드라진다
(() => {
  const l = document.querySelector('.lvls'), h = l && l.querySelector('.hop'); if (!h || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let at = 1, id = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const step = async () => {
    h.dataset.p = 'press'; await wait(140); h.dataset.p = 'fly';
    const to = at % 3 + 1, w = (l.clientWidth + 24) / 3, a = (at - 1) * w, b = (to - 1) * w;
    const go = h.animate([{ transform: `translate(${a}px,0)`, easing: 'cubic-bezier(.3,0,.6,1)' }, { transform: `translate(${(a + b) / 2}px,${to > at ? -36 : -58}px)`, easing: 'cubic-bezier(.4,0,.8,1)' }, { transform: `translate(${b}px,0)` }], { duration: to > at ? 520 : 700, fill: 'forwards' });
    go.onfinish = () => { at = to; l.dataset.at = at; h.dataset.p = 'press'; setTimeout(() => { h.dataset.p = 'stand'; }, 140); };
  };
  new IntersectionObserver(e => { clearInterval(id); if (e[0].isIntersecting) id = setInterval(step, 3000); }, { threshold: .3 }).observe(l);
})();

// 시청자 후기: 화살표를 누르면 한 화면씩 넘기고, 끝에서는 처음으로 돌아간다
document.querySelectorAll('.cm').forEach(c => {
  const v = c.querySelector('.cm-v');
  c.querySelectorAll('.cm-b').forEach(b => b.addEventListener('click', () => {
    const d = +b.dataset.go, max = v.scrollWidth - v.clientWidth, step = v.clientWidth + parseFloat(getComputedStyle(v).columnGap);
    const to = d > 0 ? (v.scrollLeft > max - 8 ? 0 : v.scrollLeft + step) : (v.scrollLeft < 8 ? max : v.scrollLeft - step);
    v.scrollTo({ left: to, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
});
