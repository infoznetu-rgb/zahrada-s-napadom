const BLOG_URL="https://bkyappgttwjxakkwycub.supabase.co";
const BLOG_KEY="sb_publishable_xgl_GnkeKPFDCtyr1RtnnA_f6aaPdS4";
const blogDb=window.supabase.createClient(BLOG_URL,BLOG_KEY);

const BLOG_CATEGORY_ORDER=[
  "Záhrada",
  "Hortenzie",
  "Dielňa",
  "Dom a záhrada",
  "Vychytávky",
  "Sezónne tipy",
  "Recyklácia",
  "Hobby",
  "Recepty zo záhrady"
];

const blogState={
  posts:[],
  activeCategory:"Všetko",
  query:""
};

const BLOG_RETURN_STATE_KEY="zahrada_blog_return_state_v1";
const BLOG_RETURN_STATE=(()=> {
  try {
    const saved=JSON.parse(sessionStorage.getItem(BLOG_RETURN_STATE_KEY)||"null");
    if(!saved||Date.now()-saved.savedAt>2*60*60*1000)return null;
    const savedUrl=new URL(saved.listUrl,window.location.origin);
    if(savedUrl.pathname!==window.location.pathname)return null;
    const currentUrl=new URL(window.location.href);
    if(!currentUrl.searchParams.has("q")&&!currentUrl.searchParams.has("kategoria")){
      history.replaceState(null,"",savedUrl.pathname+savedUrl.search+savedUrl.hash);
    }
    return saved;
  }catch(_){return null;}
})();

function blogEsc(value){
  return String(value??"").replace(/[&<>"']/g,c=>({
    "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"
  }[c]));
}

