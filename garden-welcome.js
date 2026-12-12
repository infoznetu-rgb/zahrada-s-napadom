(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const replay = document.querySelector('#prehrat-privitanie');
  if (!replay) return;
  replay.hidden = false;
  function play() {
    if (document.querySelector('dialog.garden-welcome[open]')) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'garden-welcome';
    dialog.setAttribute('aria-label','Vitaj v Záhrade s nápadom');
    dialog.innerHTML = '<div class="film-gallery" aria-hidden="true"><figure class="film-panel"><img src="/fotogaleria/foto/1000008728.webp" alt=""></figure><figure class="film-panel"><img src="/fotogaleria/foto/1000008547.webp" alt=""></figure><figure class="film-panel"><img src="/fotogaleria/foto/1000013914.webp" alt=""></figure></div><div class="film-shade"></div><div class="film-copy"><small>OD NÁPADU K REALITE</small><span><b>Záhrada</b></span><span><b>s nápadom.</b></span><p>Jozef Kameník</p></div><div class="film-credit">Z VLASTNEJ DIELNE</div><div class="film-progress"></div><button type="button" autofocus>Preskočiť</button>';
    dialog.querySelectorAll('img').forEach(img => img.addEventListener('error', () => { img.style.display = 'none'; }, {once:true}));
    const before = document.activeElement;
    let closed = false;
    function finish() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      reduced.removeEventListener?.('change', finish);
      window.removeEventListener('pagehide', finish);
      if (typeof dialog.close === 'function') dialog.close();
      dialog.remove();
      if (before instanceof HTMLElement && before !== document.body && before.isConnected) before.focus({preventScroll:true});
    }
    dialog.querySelector('button').onclick = finish;
    dialog.addEventListener('cancel', e => { e.preventDefault(); finish(); });
    const timer = setTimeout(finish, 10000);
    document.body.append(dialog);
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else {
      dialog.setAttribute('open', '');
      dialog.setAttribute('role', 'dialog');
      dialog.style.zIndex = '2147483647';
      dialog.querySelector('button').focus();
    }
    reduced.addEventListener?.('change', finish);
    window.addEventListener('pagehide', finish, {once:true});
  }
  replay.addEventListener('click', play);
  const explicitReplay = new URLSearchParams(location.search).get('privitanie') === '1' ||
    location.hash === '#prehrat-privitanie';
  if (!explicitReplay && location.hash && location.hash !== '#domov') return;
  function startWhenVisible() {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', startWhenVisible);
    play();
    if (!explicitReplay) { try { localStorage.setItem('garden-welcome-seen-v11','1'); } catch(e) {} }
  }
  if (explicitReplay) {
    document.addEventListener('visibilitychange', startWhenVisible);
    startWhenVisible();
    return;
  }
  if (reduced.matches) return;
  try { if (localStorage.getItem('garden-welcome-seen-v11')) return; } catch(e) {}
  const params = new URLSearchParams(location.search);
  const mobileHome = location.pathname.endsWith('/moja-zahrada.html');
  const appHome = mobileHome && (params.get('source') === 'pwa' ||
    matchMedia('(display-mode: standalone)').matches ||
    matchMedia('(display-mode: window-controls-overlay)').matches || navigator.standalone === true);
  if (appHome) {
    let returning = document.hidden;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        returning = true;
        document.querySelector('dialog.garden-welcome button')?.click();
      } else if (returning) {
        returning = false;
        if (!location.hash || location.hash === '#domov') play();
      }
    });
    const navigation = performance.getEntriesByType('navigation')[0];
    if (!document.hidden && navigation?.type !== 'back_forward') play();
    return;
  }
  // Visiting from an article should return to the homepage without an interruption.
  const navigation = performance.getEntriesByType('navigation')[0];
  const internal = document.referrer && new URL(document.referrer).origin === location.origin;
  if (navigation?.type === 'back_forward' || (internal && navigation?.type !== 'reload')) return;
  document.addEventListener('visibilitychange', startWhenVisible);
  startWhenVisible();
})();