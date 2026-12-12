(() => {
  const root = document.querySelector('#post-content') || document.querySelector('main article') || document.querySelector('main');
  const title = root?.querySelector('h1');
  if (!title || !Element.prototype.animate) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '↻  Prehrať 3D efekt';
  button.style.cssText = 'display:inline-flex;align-items:center;min-height:44px;margin:6px 0 10px;padding:8px 16px;border:1px solid #40775b;border-radius:22px;background:#eef4e9;color:#16432e;font:600 15px/1.3 system-ui;cursor:pointer';
  title.after(button);
  const clip = title.parentElement.matches('header, section, .project-page-head') ? title.parentElement : title;
  const running = new Set();
  function animate(element, frames, duration) {
    const animation = element.animate(frames, {duration, easing:'cubic-bezier(.22,.62,.28,1)'});
    running.add(animation);
    animation.finished.then(() => running.delete(animation), () => running.delete(animation));
  }
  function stop() { running.forEach(animation => animation.cancel()); running.clear(); }
  function play() {
    stop();
    animate(clip, [
      {transform:'perspective(850px) rotateY(-27deg) rotateX(7deg) scale(.86)',transformOrigin:'12% 50%'},
      {transform:'perspective(850px) rotateY(5deg) rotateX(-2deg) scale(.99)',transformOrigin:'12% 50%',offset:.65},
      {transform:'none',transformOrigin:'12% 50%'}
    ], 1550);
  }
  button.addEventListener('click', play);
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting || document.visibilityState !== 'visible') continue;
      observer.unobserve(entry.target);
      if (reduced.matches) continue;
      if (entry.target === title) play();
      else animate(entry.target, [
        {transform:'perspective(1000px) rotateY(18deg) scale(.88)'},
        {transform:'perspective(1000px) rotateY(-3deg) scale(.985)',offset:.7},
        {transform:'none'}
      ], 1300);
    }
  });
  const cover = root.querySelector('#post-cover,figure img,.post-cover img') || root.querySelector('img');
  function arm() {
    observer.observe(title);
    if (cover) observer.observe(cover);
  }
  function ready() { if (document.visibilityState === 'visible') requestAnimationFrame(() => requestAnimationFrame(arm)); }
  if (document.readyState === 'complete') ready();
  else window.addEventListener('load', ready, {once:true});
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !title.dataset.motionVisited) { title.dataset.motionVisited='1'; ready(); } });
  window.addEventListener('pageshow', event => { if (event.persisted && !reduced.matches) ready(); });
  reduced.addEventListener('change', () => { if (reduced.matches) stop(); });
})();