function blogHref(p){if(Array.isArray(p?.tags)&&p.tags.includes("__manual_publication"))return "/prispevok.html?slug="+encodeURIComponent(p.slug);const s=String(p?.slug||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");return "/blog/"+s+"/"}

function blogCoverUrl(value,post){
  const slug=String(post?.slug||"").toLowerCase();
  const url=String(value||"").trim();
  if(/^https?:\/\//i.test(url))return url;
  if(url&&!/\/assets\/blog\/seo100\/.*\.svg$/i.test(url))return url;

  const category=String(post?.category||"");
  const tags=Array.isArray(post?.tags)?post.tags.join(" "):String(post?.tags||"");
  const topic=[slug,post?.title||"",post?.excerpt||"",tags]
    .join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();

  if(/ph-pod|kysla-pod|test-pod|poda-ph/.test(topic))
    return "/assets/blog/seo-specific/ph-pody.jpg";
  if(/paradaj|paprika|uhork|cuketa|mrkva|redkov|salat|spenat|zemiak|fazul|hrach|cibul/.test(topic))
    return "/assets/blog/03-vyvyseny-zahon.webp";
  if(/hortenz|pivon|levand|ruze|rododendron|host|tulipan|narcis|georgin|muskat/.test(topic))
    return "/assets/hero-ziva-zahrada.png";
  if(/jahod|malin|ribez|egres|cucoried|jablon|hrusk|slivk|ceres|ovoc/.test(topic))
    return "/assets/blog/32-zber-ovocia.webp";
  if(/travnik|kosen|vertikut|mach-v-travniku/.test(topic))
    return "/assets/blog/jesenna-starostlivost-o-travnik.webp";
  if(/dazd|zavlah|hadic|voda/.test(topic))
    return "/assets/blog/02-dazdova-voda.webp";
  if(/kompost/.test(topic))return "/assets/blog/04-kompost.webp";
  if(/vyvysen|zahon/.test(topic))return "/assets/blog/03-vyvyseny-zahon.webp";
  if(/drevo|plot|lavick|pergol|teras/.test(topic))return "/assets/blog/27-ochrana-dreva.webp";
  if(/brus|kov|zvar|hrdza|naradie/.test(topic))return "/assets/blog/28-kut-na-brusenie.webp";

  if(category==="Trávnik")return "/assets/blog/jesenna-starostlivost-o-travnik.webp";
  if(category==="Ovocie"||category==="Ovocná záhrada")return "/assets/blog/32-zber-ovocia.webp";
  if(category==="Zelenina"||category==="Zeleninová záhrada")return "/assets/blog/03-vyvyseny-zahon.webp";
  if(category==="Okrasná záhrada"||category==="Hortenzie a pivónie")return "/assets/hero-ziva-zahrada.png";
  if(category==="Dom a záhrada")return "/assets/blog/35-sedenie-zahrada.webp";
  if(category==="Dielňa · Kov")return "/assets/blog/28-kut-na-brusenie.webp";
  if(category==="Dielňa · Drevo")return "/assets/blog/27-ochrana-dreva.webp";
  if(category==="Dielňa"||category==="Domáci majster")return "/assets/blog/20-pracovny-stol.webp";
  if(category==="Voda a závlaha")return "/assets/blog/02-dazdova-voda.webp";
  return "/assets/blog/30-male-vylepsenia.webp";
}


function blogCountLabel(count){
  if(count===1)return "1 článok";
  if(count>=2&&count<=4)return `${count} články`;
  return `${count} článkov`;
}

function blogNormalize(value){
  return String(value||"")
    .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .toLowerCase().trim();
}

function isRecipePost(post){
  return blogNormalize(post?.category)==="recepty zo zahrady";
}

function blogMatchesQuery(post,query){
  const q=blogNormalize(query);
  if(!q)return true;
  const hay=blogNormalize([
    post.title,post.excerpt,post.category,
    Array.isArray(post.tags)?post.tags.join(" "):post.tags,
    post.content
  ].filter(Boolean).join(" "));
  return q.split(/\s+/).filter(Boolean).every(word=>hay.includes(word));
}

function staticBlogPosts(){
  return [...document.querySelectorAll("#cms-blog-list .cms-post-card.is-blog")].map((card,index)=>{
    const slug=String(card.dataset.postSlug||"").trim();
    const title=card.querySelector("h3")?.textContent?.trim()||"";
    if(!slug||!title)return null;
    const tag=card.querySelector(".tag")?.textContent||"";
    return {
      slug,title,
      excerpt:card.querySelector(".cms-post-body > p")?.textContent?.trim()||"",
      category:tag.replace(/^BLOG\s*[·•-]\s*/i,"").trim()||"Ostatné",
      cover_url:card.querySelector(".cms-post-image img")?.getAttribute("src")||"",
      published_at:card.dataset.publishedAt||"2000-01-01",
      tags:[],content:"",staticOrder:index
    };
  }).filter(post=>post&&!isRecipePost(post));
}

function renderBlogCard(p){
  const resolvedCover=blogCoverUrl(p.cover_url,p);
  return `<article class="cms-post-card is-blog" data-blog-category="${blogEsc(p.category||"Tip")}" data-post-slug="${blogEsc(p.slug)}" data-post-type="blog">
    <a class="cms-post-image" href="${blogEsc(blogHref(p))}">
      ${resolvedCover
        ? `<img src="${blogEsc(resolvedCover)}" alt="${blogEsc(p.title)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/assets/blog/fallback-cover.svg'">`
        : `<div class="cms-post-placeholder">BLOG · ${blogEsc(p.category||"Tip")}</div>`}
    </a>
    <div class="cms-post-body">
      <span class="tag">BLOG · ${blogEsc(p.category||"Tip")}</span>
      <h3><a href="${blogEsc(blogHref(p))}">${blogEsc(p.title)}</a></h3>
      <p>${blogEsc(p.excerpt||"")}</p>
      <div class="cms-card-actions">
        <a class="project-link" href="${blogEsc(blogHref(p))}">${p.category==="Recepty zo záhrady"?"Otvoriť recept →":"Čítať blog →"}</a>
      </div>
    </div>
  </article>`;
}

function orderedCategories(posts){
  const counts=new Map();
  posts.forEach(p=>{
    const category=(p.category||"Ostatné").trim()||"Ostatné";
    counts.set(category,(counts.get(category)||0)+1);
  });

  return [...counts.entries()].sort(([a],[b])=>{
    const ai=BLOG_CATEGORY_ORDER.indexOf(a);
    const bi=BLOG_CATEGORY_ORDER.indexOf(b);
    if(ai!==-1||bi!==-1){
      if(ai===-1)return 1;
      if(bi===-1)return -1;
      return ai-bi;
    }
    return a.localeCompare(b,"sk");
  });
}

function setCategory(category,{updateUrl=true}={}){
  const valid=new Set(["Všetko",...orderedCategories(blogState.posts).map(([name])=>name)]);
  blogState.activeCategory=valid.has(category)?category:"Všetko";

  document.querySelectorAll("[data-blog-filter]").forEach(btn=>{
    const active=btn.dataset.blogFilter===blogState.activeCategory;
    btn.classList.toggle("is-active",active);
    btn.setAttribute("aria-pressed",String(active));
    if(active) {const details=btn.closest("details");if(details)details.open=true;}
  });

  renderVisiblePosts();

  if(updateUrl){
    const url=new URL(window.location.href);
    if(blogState.activeCategory==="Všetko")url.searchParams.delete("kategoria");
    else url.searchParams.set("kategoria",blogState.activeCategory);
    history.replaceState(null,"",url.pathname+url.search+url.hash);
  }
}

function renderFilters(){
  const filters=document.querySelector("#blog-category-filters");
  if(!filters)return;

  const categories=orderedCategories(blogState.posts);
  const allButton=`<button type="button" class="blog-filter-chip" data-blog-filter="Všetko" aria-pressed="false">
    <span>Všetko</span><b>${blogState.posts.length}</b>
  </button>`;

  const primary=categories.slice(0,7);
  const rest=categories.slice(7);
  const chip=([name,count])=>`<button type="button" class="blog-filter-chip" data-blog-filter="${blogEsc(name)}" aria-pressed="false"><span>${blogEsc(name)}</span><b>${count}</b></button>`;
  filters.innerHTML=allButton+primary.map(chip).join("")+(rest.length?`<details class="extra-categories"><summary>Ďalšie témy (${rest.length})</summary><div>${rest.map(chip).join("")}</div></details>`:"");

  filters.onclick=event=>{
    const button=event.target.closest("[data-blog-filter]");
    if(!button)return;
    setCategory(button.dataset.blogFilter);
  };
}

function renderVisiblePosts(){
  const root=document.querySelector("#cms-blog-list");
  const empty=document.querySelector("#blog-empty");
  const summary=document.querySelector("#blog-filter-summary");
  if(!root)return;

  let filtered=blogState.activeCategory==="Všetko"
    ? blogState.posts
    : blogState.posts.filter(p=>(p.category||"Ostatné")===blogState.activeCategory);

  filtered=filtered.filter(p=>blogMatchesQuery(p,blogState.query));

  root.innerHTML=filtered.map(renderBlogCard).join("");
  if(empty){
    empty.hidden=filtered.length>0;
    if(!filtered.length)empty.textContent=blogState.query
      ? "Pre toto hľadanie som nenašiel žiadny článok."
      : "V tejto kategórii zatiaľ nie sú články.";
  }

  if(summary){
    const prefix=blogState.activeCategory==="Všetko"?"":blogState.activeCategory+" · ";
    summary.textContent=prefix+(blogState.query
      ? blogCountLabel(filtered.length)+" pre „"+blogState.query+"“"
      : "Zobrazených "+blogCountLabel(filtered.length));
  }
}

async function loadHiddenBlogSlugs(){
  try{
    const response=await fetch("/data/hidden-blog-slugs.json",{cache:"no-cache"});
    if(!response.ok)return new Set();
    const slugs=await response.json();
    return new Set(Array.isArray(slugs)?slugs.map(String):[]);
  }catch(_){
    return new Set();
  }
}

async function loadBlog(){
  const empty=document.querySelector("#blog-empty");
  const summary=document.querySelector("#blog-filter-summary");

  let localPosts=[];
  try{
    const response=await fetch("/data/seo-blog-100-list.json",{cache:"no-cache"});
    if(response.ok)localPosts=await response.json();
  }catch(_){}

  const hiddenSlugs=await loadHiddenBlogSlugs();
  const staticPostsAll=staticBlogPosts();
  const reviewedSlugs=new Set([...staticPostsAll,...(Array.isArray(localPosts)?localPosts:[])].map(post=>String(post.slug)));
  const manual=post=>Array.isArray(post?.tags)&&post.tags.includes("__manual_publication");
  const visiblePost=post=>!isRecipePost(post)&&(manual(post)||(!hiddenSlugs.has(String(post?.slug||""))&&reviewedSlugs.has(String(post?.slug||""))));
  const staticPosts=staticPostsAll.filter(visiblePost);
  const staticOrder=new Map(staticPosts.map((post,index)=>[post.slug,index]));
  const sortPosts=posts=>posts.filter(visiblePost).sort((a,b)=>{
    if(manual(a)!==manual(b))return manual(a)?-1:1;
    const aOrder=staticOrder.get(a.slug);
    const bOrder=staticOrder.get(b.slug);
    if(aOrder!==undefined||bOrder!==undefined){
      if(aOrder===undefined)return 1;
      if(bOrder===undefined)return -1;
      return aOrder-bOrder;
    }
    return String(b.published_at||"").localeCompare(String(a.published_at||""));
  });
  const mergePosts=(...groups)=>{
    const merged=new Map();
    groups.flat().forEach(post=>{
      if(post?.slug&&visiblePost(post)&&!merged.has(post.slug))merged.set(post.slug,post);
    });
    return sortPosts([...merged.values()]);
  };

  const params=new URLSearchParams(window.location.search);
  const requested=params.get("kategoria");
  blogState.query=(params.get("q")||"").trim();
  const search=document.querySelector("#blog-search");
  const clear=document.querySelector("#blog-search-clear");
  if(search)search.value=blogState.query;
  if(clear)clear.hidden=!blogState.query;

  // Show static and curated articles before waiting for the CMS.
  blogState.posts=mergePosts(Array.isArray(localPosts)?localPosts:[],staticPosts);
  if(blogState.posts.length){
    renderFilters();
    setCategory(requested||"Všetko",{updateUrl:false});
  }else{
    if(empty)empty.hidden=false;
    if(summary)summary.textContent="Momentálne nie sú dostupné články.";
  }

  try{
    const result=await Promise.race([
      blogDb.from("zahrada_posts")
        .select("slug,title,excerpt,category,cover_url,published_at,tags,content")
        .eq("status","published")
        .eq("content_type","blog")
        .neq("category","Recepty zo záhrady")
        .order("published_at",{ascending:false})
        .limit(300),
      new Promise(resolve=>setTimeout(()=>resolve({data:null,error:new Error("CMS request timeout")}),4500))
    ]);
    const remotePosts=(!result?.error&&Array.isArray(result?.data))
      ?result.data.filter(visiblePost)
      :[];
    if(remotePosts.length){
      blogState.posts=mergePosts(Array.isArray(localPosts)?localPosts:[],staticPosts,remotePosts);
      renderFilters();
      setCategory(requested||"Všetko",{updateUrl:false});
    }
  }catch(_){}

  if(BLOG_RETURN_STATE){
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      window.scrollTo(0,Math.max(0,Number(BLOG_RETURN_STATE.scrollY)||0));
      try{sessionStorage.removeItem(BLOG_RETURN_STATE_KEY);}catch(_){}
    }));
  }
}

