(()=> {
  const page=document.querySelector('.atelier-refresh');
  if(!page)return;
  function showTarget(hash,scroll=false){
    if(!hash||hash==='#')return;
    let target;try{target=document.getElementById(decodeURIComponent(hash.slice(1)))}catch{return}
    if(!target)return;
    const parents=[];let node=target.parentElement;
    while(node){if(node.tagName==='DETAILS'&&!node.open){node.open=true;parents.push(node)}node=node.parentElement}
    if(scroll&&parents.length)requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
  }
  showTarget(location.hash,true);
  // A CMS section can be hidden on initial load. Restore the original direct link once it appears.
  const initialVideo=document.getElementById('videa');
  if(initialVideo?.hidden&&location.hash==='#videa'){
    const watch=new MutationObserver(()=>{if(!initialVideo.hidden){watch.disconnect();if(location.hash==='#videa')requestAnimationFrame(()=>initialVideo.scrollIntoView({block:'start'}));}});
    watch.observe(initialVideo,{attributes:true,attributeFilter:['hidden']});
    setTimeout(()=>watch.disconnect(),12000);
  }
  // Adapt to the actual video dimensions, even when a cover was cropped to landscape.
  const videos=document.getElementById('cms-video-grid');
  if(videos){
    const prepared=new WeakSet();
    const observer='IntersectionObserver'in window?new IntersectionObserver(entries=>{
      entries.forEach(entry=>{if(entry.isIntersecting){entry.target.preload='metadata';observer.unobserve(entry.target)}});
    },{rootMargin:'160px'}):null;
    function prepare(){
      videos.querySelectorAll('.cms-video-card video').forEach(video=>{
        if(prepared.has(video))return;prepared.add(video);
        const preview=video.closest('.cms-video-preview');
        if(!preview)return;
        const apply=(w,h)=>{if(!w||!h)return;let r=w/h;preview.classList.toggle('is-portrait',r<.82);preview.classList.toggle('is-square',r>=.82&&r<1.25)};
        // These three existing videos were confirmed to have portrait content.
        const title=video.closest('article')?.querySelector('h3')?.textContent?.trim()||'';
        if(/^(Výroba hojdačky|Tvoriť ma baví\.\.\.|Panvica na grilovanie z poľnohospodárskeho disku 50cm priemer)$/.test(title))apply(9,16);
        const metadata=()=>apply(video.videoWidth,video.videoHeight);
        video.addEventListener('loadedmetadata',metadata);video.addEventListener('resize',metadata);
        if(video.readyState>=1)metadata();
        observer?.observe(video);
      });
    }
    new MutationObserver(prepare).observe(videos,{childList:true,subtree:true});
    prepare();
  }
  window.addEventListener('hashchange',()=>showTarget(location.hash,true));
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href]');if(!a)return;
    const url=new URL(a.href,location.href);
    if(url.origin===location.origin&&url.pathname===location.pathname)showTarget(url.hash);
  },true);
  if(page.classList.contains('gallery-refresh')){
    const button=document.querySelector('.site-header .menu'),nav=document.getElementById('mobile-nav');
    if(button&&nav){
      const set=open=>{nav.classList.toggle('is-open',open);button.setAttribute('aria-expanded',String(open))};
      button.addEventListener('click',()=>set(button.getAttribute('aria-expanded')!=='true'));
      nav.addEventListener('click',e=>{if(e.target.closest('a'))set(false)});
      document.addEventListener('keydown',e=>{if(e.key==='Escape'&&button.getAttribute('aria-expanded')==='true'){set(false);button.focus()}});
      document.addEventListener('click',e=>{if(!e.target.closest('.site-header'))set(false)});
    }
  }
})();