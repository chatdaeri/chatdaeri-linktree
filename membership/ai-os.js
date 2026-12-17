// AI OS 강의 페이지: 대시보드 구역을 고정하고 스크롤에 맞춰 패널을 차례로 확대한다 (데스크톱 · 움직임 줄이기 꺼짐일 때만)
(() => {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const mm = gsap.matchMedia();

  // [6] 대시보드: 섹션을 고정하고 스크롤에 맞춰 패널로 차례로 확대 + 세컨드 브레인 구체를 스크롤만큼 돌린다 (데스크톱만)
  mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
    const dash = document.querySelector('[data-dash]');
    const frame = dash.querySelector('.shot-frame'), media = frame.querySelector('.shot-media');
    const steps = [...dash.querySelectorAll('.dash-steps li')];
    document.documentElement.classList.add('motion-on');
    // 영상 원본 1600×1000 기준 영역 [x0, y0, x1, y1]. null = 전체
    const regions = [null, [24, 60, 396, 240], [470, 240, 1130, 860], [1204, 465, 1576, 717], [1204, 741, 1576, 1000], null];
    const view = r => {
      const W = frame.clientWidth, H = frame.clientHeight, k = W / 1600;
      if (!r) return { x: 0, y: 0, scale: 1 };
      const [x0, y0, x1, y1] = r, rw = (x1 - x0) * k, rh = (y1 - y0) * k;
      const s = Math.min(W / rw, H / rh) * 0.86;
      const cx = (x0 + x1) / 2 * k, cy = (y0 + y1) / 2 * k;
      const x = Math.min(0, Math.max(W - W * s, W / 2 - cx * s));
      const y = Math.min(0, Math.max(H - H * s, H / 2 - cy * s));
      return { x, y, scale: s };
    };
    const HOLD = 0.7, MOVE = 1;
    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
    tl.set(media, view(null)).to({}, { duration: HOLD });
    regions.slice(1).forEach(r => {
      tl.to(media, { x: () => view(r).x, y: () => view(r).y, scale: () => view(r).scale, duration: MOVE })
        .to({}, { duration: HOLD });
    });
    const setStep = i => steps.forEach((li, k) => li.classList.toggle('on', k === i));
    setStep(0);
    ScrollTrigger.create({
      animation: tl, trigger: dash, start: 'center center+=32', end: () => '+=' + window.innerHeight * 3.2,
      pin: dash, pinSpacing: true, scrub: 0.6, invalidateOnRefresh: true,
      onUpdate: () => {
        const seg = Math.floor(Math.max(0, tl.time() - HOLD / 2) / (HOLD + MOVE) + 0.5);
        const i = seg >= regions.length - 1 ? 0 : seg;
        setStep(i); frame.classList.toggle('zoomed', i > 0);
      }
    });

    // 구체 회전: 영상(240프레임, 8초)을 재생하지 않고 스크롤 위치의 장면으로 옮긴다. 섹션을 지나는 동안 한 번
    const TURNS = 1;
    let want = 0, busy = false;
    const seek = () => {
      const d = media.duration;
      if (busy || !d || media.readyState < 1) return;
      const t = Math.min(d - 1 / 30, (want * TURNS % 1) * d);
      if (Math.abs(media.currentTime - t) < 1 / 90) return;
      busy = true; media.currentTime = t;
    };
    const done = () => { busy = false; seek(); };
    media.addEventListener('seeked', done);
    media.addEventListener('loadedmetadata', seek);
    media.preload = 'auto'; media.load();
    ScrollTrigger.create({ trigger: '#dash', start: 'top bottom', end: 'bottom top', onUpdate: s => { want = s.progress; seek(); } });

    return () => {
      media.removeEventListener('seeked', done); media.removeEventListener('loadedmetadata', seek);
      document.documentElement.classList.remove('motion-on'); frame.classList.remove('zoomed'); gsap.set(media, { clearProps: 'all' });
    };
  });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