const blogSearch=document.querySelector("#blog-search");
const blogSearchClear=document.querySelector("#blog-search-clear");
let blogSearchTrackTimer=null;

function setBlogQuery(value,{updateUrl=true}={}){
  blogState.query=String(value||"").trim();
  if(blogSearchClear)blogSearchClear.hidden=!blogState.query;
  renderVisiblePosts();
  if(updateUrl){
    const url=new URL(window.location.href);
    if(blogState.query)url.searchParams.set("q",blogState.query);
    else url.searchParams.delete("q");
    history.replaceState(null,"",url.pathname+url.search+url.hash);
  }
}

blogSearch?.addEventListener("input",()=>{
  setBlogQuery(blogSearch.value);
  clearTimeout(blogSearchTrackTimer);
  const q=blogSearch.value.trim();
  if(q.length>=2)blogSearchTrackTimer=setTimeout(()=>window.ZahradaApp?.trackEvent?.("search_used",{label:"blog_search"}),500);
});
blogSearchClear?.addEventListener("click",()=>{
  if(blogSearch)blogSearch.value="";
  setBlogQuery("");
  blogSearch?.focus();
});

function rememberBlogReturnState(event){
  if(event){
    const link=event.target?.closest?.('a[href^="/blog/"]');
    if(!link||!document.querySelector("#cms-blog-list")?.contains(link)||
       event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  }
  try{
    sessionStorage.setItem(BLOG_RETURN_STATE_KEY,JSON.stringify({
      savedAt:Date.now(),
      scrollY:window.scrollY,
      listUrl:window.location.href
    }));
  }catch(_){}
}

document.addEventListener("click",rememberBlogReturnState,true);
window.addEventListener("pagehide",()=>rememberBlogReturnState());

loadBlog();
