(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!Element.prototype.animate || !window.IntersectionObserver) return;
  const main = document.querySelector('main');
  if (!main) return;
  const cards = 'article[data-group],.cms-post-card,.workshop-card,.pro-link,.discovery-card,.atelier-feature,.app-home-highlight-card,section article';
  const images = 'figure img,.cover img,.cms-post-card img,.workshop-card img,.atelier-feature img,.community-photo';
  const seen = new WeakSet();
  const positions = new WeakMap();
  const running = new Set();
  let index = 0;
  function motion(el, frames, duration) {
    const animation = el.animate(frames,{duration,easing:'cubic-bezier(.16,.76,.26,1)'});
    running.add(animation);
    animation.finished.then(()=>running.delete(animation),()=>running.delete(animation));
  }
  const visible = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting || document.hidden || reduced.matches) continue;
      const el = entry.target;
      visible.unobserve(el);
      if (el.tagName === 'IMG') {
        motion(el,[{transform:'perspective(1000px) rotateY(-5deg) scale(1.055)'},{transform:'none'}],1250);
      } else {
        const d = positions.get(el) % 2 ? 1 : -1;
        motion(el,[{transform:'perspective(950px) translateX('+d*42+'px) rotateY('+d*8+'deg) scale(.96)',opacity:.64},{transform:'none',opacity:1}],880);
      }
    }
  },{threshold:.035});
  function register(el) {
    if (seen.has(el) || !el.matches(cards+','+images) || el.closest('dialog,.post-rich-text') || el.matches('article.post-page')) return;
    if (el.tagName !== 'IMG') positions.set(el,index++);
    seen.add(el);visible.observe(el);
  }
  function scan(node) {
    if (!(node instanceof Element)) return;
    register(node);node.querySelectorAll(cards+','+images).forEach(register);
  }
  const style = document.createElement('style');
  style.textContent = '@supports (overflow-x:clip){html:has(main){overflow-x:clip}} @media(hover:hover) and (prefers-reduced-motion:no-preference){main :is(.cover,.atelier-feature,.cms-post-card,.workshop-card) img{transition:scale .55s ease}main :is(.cover,.atelier-feature,.cms-post-card,.workshop-card):hover img{scale:1.025}}';
  document.head.append(style);
  scan(main);
  new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(scan))).observe(main,{childList:true,subtree:true});
  reduced.addEventListener('change',()=>{if(reduced.matches)running.forEach(a=>a.cancel());});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){for(const el of main.querySelectorAll(cards+','+images)){if(!seen.has(el))register(el);}}});
})();
