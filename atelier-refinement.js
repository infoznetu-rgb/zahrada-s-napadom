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