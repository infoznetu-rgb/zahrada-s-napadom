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
    const leaves = '<path class="vine" d="M8 380 C110 320 22 230 114 173 S122 66 178 23 M74 247 C17 240 22 197 26 180 Q85 195 74 247 M114 173 Q108 107 64 102 Q58 156 114 173 M138 120 Q191 105 190 62 Q140 71 138 120 M163 54 Q133 49 130 24 Q160 23 163 54"/>';
    const ornament = '<svg aria-hidden="true" viewBox="0 0 210 400" preserveAspectRatio="xMidYMid meet">'+leaves+'</svg>';
    dialog.innerHTML = '<div class="gate left">'+ornament+'</div><div class="gate right">'+ornament+'</div><div class="greeting"><small>Jozef Kameník</small><p>Vitaj v záhrade<br><i>s nápadom.</i></p></div><button type="button" autofocus>Preskočiť</button>';
    dialog.querySelector('.greeting').insertAdjacentHTML('afterbegin','<svg class="welcome-bloom" viewBox="0 0 120 120" aria-hidden="true"><g class="bloom-petals" fill="#d9e8a4">'+Array.from({length:8},(_,i)=>'<ellipse cx="60" cy="33" rx="12" ry="25" transform="rotate('+i*45+' 60 60)"/>').join('')+'</g><circle cx="60" cy="60" r="13" fill="#d9bd7a"/></svg>');dialog.querySelector('.greeting').insertAdjacentHTML('beforeend','<span class="welcome-motto">Každý veľký nápad začína malým semienkom.</span>');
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
    const timer = setTimeout(finish, 7000);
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
    if (!explicitReplay) { try { localStorage.setItem('garden-welcome-seen-v6','1'); } catch(e) {} }
  }
  if (explicitReplay) {
    document.addEventListener('visibilitychange', startWhenVisible);
    startWhenVisible();
    return;
  }
  if (reduced.matches) return;
  try { if (localStorage.getItem('garden-welcome-seen-v6')) return; } catch(e) {}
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