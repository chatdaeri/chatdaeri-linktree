// 스크롤해 내려오면 구역 안의 내용이 차례로 떠오른다 (한 번만 · 움직임 줄이기 설정이면 끔)
(() => {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // 고정 스크롤 구역([data-dash])과 첫 화면은 제외한다
  const items = document.querySelectorAll([
    '.trend-head', '.thinks > li', '.band', '.p4-label', '.p4', '.voice-one', '.sec-head', '.fit-card', '.quote',
    '.who-photo', '.who-body > *', '.pr-head', '.pr-card', '.form', '.faq > details', '.ask',
    '.intro3 > article', '.panels figure', '.round', '.cur-note', '.cur-cta'
  ].join(','));
  const io = new IntersectionObserver(entries => {
    entries.filter(e => e.isIntersecting).forEach((e, i) => {
      const el = e.target;
      io.unobserve(el);
      el.style.animationDelay = Math.min(i, 5) * 90 + 'ms';
      el.classList.add('rv-in');
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  items.forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight * 0.9) return; // 처음부터 보이는 것은 그대로 둔다
    el.classList.add('rv');
    el.addEventListener('animationend', e => {
      if (e.target !== el) return;
      el.classList.remove('rv', 'rv-in'); el.style.animationDelay = '';
    });
    io.observe(el);
  });
})();
