// The headline unfolds first. The cover lifts into place when it enters view.
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || !window.IntersectionObserver || !Element.prototype.animate) return;
  const root = document.querySelector('#post-content, main article, main');
  if (!root) return;
  const active = new Set();
  const watched = new WeakSet();
  const seen = new Set();
  function reveal(element, type) {
    if (reduced.matches || seen.has(type)) return;
    seen.add(type);
    const cover = type === 'cover';
    const animation = element.animate([
      {transform: cover ? 'perspective(1050px) rotateY(-12deg) rotateX(5deg) scale(.93)' : 'perspective(850px) rotateX(-20deg) translateY(12px)', transformOrigin: cover ? '26% 50%' : '0 100%'},
      {transform: 'none', transformOrigin: cover ? '26% 50%' : '0 100%'}
    ], {duration: cover ? 940 : 680, easing: 'cubic-bezier(.16,1,.3,1)'});
    active.add(animation);
    animation.finished.then(() => active.delete(animation), () => active.delete(animation));
  }
  const visible = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      visible.unobserve(target);
      reveal(target, target.tagName === 'H1' ? 'title' : 'cover');
    }
  });
  function watch() {
    const heading = root.querySelector('h1');
    const cover = root.querySelector('#post-cover, figure img, .post-cover img, img:not([aria-hidden="true"])');
    for (const element of [heading, cover]) {
      if (!element || watched.has(element)) continue;
      if (element === cover && !element.getAttribute('src') && !element.srcset) continue;
      watched.add(element);
      visible.observe(element);
    }
    return heading && cover && watched.has(cover);
  }
  if (!watch() && root.id === 'post-content') {
    const changes = new MutationObserver(() => { if (watch()) changes.disconnect(); });
    changes.observe(root, {subtree:true, childList:true, attributes:true, attributeFilter:['src','srcset','hidden']});
  }
  reduced.addEventListener('change', () => {
    if (reduced.matches) { visible.disconnect(); active.forEach(animation => animation.cancel()); }
  });
})();
