const SUPABASE_URL="https://bkyappgttwjxakkwycub.supabase.co";
const SUPABASE_KEY="sb_publishable_xgl_GnkeKPFDCtyr1RtnnA_f6aaPdS4";
if(!window.supabase){document.querySelector("#auth-message").textContent="Prihlasovaciu službu sa nepodarilo načítať. Skontroluj internet a obnov stránku.";throw new Error("Supabase SDK unavailable");}
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);

let posts=[];
let gallery=[];
let postVideos=[];
let homeVideos=[];
let homeGallery=[];
let siteSettings={};
let currentPost=null;
let mediaLoaded=false;
let analyticsLoaded=false;
let analyticsRefreshTimer=null;
let radarLoaded=false;
let oporyLoaded=false;
let commentsLoaded=false;
let comments=[];
let communitySubmissionsLoaded=false;
let communitySubmissions=[];
let commentContacts={};
let contestLoaded=false;
let contestRecord=null;
let contestEntries=[];

const $=(s)=>document.querySelector(s);
const $$=(s)=>[...document.querySelectorAll(s)];
const authScreen=$("#auth-screen");
const app=$("#admin-app");
const authMessage=$("#auth-message");
const saveState=$("#save-state");

function setMessage(el,text,type=""){el.textContent=text||"";el.className="message "+type}
function setSave(text){saveState.textContent=text}
function slugify(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,90)}
function esc(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[c]))}
function formatDate(v){if(!v)return"—";return new Intl.DateTimeFormat("sk-SK",{day:"2-digit",month:"2-digit",year:"numeric"}).format(new Date(v))}

let recoveringPassword=new URLSearchParams(location.hash.slice(1)).get("type")==="recovery";
function showPasswordRecovery(){
  recoveringPassword=true;
  showAuth();
  $("#login-form").hidden=true;
  $("#password-reset-request").hidden=true;
  $("#password-recovery-form").hidden=false;
  setMessage(authMessage,"Po overení odkazu si nastav nové heslo.");
}
async function checkAdmin(){
  if(recoveringPassword){showPasswordRecovery();return}
  let session;
  try {const result=await db.auth.getSession();if(result.error)throw result.error;session=result.data.session;}catch{showAuth();setMessage(authMessage,"Nepodarilo sa overiť pripojenie. Skús znova.","error");return}
  if(!session){showAuth();return}
  let role;
  try{role=await db.from("zahrada_admins").select("user_id").eq("user_id",session.user.id).maybeSingle();}catch{showAuth();setMessage(authMessage,"Správcovskú rolu sa nepodarilo overiť. Skús znova.","error");return}
  if(role.error){showAuth();setMessage(authMessage,"Správcovskú rolu sa nepodarilo overiť. Skús znova.","error");return}
  if(!role.data){await db.auth.signOut();showAuth();setMessage(authMessage,"Tento účet nemá oprávnenie správcu.","error");return}
  try{localStorage.setItem("zahrada-analytics-owner-v1","1")}catch(e){}
  showApp(session.user);
  await loadAll();
}
function showAuth(){authScreen.hidden=false;app.hidden=true}
function showApp(user){authScreen.hidden=true;app.hidden=false;$("#admin-email").textContent=user.email||""}

$("#login-form").addEventListener("submit",async(e)=>{
  e.preventDefault();setMessage(authMessage,"Prihlasujem…");
  try {const {error}=await db.auth.signInWithPassword({email:$("#login-email").value.trim(),password:$("#login-password").value});
  if(error){setMessage(authMessage,"Prihlásenie sa nepodarilo. Skontroluj e-mail, heslo a pripojenie.","error");return}
  await checkAdmin();}catch{setMessage(authMessage,"Prihlasovaciu službu sa nepodarilo kontaktovať. Skús znova.","error");}
});

$("#logout-btn").addEventListener("click",async()=>{await db.auth.signOut();location.reload()});
db.auth.onAuthStateChange((event)=>{
  if(event==="PASSWORD_RECOVERY")showPasswordRecovery();
  if(event==="SIGNED_OUT")showAuth();
});

$("#password-reset-request").addEventListener("click",async()=>{
  const email=$("#login-email");
  if(!email.reportValidity())return;
  const button=$("#password-reset-request");button.disabled=true;
  setMessage(authMessage,"Posielam obnovovací odkaz…");
  try{
    const {error}=await db.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:new URL("/admin/",location.origin).href});
    if(error){setMessage(authMessage,error.status===429?"Príliš veľa pokusov. Počkaj niekoľko minút a skús to znova.":"Odkaz sa nepodarilo odoslať. Skús to neskôr.","error");return}
    setMessage(authMessage,"Ak má tento e-mail vytvorený účet, príde obnovovací odkaz. Skontroluj aj spam. Otvor najnovší odkaz a nastav nové heslo.","success");
    setTimeout(()=>{button.disabled=false},60000);
  }catch{setMessage(authMessage,"Nepodarilo sa pripojiť. Skontroluj internet a skús to neskôr.","error")}
  finally{if(authMessage.classList.contains("error"))button.disabled=false}
});
$("#password-recovery-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const password=$("#recovery-password"),confirm=$("#recovery-password-confirm");
  if(password.value.length<12){setMessage(authMessage,"Heslo musí mať aspoň 12 znakov.","error");return}
  if(password.value!==confirm.value){setMessage(authMessage,"Heslá sa nezhodujú.","error");return}
  const button=form.querySelector('button[type="submit"]');button.disabled=true;
  try{
    const {data,error:sessionError}=await db.auth.getSession();
    if(sessionError||!data.session||!recoveringPassword){setMessage(authMessage,"Obnovovací odkaz vypršal alebo nie je platný. Vyžiadaj si nový odkaz cez prihlasovaciu stránku.","error");return}
    const {error}=await db.auth.updateUser({password:password.value});
    if(error){setMessage(authMessage,"Heslo sa nepodarilo uložiť. Skús iné silné heslo; pri neplatnom odkaze si vyžiadaj nový.","error");return}
    form.reset();
    await db.auth.signOut({scope:"local"});
    recoveringPassword=false;
    history.replaceState(null,"",location.pathname);
    $("#password-recovery-form").hidden=true;$("#login-form").hidden=false;$("#login-form").reset();$("#password-reset-request").hidden=false;
    showAuth();setMessage(authMessage,"Nové heslo je uložené. Prihlás sa e-mailom a novým heslom.","success");
  }catch{setMessage(authMessage,"Heslo sa nepodarilo uložiť. Skontroluj pripojenie a platnosť odkazu.","error")}
  finally{button.disabled=false}
});

function setSidebarOpen(open){
  document.querySelector(".sidebar")?.classList.toggle("open",open);
  document.body.classList.toggle("admin-menu-open",open);
}
function activateView(name){
  if(!["dashboard","analytics","posts","editor","gallery","media","videos","settings","radar","opory-interest","comments","community-submissions","workshop-images"].includes(name))return;
  document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));
  document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.view===name&&!b.dataset.scrollTarget));
  setSidebarOpen(false);
  if(name==="media"&&!mediaLoaded)loadMediaLibrary();
  if(name==="analytics"){
    if(!analyticsLoaded)loadAnalytics();
    startAnalyticsRefreshPolling();
  }else stopAnalyticsRefreshPolling();
  if(name==="radar"&&!radarLoaded)loadRadarAdmin();
  if(name==="opory-interest"&&!oporyLoaded)loadOporyAdmin();
  if(name==="comments"&&!commentsLoaded)loadComments();
  if(name==="community-submissions"&&!communitySubmissionsLoaded)loadCommunitySubmissions();
  if(name==="contest"&&!contestLoaded)loadContestAdmin();
}
document.addEventListener("click",(e)=>{
  const projectBtn=e.target.closest("[data-new-project]");
  if(projectBtn&&!app.hidden){openEditor();$("#post-content-type").value="project";$("#post-category").value="Dielňa s nápadom";return}
  const newBtn=e.target.closest("[data-new-post]");
  if(newBtn&&!app.hidden){openEditor();return}
  const viewBtn=e.target.closest("[data-view]");
  if(viewBtn&&!app.hidden){
    if(viewBtn.hasAttribute("data-show-public")){$("#post-filter").value="public";$("#post-search").value="";$("#post-category-filter").value="all";$("#post-type-filter").value="all";postPage=1;renderPosts()}
    activateView(viewBtn.dataset.view);
    const targetId=viewBtn.dataset.scrollTarget;
    if(targetId)requestAnimationFrame(()=>{
      const target=document.getElementById(targetId);
      target?.scrollIntoView({behavior:"smooth",block:"start"});
      target?.focus({preventScroll:true});
    });
  }
});
$("#sidebar-toggle").addEventListener("click",()=>setSidebarOpen(!document.querySelector(".sidebar").classList.contains("open")));
$("#editor-cancel").addEventListener("click",()=>activateView("posts"));

async function loadAll(){
  setSave("Načítavam…");
  const results=await Promise.allSettled([loadPosts(),loadSettings()]);
  if(results.some(r=>r.status==="rejected"||r.value===false))setSave("Niektoré údaje nedostupné");else setSave("Pripravené");
}

const MANUAL_PUBLICATION_TAG="__manual_publication";
let catalogReady=false;
function isManualPublication(p){return p.status==="published"&&Array.isArray(p.tags)&&p.tags.includes(MANUAL_PUBLICATION_TAG)}
async function loadPosts(){
  const [records,catalog]=await Promise.allSettled([
    db.from("zahrada_posts").select("*").order("created_at",{ascending:false}),
    fetch("./catalog.json",{cache:"no-store"}).then(response=>{if(!response.ok)throw new Error("catalog");return response.json()})
  ]);
  const dbOk=records.status==="fulfilled"&&!records.value.error;
  const catalogOk=catalog.status==="fulfilled"&&Array.isArray(catalog.value);
  catalogReady=catalogOk;
  const stored=dbOk?(records.value.data||[]).map(p=>({...p,_manual:isManualPublication(p)})):[];
  const reviewed=catalogOk?catalog.value.map(p=>({...p,id:"public:"+p.slug,status:"published",_reviewed:true,_staticSeo:p.content_type==="blog",_staticArticle:p.content_type==="project"})):[];
  posts=[...reviewed,...stored].sort((a,b)=>String(b.published_at||b.created_at||"").localeCompare(String(a.published_at||a.created_at||"")));
  renderStats();
  if(!dbOk)$("#stat-drafts").textContent="–";
  if(!catalogOk)$("#stat-published").textContent="–";
  refreshCategoryFilter();renderPosts();
  return dbOk&&catalogOk;
}

function renderStats(){
  $("#stat-published").textContent=posts.filter(p=>p._reviewed||p._manual).length;
  $("#stat-drafts").textContent=posts.filter(p=>p.status==="draft").length;
  $("#stat-total").textContent=posts.length;
  const reviewed=posts.filter(p=>p._reviewed||p._manual);
  renderPostRows($("#recent-posts"),(reviewed.length?reviewed:posts).slice(0,5));
}

let postPage=1;
const POST_PAGE_SIZE=30;
function refreshCategoryFilter(){
 const select=$("#post-category-filter"),previous=select.value;
 const categories=[...new Set(["Dielňa s nápadom","Záhrada","Recepty zo záhrady",...posts.map(p=>String(p.category||"Nezaradené").trim())])].sort((a,b)=>a.localeCompare(b,"sk"));
 select.innerHTML='<option value="all">Všetky kategórie</option>'+categories.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join("");
 select.value=categories.includes(previous)?previous:"all";
}
function renderPosts(){
 const q=$("#post-search").value.trim().toLocaleLowerCase("sk"),status=$("#post-filter").value,category=$("#post-category-filter").value,type=$("#post-type-filter").value,sort=$("#post-sort").value;
 const filtered=posts.filter(p=>{
  const searchable=[p.title,p.category,p.slug,p.excerpt].map(v=>String(v||"")).join(" ").toLocaleLowerCase("sk");
  return (status==="all"||(status==="public"&&(p._reviewed||p._manual))||(status==="draft"&&!p._reviewed&&p.status==="draft")||(status==="legacy"&&!p._reviewed&&!p._manual&&p.status==="published"))&&(category==="all"||String(p.category||"Nezaradené").trim()===category)&&(type==="all"||(type==="static"?Boolean(p._reviewed):type==="project"?p.content_type==="project":p.content_type==="blog"))&&(!q||searchable.includes(q));
 }).sort((a,b)=>{
  if(status==="all"&&Boolean(a._reviewed)!==Boolean(b._reviewed))return a._reviewed?-1:1;
  if(sort==="title")return String(a.title||"").localeCompare(String(b.title||""),"sk");
  const date=p=>String(p.published_at||p.created_at||p.updated_at||"");
  return sort==="oldest"?date(a).localeCompare(date(b)):date(b).localeCompare(date(a));
 });
 const pages=Math.max(1,Math.ceil(filtered.length/POST_PAGE_SIZE));
 postPage=Math.min(Math.max(1,postPage),pages);
 $("#posts-count").textContent="Nájdených "+filtered.length+" z "+posts.length+" príspevkov";
 renderPostRows($("#posts-list"),filtered.slice((postPage-1)*POST_PAGE_SIZE,postPage*POST_PAGE_SIZE));
 $("#posts-page-label").textContent="Strana "+postPage+" z "+pages;
 $("#posts-prev").disabled=postPage<=1;
 $("#posts-next").disabled=postPage>=pages;
}
["post-search","post-filter","post-category-filter","post-type-filter","post-sort"].forEach(id=>$("#"+id).addEventListener(id==="post-search"?"input":"change",()=>{postPage=1;renderPosts()}));
$("#posts-prev").addEventListener("click",()=>{postPage--;renderPosts()});
$("#posts-next").addEventListener("click",()=>{postPage++;renderPosts()});

// Keep a neutral thumbnail visible until the image actually loads. Inline
// onerror handlers are blocked by the admin content security policy.
function bindPostThumbnail(img){
  const frame=img.closest(".post-thumb-frame");
  if(!frame)return;
  const show=()=>frame.classList.toggle("has-image",img.naturalWidth>0);
  img.addEventListener("load",show,{once:true});
  img.addEventListener("error",()=>frame.classList.remove("has-image"),{once:true});
  if(img.complete)show();
}

function renderPostRows(container,list){
  if(!list.length){container.innerHTML='<div class="empty">Zatiaľ tu nie sú žiadne príspevky.</div>';return}
  container.innerHTML=list.map(p=>{
    const reviewed=Boolean(p._reviewed);
    const status=reviewed?"Na verejnom webe":p._manual?"Zverejnené":p.status==="published"?"Starší záznam databázy":"Koncept";
    const typeLabel=p.content_type==="blog"?"Blog":"Projekt";
    const cover=String(p.cover_url||"");
    const safeCover=cover.startsWith("/")&&!cover.startsWith("//")||/^https:\/\//i.test(cover);
    const publicLink=reviewed&&typeof p.url==="string"&&p.url.startsWith("/")&&!p.url.startsWith("//");
    return `<article class="post-row">
      <div class="post-thumb post-thumb-frame"><span class="post-thumb-placeholder">Bez náhľadu</span>${safeCover?`<img class="post-thumb-image" src="${esc(cover)}" alt="" loading="lazy" decoding="async">`:""}</div>
      <div class="post-meta"><h4>${esc(p.title)}</h4><p>${typeLabel} · ${esc(p.category)} · <span class="badge ${reviewed||p._manual?"published":"draft"}">${status}</span></p></div>
      <div class="post-actions">${publicLink?`<a class="mini-btn" href="${esc(p.url)}" target="_blank" rel="noopener">Pozrieť web</a>`:`${p._manual?`<a class="mini-btn" href="/prispevok.html?slug=${encodeURIComponent(p.slug)}" target="_blank" rel="noopener">Pozrieť web</a>`:""}<button class="mini-btn" data-edit-id="${esc(p.id)}" type="button">Upraviť</button>`}</div>
    </article>`;
  }).join("");
  container.querySelectorAll(".post-thumb-image").forEach(bindPostThumbnail);
  container.querySelectorAll("[data-edit-id]").forEach(b=>b.addEventListener("click",()=>openEditor(b.dataset.editId)));
}

function openWorkshopImages(slug){
 if(slug!=="kovove-opory-pre-rastliny"){alert("Pre tento článok ešte nie je pripravené nahrávanie fotografií.");return}
 $("#workshop-photo-title").textContent="Kovové opory pre rastliny";
 $("#workshop-photo-status").textContent="Nahraj 1 až 3 fotografie. Po nahratí sa automaticky zobrazia v článku.";
 $("#workshop-photo-input").value="";
 activateView("workshop-images");
}
$("#workshop-photo-submit").addEventListener("click",async()=>{
 const files=[...$("#workshop-photo-input").files];
 if(!files.length){alert("Najskôr vyber fotografie.");return}
 if(files.length>3){alert("Vyber najviac 3 fotografie.");return}
 const button=$("#workshop-photo-submit");button.disabled=true;
 try{
  for(let i=0;i<files.length;i++){
   const file=files[i];
   if(!file.type.startsWith("image/"))throw new Error("Súbor "+file.name+" nie je obrázok.");
   if(file.size>12*1024*1024)throw new Error("Fotografia "+file.name+" je väčšia ako 12 MB.");
   $("#workshop-photo-status").textContent="Nahrávam fotografiu "+(i+1)+" z "+files.length+"…";
   const ext=file.type==="image/webp"?"webp":file.type==="image/png"?"png":file.type==="image/jpeg"?"jpg":null;
   if(!ext)throw new Error("Použi JPG, PNG alebo WebP.");
   const canvas=document.createElement("canvas"),img=await createImageBitmap(file);
   const scale=Math.min(1,1600/img.width);canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
   canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);img.close();
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",.83));
   if(!blob)throw new Error("Nepodarilo sa spracovať obrázok.");
   const path="workshop/kovove-opory-pre-rastliny/foto-"+(i+1)+".webp";
   const {error}=await db.storage.from("zahrada-media").upload(path,blob,{contentType:"image/webp",upsert:true,cacheControl:"60"});
   if(error)throw error;
  }
  $("#workshop-photo-status").textContent="Hotovo. Fotografie sú nahrané. Otvor článok a obnov stránku.";
  $("#workshop-photo-link").hidden=false;
 }catch(error){$("#workshop-photo-status").textContent="Nahrávanie zlyhalo: "+error.message}
 finally{button.disabled=false}
});
$("#workshop-photo-back").addEventListener("click",()=>activateView("posts"));

function openEditor(id=null){
  if(app.hidden)return;
  currentPost=id?posts.find(p=>p.id===id):null;
  if(id&&(!currentPost||currentPost._reviewed))return;
  gallery=Array.isArray(currentPost?.gallery)?[...currentPost.gallery]:[];
  postVideos=Array.isArray(currentPost?.videos)?[...currentPost.videos]:[];
  $("#post-id").value=currentPost?.id||"";
  $("#post-title").value=currentPost?.title||"";
  $("#post-slug").value=currentPost?.slug||"";
  $("#post-content-type").value=currentPost?.content_type||"project";
  const category=currentPost?.category||"Záhrada",categorySelect=$("#post-category");
  if(![...categorySelect.options].some(option=>option.value===category))categorySelect.add(new Option(category,category));
  categorySelect.value=category;
  $("#post-tags").value=Array.isArray(currentPost?.tags)?currentPost.tags.filter(t=>t!==MANUAL_PUBLICATION_TAG).join(", "):"";
  if(currentPost)$("#post-slug").dataset.touched="1";else delete $("#post-slug").dataset.touched;
  $("#post-excerpt").value=currentPost?.excerpt||"";
  $("#post-content").value=currentPost?.content||"";
  $("#post-cover-url").value=currentPost?.cover_url||"";
  $("#editor-title").textContent=currentPost?"Upraviť príspevok":"Nový príspevok";
  $("#current-status").textContent=currentPost?._manual?"Zverejnené":currentPost?.status==="published"?"Starší záznam databázy":"Koncept";
  $("#publish-btn").textContent=currentPost?._manual?"Uložiť a aktualizovať web":"Zverejniť";
  $("#save-draft-btn").textContent=currentPost?.status==="published"?"Stiahnuť do konceptu":"Uložiť koncept";
  $("#delete-post-btn").hidden=!currentPost;
  renderCover();
  renderGallery();
  renderPostVideos();
  activateView("editor");
}

$("#post-title").addEventListener("input",()=>{
  if(!currentPost||!$("#post-slug").dataset.touched) $("#post-slug").value=slugify($("#post-title").value);
});
$("#post-slug").addEventListener("input",()=>{$("#post-slug").dataset.touched="1";$("#post-slug").value=slugify($("#post-slug").value)});

function renderCover(){
  const url=$("#post-cover-url").value;
  $("#cover-preview").innerHTML=url?`<img src="${esc(url)}" alt="Náhľad hlavnej fotografie">`:"<span>Zatiaľ bez fotografie</span>";
}
function renderGallery(){
  const box=$("#gallery-preview");
  box.innerHTML=gallery.map((url,i)=>`<div class="gallery-item"><img src="${esc(url)}" alt=""><div class="gallery-controls">
    <button type="button" data-gallery-left="${i}" aria-label="Posunúť doľava" ${i===0?"disabled":""}>←</button>
    <button type="button" data-gallery-right="${i}" aria-label="Posunúť doprava" ${i===gallery.length-1?"disabled":""}>→</button>
    <button type="button" data-remove-gallery="${i}" aria-label="Odstrániť">×</button>
  </div></div>`).join("");
  box.querySelectorAll("[data-remove-gallery]").forEach(b=>b.addEventListener("click",()=>{gallery.splice(Number(b.dataset.removeGallery),1);renderGallery()}));
  box.querySelectorAll("[data-gallery-left]").forEach(b=>b.addEventListener("click",()=>moveItem(gallery,Number(b.dataset.galleryLeft),-1,renderGallery)));
  box.querySelectorAll("[data-gallery-right]").forEach(b=>b.addEventListener("click",()=>moveItem(gallery,Number(b.dataset.galleryRight),1,renderGallery)));
}

function moveItem(list,index,delta,render){
  const next=index+delta;if(next<0||next>=list.length)return;
  [list[index],list[next]]=[list[next],list[index]];render();
}

function renderPostVideos(){
  const box=$("#post-videos-preview");
  if(!box)return;
  if(!postVideos.length){box.innerHTML='<div class="empty compact">Zatiaľ bez videa.</div>';return}
  box.innerHTML=postVideos.map((url,i)=>`<div class="admin-video-item"><video src="${esc(url)}" controls preload="metadata"></video><div class="post-video-controls">
    <button type="button" data-post-video-up="${i}" aria-label="Posunúť hore" ${i===0?"disabled":""}>↑</button>
    <button type="button" data-post-video-down="${i}" aria-label="Posunúť dole" ${i===postVideos.length-1?"disabled":""}>↓</button>
    <button type="button" data-remove-post-video="${i}" aria-label="Odstrániť video">×</button>
  </div></div>`).join("");
  box.querySelectorAll("[data-remove-post-video]").forEach(b=>b.addEventListener("click",()=>{postVideos.splice(Number(b.dataset.removePostVideo),1);renderPostVideos()}));
  box.querySelectorAll("[data-post-video-up]").forEach(b=>b.addEventListener("click",()=>moveItem(postVideos,Number(b.dataset.postVideoUp),-1,renderPostVideos)));
  box.querySelectorAll("[data-post-video-down]").forEach(b=>b.addEventListener("click",()=>moveItem(postVideos,Number(b.dataset.postVideoDown),1,renderPostVideos)));
}

async function uploadMedia(file,prefix){
  if(file.size>100*1024*1024)throw new Error("Súbor je väčší ako 100 MB.");
  const ext=(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"");
  const path=`${prefix}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const {error}=await db.storage.from("zahrada-media").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type||undefined});
  if(error)throw error;
  return db.storage.from("zahrada-media").getPublicUrl(path).data.publicUrl;
}

async function uploadImage(file,slug){
  return uploadMedia(file,`posts/${slug||"obrazky"}`);
}

$("#post-cover-file").addEventListener("change",async(e)=>{
  const file=e.target.files?.[0];if(!file)return;
  try{setSave("Nahrávam fotografiu…");const url=await uploadImage(file,slugify($("#post-slug").value||$("#post-title").value));$("#post-cover-url").value=url;renderCover();setSave("Fotografia nahraná")}catch(err){alert("Fotografiu sa nepodarilo nahrať: "+err.message);setSave("Chyba")}
  e.target.value="";
});

$("#post-gallery-files").addEventListener("change",async(e)=>{
  const files=[...(e.target.files||[])];if(!files.length)return;
  try{setSave("Nahrávam galériu…");for(const file of files){gallery.push(await uploadImage(file,slugify($("#post-slug").value||$("#post-title").value)))}renderGallery();setSave("Galéria nahraná")}catch(err){alert("Niektorú fotografiu sa nepodarilo nahrať: "+err.message);setSave("Chyba")}
  e.target.value="";
});

$("#post-video-files").addEventListener("change",async(e)=>{
  const files=[...(e.target.files||[])];if(!files.length)return;
  try{
    setSave("Nahrávam video…");
    const slug=slugify($("#post-slug").value||$("#post-title").value)||"prispevok";
    for(const file of files)postVideos.push(await uploadMedia(file,`posts/${slug}/video`));
    renderPostVideos();setSave("Video nahrané");
  }catch(err){alert("Video sa nepodarilo nahrať: "+err.message);setSave("Chyba")}
  e.target.value="";
});

let postSaving=false;
async function savePost(status){
  if(app.hidden||!["draft","published"].includes(status)||postSaving)return;
  if(status==="draft"&&currentPost?.status==="published"&&!confirm("Stiahnuť tento databázový príspevok z verejného webu a uložiť ako koncept?"))return;
  const title=$("#post-title").value.trim();
  const slug=slugify($("#post-slug").value||title);
  if(currentPost?._manual&&slug!==currentPost.slug){alert("Adresa zverejneného príspevku musí zostať rovnaká, aby fungovali existujúce odkazy.");return}
  if(!title||!slug){alert("Vyplň názov príspevku.");return}
  if(status==="published"&&$("#post-category").value==="Recepty zo záhrady"){alert("Recepty sú zatiaľ na verejnom webe pozastavené. Recept môžeš uložiť ako koncept.");return}
  if(status==="published"&&!catalogReady){alert("Zoznam existujúcich článkov sa nenačítal. Obnov administráciu a skús znova.");return}
  if(status==="published"&&posts.some(p=>p._reviewed&&p.slug===slug)){alert("Táto adresa už patrí statickému článku. Vyber inú adresu, aby sa pôvodný článok zachoval.");return}
  if(status==="published"&&!confirm("Zverejniť tento príspevok a jeho médiá na webe?"))return;
  postSaving=true;$("#publish-btn").disabled=$("#save-draft-btn").disabled=true;
  try{
  setSave("Ukladám…");
  const tags=$("#post-tags").value.split(",").map(x=>x.trim()).filter(x=>x&&x!==MANUAL_PUBLICATION_TAG);
  if(status==="published")tags.push(MANUAL_PUBLICATION_TAG);
  const payload={
    title,slug,
    content_type:$("#post-content-type").value==="blog"?"blog":"project",
    category:$("#post-category").value.trim()||"Záhrada",
    tags,
    excerpt:$("#post-excerpt").value.trim(),
    content:$("#post-content").value.trim(),
    cover_url:$("#post-cover-url").value||null,
    gallery,
    videos:postVideos,
    status,
    published_at:status==="published"?(currentPost?._manual&&currentPost.published_at||new Date().toISOString()):null
  };
  let result;
  if(currentPost) result=await db.from("zahrada_posts").update(payload).eq("id",currentPost.id).select().single();
  else result=await db.from("zahrada_posts").insert(payload).select().single();
  if(result.error){setSave("Chyba");alert("Príspevok sa nepodarilo uložiť: "+result.error.message);return}
  currentPost=result.data;
  await loadPosts();
  openEditor(currentPost.id);
  setSave(status==="published"?"Publikované":"Koncept uložený");
  }catch(error){setSave("Chyba");alert("Príspevok sa nepodarilo uložiť: "+(error.message||error))}
  finally{postSaving=false;$("#publish-btn").disabled=$("#save-draft-btn").disabled=false}
}
$("#save-draft-btn").addEventListener("click",()=>savePost("draft"));
$("#publish-btn").addEventListener("click",()=>savePost("published"));
$("#post-form").addEventListener("submit",event=>{event.preventDefault();savePost(currentPost?.status==="published"?"published":"draft")});

$("#delete-post-btn").addEventListener("click",async()=>{
  if(!currentPost)return;
  if(!confirm("Naozaj chceš tento príspevok vymazať?"))return;
  setSave("Vymazávam…");
  const {error}=await db.from("zahrada_posts").delete().eq("id",currentPost.id);
  if(error){alert("Príspevok sa nepodarilo vymazať: "+error.message);setSave("Chyba");return}
  await loadPosts();activateView("posts");setSave("Príspevok vymazaný");
});

async function loadSettings(){
  const {data,error}=await db.from("zahrada_site_settings").select("key,value");
  if(error){setSave("Chyba nastavení");return false}
  siteSettings=Object.fromEntries((data||[]).map(x=>[x.key,x.value]));
  const hero=siteSettings.hero||{};
  const contact=siteSettings.contact||{};
  const sections=siteSettings.home_sections||{};
  const social=siteSettings.social||{};
  const footer=siteSettings.footer||{};
  const seo=siteSettings.seo||{};
  const visible=siteSettings.visibility||{};
  homeVideos=Array.isArray(siteSettings.home_videos?.items)?siteSettings.home_videos.items:[];
  const gallerySettings=siteSettings.home_gallery||{};
  homeGallery=Array.isArray(gallerySettings.items)?gallerySettings.items:[];

  $("#hero-eyebrow-input").value=hero.eyebrow||"";
  $("#hero-title-input").value=hero.title||"";
  $("#hero-text-input").value=hero.text||"";

  const fillSection=(name)=>{
    const section=sections[name]||{};
    const k=$("#"+name+"-kicker-input"),t=$("#"+name+"-title-input"),x=$("#"+name+"-text-input");
    if(k)k.value=section.kicker||"";
    if(t)t.value=section.title||"";
    if(x)x.value=section.text||"";
  };
  ["projects","blog","videos","community"].forEach(fillSection);

  $("#contact-title-input").value=contact.title||"";
  $("#contact-text-input").value=contact.text||"";
  $("#contact-email-input").value=contact.email||"kamgardensk@gmail.com";
  $("#contact-facebook-input").value=contact.facebook||social.facebook||"";

  $("#social-facebook-input").value=social.facebook||contact.facebook||"";
  $("#social-instagram-input").value=social.instagram||"";
  $("#social-youtube-input").value=social.youtube||"";
  $("#footer-text-input").value=footer.text||"";
  $("#footer-copyright-input").value=footer.copyright||"";
  $("#seo-title-input").value=seo.title||"";
  $("#seo-description-input").value=seo.description||"";

  $("#home-gallery-title").value=gallerySettings.title||"Galéria nápadov";
  $("#home-gallery-kicker").value=gallerySettings.kicker||"DETAILY · VÝROBA · VÝSLEDOK";
  $("#home-gallery-text").value=gallerySettings.text||"Fotografie z výroby, hotových výrobkov a ďalších nápadov.";

  const defaults={season:true,maker:true,projects:true,blog:true,videos:true,gallery:true,community:true,facebook:true,contact:true};
  Object.keys(defaults).forEach(key=>{
    const el=$("#visible-"+key);
    if(el)el.checked=visible[key]!==false;
  });
  renderHomeVideos();
  renderHomeGallery();
  return true;
}

$("#settings-form").addEventListener("submit",async(e)=>{
  e.preventDefault();setSave("Ukladám stránku…");
  const hero={eyebrow:$("#hero-eyebrow-input").value.trim(),title:$("#hero-title-input").value.trim(),text:$("#hero-text-input").value.trim()};
  const sectionValue=(name)=>({kicker:$("#"+name+"-kicker-input").value.trim(),title:$("#"+name+"-title-input").value.trim(),text:$("#"+name+"-text-input").value.trim()});
  const home_sections={projects:sectionValue("projects"),blog:sectionValue("blog"),videos:sectionValue("videos"),community:sectionValue("community")};
  const social={facebook:$("#social-facebook-input").value.trim(),instagram:$("#social-instagram-input").value.trim(),youtube:$("#social-youtube-input").value.trim()};
  const contact={title:$("#contact-title-input").value.trim(),text:$("#contact-text-input").value.trim(),email:$("#contact-email-input").value.trim()||"kamgardensk@gmail.com",facebook:$("#contact-facebook-input").value.trim()||social.facebook};
  const footer={text:$("#footer-text-input").value.trim(),copyright:$("#footer-copyright-input").value.trim()};
  const seo={title:$("#seo-title-input").value.trim(),description:$("#seo-description-input").value.trim()};
  const visibility={};
  ["season","maker","projects","blog","videos","gallery","community","facebook","contact"].forEach(key=>visibility[key]=$("#visible-"+key).checked);
  const rows=[
    {key:"hero",value:hero},
    {key:"contact",value:contact},
    {key:"home_sections",value:home_sections},
    {key:"social",value:social},
    {key:"footer",value:footer},
    {key:"seo",value:seo},
    {key:"visibility",value:visibility}
  ];
  const {error}=await db.from("zahrada_site_settings").upsert(rows,{onConflict:"key"});
  if(error){alert("Nastavenia sa nepodarilo uložiť: "+error.message);setSave("Chyba");return}
  siteSettings={...siteSettings,hero,contact,home_sections,social,footer,seo,visibility};
  setSave("Stránka uložená");
});


let posterBusy=false;
const posterObjectUrls=new Set();
function safeVideoMedia(value){
  if(!value)return "";
  try{const u=new URL(String(value),location.origin);return u.protocol==="https:"?u.href:""}catch{return ""}
}
function canvasPoster(source,w,h){
  if(!w||!h)throw new Error("Obrázok zatiaľ nie je pripravený.");
  const canvas=document.createElement("canvas"),scale=Math.min(1,1280/Math.max(w,h));
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  canvas.getContext("2d").drawImage(source,0,0,canvas.width,canvas.height);
  return new Promise((resolve,reject)=>{
    try{canvas.toBlob(blob=>blob?resolve(new File([blob],"nahlad.jpg",{type:"image/jpeg"})):reject(new Error("Náhľad sa nepodarilo vytvoriť.")),"image/jpeg",.88)}
    catch(error){reject(error)}
  });
}
async function posterFromPhoto(file){
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>12*1024*1024)throw new Error("Použi JPG, PNG alebo WebP do 12 MB.");
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error("Fotografiu sa nepodarilo otvoriť."));img.src=url});
    return await canvasPoster(img,img.naturalWidth,img.naturalHeight);
  }finally{URL.revokeObjectURL(url)}
}
function videoWithPoster(settings,selected,poster){
  const items=Array.isArray(settings?.items)?settings.items:[];
  const matches=items.filter(v=>selected.id?v.id===selected.id&&v.url===selected.url:v.url===selected.url);
  if(matches.length!==1)throw new Error("Video sa medzitým zmenilo. Obnov administráciu.");
  return {...settings,items:items.map(v=>v===matches[0]?{...v,poster_url:poster}:v)};
}
async function persistVideoPoster(selected,file){
  const {data:row,error}=await db.from("zahrada_site_settings").select("value").eq("key","home_videos").single();
  if(error)throw error;
  videoWithPoster(row.value,selected,"");
  const url=await uploadMedia(file,"videos/posters");
  const next=videoWithPoster(row.value,selected,url);
  const {data,error:saveError}=await db.from("zahrada_site_settings").update({value:next}).eq("key","home_videos").eq("value",JSON.stringify(row.value)).select("value").single();
  if(saveError||!data)throw saveError||new Error("Nastavenia sa medzitým zmenili. Obnov administráciu.");
  siteSettings.home_videos=data.value;homeVideos=data.value.items;mediaLoaded=false;
  return url;
}
async function updateHomeVideos(transform){
  const {data:row,error}=await db.from("zahrada_site_settings").select("value").eq("key","home_videos").maybeSingle();
  if(error)throw error;
  const previous=row?.value||{};
  const items=Array.isArray(previous.items)?previous.items:[];
  const next={...previous,items:transform(items)};
  const result=row
    ?await db.from("zahrada_site_settings").update({value:next}).eq("key","home_videos").eq("value",JSON.stringify(row.value)).select("value").single()
    :await db.from("zahrada_site_settings").insert({key:"home_videos",value:next}).select("value").single();
  if(result.error||!result.data)throw result.error||new Error("Nastavenia sa medzitým zmenili. Obnov administráciu.");
  siteSettings.home_videos=result.data.value;homeVideos=siteSettings.home_videos.items;mediaLoaded=false;
}
function editVideoItems(items,selected,action,fields){
  const matches=items.map((v,i)=>({v,i})).filter(({v})=>selected.id?v.id===selected.id&&v.url===selected.url:v.url===selected.url);
  if(matches.length!==1)throw new Error("Video sa medzitým zmenilo. Obnov administráciu.");
  const i=matches[0].i,next=items.slice();
  if(action==="edit")next[i]={...next[i],...fields};
  else if(action==="remove")next.splice(i,1);
  else {const j=i+(action==="up"?-1:1);if(j>=0&&j<next.length)[next[i],next[j]]=[next[j],next[i]]}
  return next;
}
function renderHomeVideos(){
  const box=$("#home-videos-list");
  if(!box)return;
  for(const url of posterObjectUrls)URL.revokeObjectURL(url);
  posterObjectUrls.clear();
  if(!homeVideos.length){box.innerHTML='<div class="empty">Zatiaľ tu nie sú žiadne videá.</div>';return}
  box.innerHTML=homeVideos.map((v,i)=>`<article class="admin-home-video" data-poster-card="${i}">
    <div><label>Názov<input data-video-title value="${esc(v.title||"Video")}" maxlength="200"></label><label>Popis<textarea data-video-description rows="2">${esc(v.description||"")}</textarea></label><div class="admin-video-actions"><button type="button" class="mini-btn" data-video-edit="edit">Uložiť popis</button><button type="button" class="mini-btn" data-video-edit="up" ${i===0?"disabled":""}>↑</button><button type="button" class="mini-btn" data-video-edit="down" ${i===homeVideos.length-1?"disabled":""}>↓</button><button type="button" class="mini-btn danger-mini" data-video-edit="remove">Odstrániť z webu</button></div></div>
    <video src="${esc(safeVideoMedia(v.url))}" crossorigin="anonymous" controls playsinline preload="none" aria-label="Video na výber záberu"></video>
    <p>Prehraj video, zastav ho na obľúbenom zábere a vyber ho ako náhľad.</p>
    <div class="poster-controls">
      <button type="button" class="btn ghost" data-capture-poster>Vybrať aktuálny záber</button>
      <label class="upload-btn">Vybrať fotografiu<input type="file" data-poster-file accept="image/jpeg,image/png,image/webp"></label>
    </div>
    <div class="poster-preview"><img alt="Náhľad videa" ${safeVideoMedia(v.poster_url)?'src="'+esc(safeVideoMedia(v.poster_url))+'"':'hidden'}><span ${safeVideoMedia(v.poster_url)?'hidden':''}>Zatiaľ bez náhľadu</span></div>
    <p class="poster-status" role="status">${v.poster_url?"Uložený náhľad":"Vyber obrázok alebo záber z videa."}</p>
    <button type="button" class="btn primary" data-save-poster disabled>Uložiť náhľad</button>
  </article>`).join("");
  box.querySelectorAll("[data-poster-card]").forEach(card=>{
    const selected=homeVideos[Number(card.dataset.posterCard)],video=card.querySelector("video"),image=card.querySelector(".poster-preview img"),placeholder=card.querySelector(".poster-preview span"),status=card.querySelector(".poster-status"),save=card.querySelector("[data-save-poster]"),fileInput=card.querySelector("[data-poster-file]"),capture=card.querySelector("[data-capture-poster]");
    card.querySelectorAll("[data-video-edit]").forEach(button=>button.addEventListener("click",async()=>{
      if(app.hidden||posterBusy)return;
      const action=button.dataset.videoEdit,title=card.querySelector("[data-video-title]").value.trim(),description=card.querySelector("[data-video-description]").value.trim();
      if(action==="edit"&&!title){alert("Vyplň názov videa.");return}
      if(action==="remove"&&!confirm("Odstrániť video z titulnej stránky? Súbor zostane uložený."))return;
      posterBusy=true;button.disabled=true;
      try{await updateHomeVideos(items=>editVideoItems(items,selected,action,{title,description}));renderHomeVideos();setSave("Videá aktualizované")}
      catch(error){alert("Zmenu sa nepodarilo uložiť: "+error.message);setSave("Chyba");button.disabled=false}
      finally{posterBusy=false}
    }));
    let file=null,localUrl="";
    function preview(next){
      if(localUrl){URL.revokeObjectURL(localUrl);posterObjectUrls.delete(localUrl)}
      file=next;localUrl=URL.createObjectURL(next);posterObjectUrls.add(localUrl);
      image.src=localUrl;image.hidden=false;placeholder.hidden=true;save.disabled=false;status.textContent="Náhľad pripravený. Ulož ho, ak sa ti páči.";
    }
    image.addEventListener("error",()=>{image.hidden=true;placeholder.hidden=false;placeholder.textContent="Náhľad sa nepodarilo načítať."});
    async function prepare(action){
      fileInput.disabled=capture.disabled=save.disabled=true;
      try{preview(await action())}catch(error){status.textContent=error.message||"Náhľad sa nepodarilo vytvoriť. Skús vlastnú fotografiu."}
      finally{fileInput.disabled=capture.disabled=false;save.disabled=!file}
    }
    fileInput.addEventListener("change",()=>{const f=fileInput.files?.[0];fileInput.value="";if(f)prepare(()=>posterFromPhoto(f))});
    capture.addEventListener("click",()=>prepare(async()=>{
      if(video.readyState<2||video.seeking)throw new Error("Najskôr prehraj video a počkaj na zobrazenie záberu.");
      video.pause();
      try{return await canvasPoster(video,video.videoWidth,video.videoHeight)}
      catch{throw new Error("Záber sa nepodarilo zachytiť. Použi vlastnú fotografiu.")}
    }));
    save.addEventListener("click",async()=>{
      if(!file||posterBusy||app.hidden)return;
      posterBusy=true;save.disabled=fileInput.disabled=capture.disabled=true;status.textContent="Ukladám náhľad…";setSave("Ukladám náhľad…");
      try{
        const url=await persistVideoPoster(selected,file);
        if(localUrl){URL.revokeObjectURL(localUrl);posterObjectUrls.delete(localUrl);localUrl=""}
        image.src=url;image.hidden=false;placeholder.hidden=true;file=null;
        status.textContent="Náhľad uložený. Obnov verejnú stránku.";setSave("Náhľad uložený");
      }catch(error){status.textContent="Uloženie zlyhalo: "+(error.message||"Skús znova.");setSave("Chyba")}
      finally{posterBusy=false;fileInput.disabled=capture.disabled=false;save.disabled=!file}
    });
  });
}

function renderHomeGallery(){
  const box=$("#home-gallery-list");
  if(!box)return;
  if(!homeGallery.length){box.innerHTML='<div class="empty">Zatiaľ tu nie sú žiadne fotografie.</div>';return}
  box.innerHTML=homeGallery.map((item,i)=>`<article class="admin-gallery-card">
    <img src="${esc(item.url||"")}" alt="">
    <div class="admin-gallery-fields">
      <label>Názov<input type="text" data-gallery-title="${i}" value="${esc(item.title||"")}"></label>
      <label>Popis<textarea rows="2" data-gallery-caption="${i}">${esc(item.caption||"")}</textarea></label>
    </div>
    <div class="admin-video-actions">
      <button type="button" class="mini-btn" data-gallery-up="${i}" ${i===0?"disabled":""}>↑</button>
      <button type="button" class="mini-btn" data-gallery-down="${i}" ${i===homeGallery.length-1?"disabled":""}>↓</button>
      <button type="button" class="mini-btn danger-mini" data-gallery-remove="${i}">Odstrániť</button>
    </div>
  </article>`).join("");

  box.querySelectorAll("[data-gallery-title]").forEach(el=>el.addEventListener("input",()=>{homeGallery[Number(el.dataset.galleryTitle)].title=el.value}));
  box.querySelectorAll("[data-gallery-caption]").forEach(el=>el.addEventListener("input",()=>{homeGallery[Number(el.dataset.galleryCaption)].caption=el.value}));
  box.querySelectorAll("[data-gallery-up]").forEach(b=>b.addEventListener("click",()=>moveHomeGallery(Number(b.dataset.galleryUp),-1)));
  box.querySelectorAll("[data-gallery-down]").forEach(b=>b.addEventListener("click",()=>moveHomeGallery(Number(b.dataset.galleryDown),1)));
  box.querySelectorAll("[data-gallery-remove]").forEach(b=>b.addEventListener("click",()=>removeHomeGallery(Number(b.dataset.galleryRemove))));
}

function moveHomeGallery(index,delta){
  const next=index+delta;if(next<0||next>=homeGallery.length)return;
  [homeGallery[index],homeGallery[next]]=[homeGallery[next],homeGallery[index]];
  renderHomeGallery();
}

function removeHomeGallery(index){
  if(!confirm("Odstrániť túto fotografiu z galérie? Súbor zostane v knižnici médií."))return;
  homeGallery.splice(index,1);renderHomeGallery();
}

async function saveHomeGallery(message="Galéria uložená"){
  const value={
    title:$("#home-gallery-title").value.trim()||"Galéria nápadov",
    kicker:$("#home-gallery-kicker").value.trim(),
    text:$("#home-gallery-text").value.trim(),
    items:homeGallery
  };
  const {error}=await db.from("zahrada_site_settings").upsert([{key:"home_gallery",value}],{onConflict:"key"});
  if(error){alert("Galériu sa nepodarilo uložiť: "+error.message);setSave("Chyba");return false}
  siteSettings.home_gallery=value;setSave(message);return true;
}

$("#home-gallery-files").addEventListener("change",async(e)=>{
  const files=[...(e.target.files||[])];if(!files.length)return;
  try{
    setSave("Nahrávam fotografie…");
    for(const file of files){
      const url=await uploadMedia(file,"gallery/home");
      const base=file.name.replace(/\.[^.]+$/,"").replace(/[-_]+/g," ").trim();
      homeGallery.push({id:crypto.randomUUID(),url,title:base,caption:""});
    }
    renderHomeGallery();
    await saveHomeGallery("Fotografie pridané");
    mediaLoaded=false;
  }catch(err){alert("Fotografie sa nepodarilo nahrať: "+err.message);setSave("Chyba")}
  e.target.value="";
});
$("#home-gallery-save").addEventListener("click",()=>saveHomeGallery());

function nfmt(value){return new Intl.NumberFormat("sk-SK").format(Number(value)||0)}
function pct(value){return (Number(value)||0).toLocaleString("sk-SK",{maximumFractionDigits:1})+" %"}
function analyticsEmpty(text="Zatiaľ bez údajov."){return '<div class="empty">'+esc(text)+'</div>'}

function analyticsTable(headers,rows){
  if(!rows.length)return analyticsEmpty();
  return `<table class="analytics-table"><thead><tr>${headers.map(h=>'<th>'+esc(h)+'</th>').join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`;
}

function analyticsPostName(slug){
  return posts.find(p=>p.slug===slug)?.title||slug||"Príspevok";
}

function renderAnalytics(data){
  const s=data?.summary||{};
  const summary=[
    ["Zaznamenané načítania",s.aggregate_page_views,"Anonymné počítadlo od 2. 10. 2026; nejde o počet ľudí"],
    ["Historické zobrazenia so súhlasom",s.page_views,"Podrobný záznam z obdobia pred anonymným počítadlom"],
    ["Historickí návštevníci",s.unique_visitors,"Približný počet zariadení so súhlasom; meranie vypnuté"],
    ["Historické otvorenia príspevkov",s.article_opens,"Meranie vypnuté od 3. 10. 2026"],
    ["Historické dočítania",s.reads_100,"Meranie vypnuté od 3. 10. 2026"],
    ["Historické prehratia videí",s.video_plays,"Meranie vypnuté od 3. 10. 2026"],
    ["Historické dopozerania",s.video_completes,"Meranie vypnuté od 3. 10. 2026"],
    ["Historické otvorenia fotiek",s.photo_opens,"Meranie vypnuté od 3. 10. 2026"],
    ["Historické inštalácie appky",s.app_installs,"Meranie vypnuté od 3. 10. 2026"]
  ];
  $("#analytics-summary").innerHTML=summary.map(([label,value,note])=>`<article class="analytics-stat"><span>${esc(label)}</span><strong>${value==null?"—":nfmt(value)}</strong><small>${esc(note)}</small></article>`).join("");
  $("#analytics-status").textContent=data.aggregate_error
    ? "Aktuálne počítadlo sa nepodarilo načítať. Chýbajúce údaje nie sú nula. Skús Obnoviť."
    : "Počítame načítania stránok, nie unikátnych ľudí. Opakované otvorenia sa počítajú znova. Dnešok ešte nie je ukončený. Podrobné meranie bolo vypnuté 3. 10. 2026.";

  const daily=Array.isArray(data?.daily)?data.daily:[];
  if(!daily.length){
    $("#analytics-chart").innerHTML=analyticsEmpty(data.aggregate_error?"Načítanie denného počítadla zlyhalo.":"Zatiaľ bez zaznamenaných načítaní.");
  }else{
    const max=Math.max(1,...daily.map(x=>Number(x.page_views)||0));
    $("#analytics-chart").innerHTML=`<div class="analytics-bars">${daily.map(x=>{
      const h=Number(x.page_views)>0?Math.max(1,Math.round(Number(x.page_views)/max*100)):0;
      const date=new Date(String(x.day)+"T12:00:00");
      const label=new Intl.DateTimeFormat("sk-SK",{day:"2-digit",month:"2-digit"}).format(date);
      const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Bratislava',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
      const partial=String(x.day)===today;
      return `<div class="analytics-day" title="${esc(label)} · ${nfmt(x.page_views)} zaznamenaných načítaní${partial?' · neukončený deň':''}">
        <div class="analytics-bar-value">${nfmt(x.page_views)}</div>
        <div class="analytics-bar-track"><i style="height:${h}%"></i></div>
        <small>${esc(label)}${partial?' *':''}</small>
      </div>`;
    }).join("")}</div>`;
  }

  const ins=data?.installs||{};
  $("#analytics-installs").innerHTML=`
    <div class="funnel-step"><span>Zobrazená ponuka</span><strong>${nfmt(ins.offers)}</strong></div>
    <div class="funnel-arrow">↓ <small>${pct(ins.click_rate)} kliklo</small></div>
    <div class="funnel-step"><span>Klik na inštaláciu</span><strong>${nfmt(ins.clicks)}</strong></div>
    <div class="funnel-arrow">↓ <small>${pct(ins.install_rate)} potvrdené</small></div>
    <div class="funnel-step is-final"><span>Nainštalovaná appka</span><strong>${nfmt(ins.installs)}</strong></div>`;

  const pages=Array.isArray(data?.pages)?data.pages:[];
  $("#analytics-pages").innerHTML=analyticsTable(
    ["Stránka","Zobrazenia","Návštevníci"],
    pages.map(x=>`<tr><td><code>${esc(x.path)}</code></td><td>${nfmt(x.views)}</td><td>${nfmt(x.visitors)}</td></tr>`)
  );

  const articles=Array.isArray(data?.articles)?data.articles:[];
  $("#analytics-articles").innerHTML=analyticsTable(
    ["Príspevok","Otvorenia","25 %","50 %","75 %","100 %","30 s+","Dočítanie"],
    articles.map(x=>`<tr>
      <td><strong>${esc(analyticsPostName(x.slug))}</strong><small class="analytics-sub">${esc(x.slug||"")}</small></td>
      <td>${nfmt(x.opens)}</td><td>${nfmt(x.read25)}</td><td>${nfmt(x.read50)}</td><td>${nfmt(x.read75)}</td>
      <td>${nfmt(x.read100)}</td><td>${nfmt(x.engaged30)}</td><td><strong>${pct(x.completion_rate)}</strong></td>
    </tr>`)
  );

  const videos=Array.isArray(data?.videos)?data.videos:[];
  $("#analytics-videos").innerHTML=analyticsTable(
    ["Video","Prehratia","25 %","50 %","75 %","Dokončené","Dopozeranie"],
    videos.map(x=>`<tr><td><strong>${esc(x.label)}</strong></td><td>${nfmt(x.plays)}</td><td>${nfmt(x.watched25)}</td><td>${nfmt(x.watched50)}</td><td>${nfmt(x.watched75)}</td><td>${nfmt(x.completes)}</td><td><strong>${pct(x.completion_rate)}</strong></td></tr>`)
  );

  const photos=Array.isArray(data?.photos)?data.photos:[];
  $("#analytics-photos").innerHTML=analyticsTable(
    ["Fotografia","Otvorenia"],
    photos.map(x=>`<tr><td><strong>${esc(x.label)}</strong></td><td>${nfmt(x.opens)}</td></tr>`)
  );
}

function startAnalyticsRefreshPolling(){
  stopAnalyticsRefreshPolling();
  analyticsRefreshTimer=window.setInterval(()=>{
    analyticsLoaded=false;
    loadAnalytics();
  },60000);
}
function stopAnalyticsRefreshPolling(){
  if(analyticsRefreshTimer){clearInterval(analyticsRefreshTimer);analyticsRefreshTimer=null}
}

async function loadAnalytics(){
  if(loadAnalytics.loading)return;
  loadAnalytics.loading=true;
  const days=Number($("#analytics-days")?.value||30);
  try{
  setSave("Načítavam štatistiky…");
  $("#analytics-chart").innerHTML=analyticsEmpty("Načítavam…");
  const [{data,error},{data:aggregateData,error:aggregateError}]=await Promise.all([
    db.rpc("zahrada_analytics",{p_days:days}),
    db.rpc("zahrada_pageview_summary",{p_days:days})
  ]);
  if(error){
    console.error(error);
    setSave("Chyba štatistík");
    $("#analytics-summary").innerHTML=analyticsEmpty("Štatistiky sa nepodarilo načítať.");
    $("#analytics-chart").innerHTML=analyticsEmpty("Načítanie zlyhalo. Skús Obnoviť.");
    $("#analytics-status").textContent="Štatistiky sú nedostupné; nejde o nulovú návštevnosť.";
    return;
  }
  const analytics=typeof data==="string"?JSON.parse(data):data;
  analytics.aggregate_error=Boolean(aggregateError);
  analytics.summary={...(analytics.summary||{}),aggregate_page_views:null};
  analytics.daily=[];
  if(!aggregateError){
    const aggregate=typeof aggregateData==="string"?JSON.parse(aggregateData):aggregateData;
    analytics.summary.aggregate_page_views=Number(aggregate?.page_views)||0;
    // The two counters overlap during the transition. Never add them together.
    // Aggregate counting did not exist before this date; older days are unknown.
    analytics.daily=(Array.isArray(aggregate?.daily)?aggregate.daily:[])
      .filter(row=>String(row.day)>='2026-10-02')
      .sort((a,b)=>String(a.day).localeCompare(String(b.day)));
  }
  renderAnalytics(analytics);
  analyticsLoaded=true;
  setSave(aggregateError?"Aktuálne počítadlo je nedostupné":"Štatistiky načítané");
  }catch(error){
    console.error(error);
    setSave("Chyba štatistík");
    $("#analytics-summary").innerHTML=analyticsEmpty("Štatistiky sa nepodarilo načítať.");
    $("#analytics-chart").innerHTML=analyticsEmpty("Načítanie zlyhalo. Skús Obnoviť.");
    $("#analytics-status").textContent="Štatistiky sú nedostupné; nejde o nulovú návštevnosť.";
  }finally{
    loadAnalytics.loading=false;
    const selectedDays=Number($("#analytics-days")?.value||30);
    if(selectedDays!==days)loadAnalytics();
  }
}
$("#analytics-days").addEventListener("change",()=>{analyticsLoaded=false;loadAnalytics()});
$("#analytics-refresh").addEventListener("click",()=>{analyticsLoaded=false;loadAnalytics()});

async function loadComments(){
  const box=$("#comments-admin-list");
  if(box)box.innerHTML='<div class="empty">Načítavam komentáre…</div>';
  setSave("Načítavam komentáre…");
  const [commentsRes,contactsRes]=await Promise.all([
    db.from("zahrada_comments").select("*").order("created_at",{ascending:false}).limit(500),
    db.from("zahrada_comment_contacts").select("comment_id,email")
  ]);
  if(commentsRes.error){
    console.error(commentsRes.error);
    if(box)box.innerHTML='<div class="empty">Komentáre sa nepodarilo načítať.</div>';
    setSave("Chyba komentárov");
    return;
  }
  comments=commentsRes.data||[];
  commentContacts=Object.fromEntries((contactsRes.data||[]).map(x=>[x.comment_id,x.email]));
  commentsLoaded=true;
  renderComments();
  setSave("Komentáre načítané");
}

function renderComments(){
  const box=$("#comments-admin-list");
  if(!box)return;
  const q=($("#comments-search")?.value||"").trim().toLowerCase();
  const type=$("#comments-type")?.value||"";
  const roots=comments.filter(x=>!x.parent_id&&!x.is_admin);

  $("#comments-stat-all").textContent=String(roots.length);
  $("#comments-stat-posts").textContent=String(roots.filter(x=>x.target_type==="post").length);
  $("#comments-stat-photos").textContent=String(roots.filter(x=>x.target_type==="photo").length);

  const filtered=roots.filter(item=>{
    if(type&&item.target_type!==type)return false;
    if(!q)return true;
    return [item.author_name,item.body,item.target_label,item.page_path,commentContacts[item.id]].some(v=>String(v||"").toLowerCase().includes(q));
  });

  if(!filtered.length){
    box.innerHTML='<div class="empty">Žiadne komentáre pre tento filter.</div>';
    return;
  }

  box.innerHTML=filtered.map(item=>{
    const replies=comments.filter(x=>x.parent_id===item.id&&x.is_admin);
    const email=commentContacts[item.id]||"";
    return `<article class="admin-comment-card" data-comment-id="${esc(item.id)}">
      <div class="admin-comment-top">
        <div>
          <span class="badge ${item.target_type==="photo"?"draft":"published"}">${item.target_type==="photo"?"Fotografia":"Článok / projekt"}</span>
          <strong>${esc(item.target_label||item.target_id||"Komentár")}</strong>
        </div>
        <time>${esc(formatDate(item.created_at))}</time>
      </div>
      <p class="admin-comment-body">${esc(item.body)}</p>
      <div class="admin-comment-author">
        <span>Od: <strong>${esc(item.author_name||"Návštevník")}</strong></span>
        ${email?`<a href="mailto:${esc(email)}">${esc(email)}</a>`:'<small>E-mail nezadaný</small>'}
      </div>
      ${replies.length?`<div class="admin-comment-replies">${replies.map(reply=>`
        <div class="admin-comment-reply">
          <div><strong>Tvoja odpoveď</strong><time>${esc(formatDate(reply.created_at))}</time></div>
          <p>${esc(reply.body)}</p>
          <button class="mini-btn danger-mini" type="button" data-delete-comment="${esc(reply.id)}">Vymazať odpoveď</button>
        </div>`).join("")}</div>`:""}
      <div class="admin-comment-reply-box" hidden>
        <textarea rows="3" maxlength="1200" placeholder="Napíš odpoveď návštevníkovi…"></textarea>
        <div><button class="mini-btn" type="button" data-cancel-reply>Zrušiť</button><button class="btn primary" type="button" data-send-reply>Odoslať odpoveď</button></div>
      </div>
      <div class="admin-comment-foot">
        <span>${item.page_path?esc(item.page_path):""}</span>
        <div>
          <button class="mini-btn" type="button" data-reply-comment>Odpovedať</button>
          ${item.page_path?`<a class="mini-btn" href="${esc(item.page_path)}" target="_blank" rel="noopener">Otvoriť ↗</a>`:""}
          <button class="mini-btn danger-mini" type="button" data-delete-comment="${esc(item.id)}">Vymazať</button>
        </div>
      </div>
    </article>`;
  }).join("");

  box.querySelectorAll("[data-delete-comment]").forEach(btn=>btn.addEventListener("click",()=>deleteComment(btn.dataset.deleteComment)));
  box.querySelectorAll("[data-reply-comment]").forEach(btn=>btn.addEventListener("click",()=>{
    const card=btn.closest(".admin-comment-card");
    const replyBox=card?.querySelector(".admin-comment-reply-box");
    if(replyBox){replyBox.hidden=false;replyBox.querySelector("textarea")?.focus()}
  }));
  box.querySelectorAll("[data-cancel-reply]").forEach(btn=>btn.addEventListener("click",()=>{
    const replyBox=btn.closest(".admin-comment-reply-box");
    if(replyBox){replyBox.hidden=true;replyBox.querySelector("textarea").value=""}
  }));
  box.querySelectorAll("[data-send-reply]").forEach(btn=>btn.addEventListener("click",async()=>{
    const card=btn.closest(".admin-comment-card");
    const id=card?.dataset.commentId;
    const textarea=card?.querySelector(".admin-comment-reply-box textarea");
    const body=textarea?.value.trim()||"";
    if(!id||body.length<2)return;
    await sendCommentReply(id,body);
  }));
}

async function sendCommentReply(parentId,body){
  const parent=comments.find(x=>x.id===parentId);
  if(!parent)return;
  setSave("Odosielam odpoveď…");
  const row={
    target_type:parent.target_type,
    target_id:parent.target_id,
    target_label:parent.target_label||"",
    page_path:parent.page_path||"",
    author_name:"Záhrada s nápadom",
    body:body.slice(0,1200),
    status:"published",
    parent_id:parent.id,
    is_admin:true
  };
  const {data,error}=await db.from("zahrada_comments").insert(row).select("*").single();
  if(error){
    alert("Odpoveď sa nepodarilo odoslať: "+error.message);
    setSave("Chyba");
    return;
  }
  comments.unshift(data);
  renderComments();
  setSave("Odpoveď zverejnená");
}

async function deleteComment(id){
  const item=comments.find(x=>x.id===id);
  if(!item)return;
  if(!confirm("Naozaj chceš tento komentár vymazať?"))return;
  setSave("Vymazávam komentár…");
  const {error}=await db.from("zahrada_comments").delete().eq("id",id);
  if(error){
    alert("Komentár sa nepodarilo vymazať: "+error.message);
    setSave("Chyba");
    return;
  }
  comments=comments.filter(x=>x.id!==id);
  renderComments();
  setSave("Komentár vymazaný");
}

$("#comments-search")?.addEventListener("input",renderComments);
$("#comments-type")?.addEventListener("change",renderComments);
$("#comments-refresh")?.addEventListener("click",()=>{commentsLoaded=false;loadComments()});

async function loadContestAdmin(){
  const box=$("#contest-admin-entries");
  if(box)box.innerHTML='<div class="empty">Načítavam účastníkov…</div>';
  setSave("Načítavam súťaž…");
  const [contestRes,entriesRes]=await Promise.all([
    db.from("zahrada_contests").select("*").eq("contest_key","opory-2026").single(),
    db.from("zahrada_contest_entries").select("*").eq("contest_key","opory-2026").order("created_at",{ascending:false})
  ]);
  if(contestRes.error||entriesRes.error){
    console.error(contestRes.error||entriesRes.error);
    if(box)box.innerHTML='<div class="empty">Súťaž sa nepodarilo načítať.</div>';
    setSave("Chyba súťaže");
    return;
  }
  contestRecord=contestRes.data;
  contestEntries=entriesRes.data||[];
  contestLoaded=true;
  renderContestAdmin();
  setSave("Súťaž načítaná");
}

function renderContestAdmin(){
  if(!contestRecord)return;
  const winners=contestEntries.filter(x=>x.winner_rank).sort((a,b)=>a.winner_rank-b.winner_rank);
  $("#contest-admin-count").textContent=String(contestEntries.length);
  $("#contest-admin-winner-count").textContent=winners.length+" / "+String(contestRecord.winner_count||3);
  const end=new Date(contestRecord.end_at);
  $("#contest-admin-end").textContent=new Intl.DateTimeFormat("sk-SK",{day:"numeric",month:"numeric"}).format(end);

  const photo=$("#contest-admin-photo");
  if(photo){
    photo.innerHTML=contestRecord.image_url
      ? `<img src="${esc(contestRecord.image_url)}" alt="Fotografia súťažnej opory">`
      : '<span>Zatiaľ bez fotografie</span>';
  }

  const ended=Date.now()>=end.getTime();
  const status=$("#contest-admin-status");
  const draw=$("#contest-draw-btn");
  const redraw=$("#contest-redraw-btn");
  if(contestRecord.drawn_at){
    status.textContent="Výhercovia sú zverejnení.";
    draw.hidden=true;
    redraw.hidden=false;
  }else if(ended){
    status.textContent="Súťaž skončila – pripravené na žrebovanie.";
    draw.hidden=false;
    draw.disabled=false;
    redraw.hidden=true;
  }else{
    const left=Math.max(1,Math.ceil((end.getTime()-Date.now())/86400000));
    status.textContent="Súťaž prebieha · zostáva približne "+left+" dní.";
    draw.hidden=false;
    draw.disabled=true;
    redraw.hidden=true;
  }

  const winBox=$("#contest-admin-winners");
  winBox.innerHTML=winners.length
    ? winners.map(w=>`<article><span>#${w.winner_rank}</span><div><strong>${esc(w.display_name)}</strong><a href="mailto:${esc(w.email)}">${esc(w.email)}</a><p>${esc(w.answer)}</p></div></article>`).join("")
    : '<div class="empty compact">Výhercovia ešte neboli vyžrebovaní.</div>';

  renderContestEntries();
}

function renderContestEntries(){
  const box=$("#contest-admin-entries");
  if(!box)return;
  const q=($("#contest-admin-search")?.value||"").trim().toLowerCase();
  const list=contestEntries.filter(e=>!q||[e.display_name,e.email,e.answer].some(v=>String(v||"").toLowerCase().includes(q)));
  if(!list.length){box.innerHTML='<div class="empty">Žiadni účastníci pre tento filter.</div>';return}
  box.innerHTML=list.map(e=>`<article class="contest-admin-entry">
    <div class="contest-admin-entry-main">
      <div><strong>${esc(e.display_name)}</strong>${e.winner_rank?`<span class="badge published">Výherca #${e.winner_rank}</span>`:""}</div>
      <a href="mailto:${esc(e.email)}">${esc(e.email)}</a>
      <p>${esc(e.answer)}</p>
      <small>${esc(new Intl.DateTimeFormat("sk-SK",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}).format(new Date(e.created_at)))}</small>
    </div>
    <button class="mini-btn danger-mini" type="button" data-contest-delete="${esc(e.id)}">Vymazať</button>
  </article>`).join("");
  box.querySelectorAll("[data-contest-delete]").forEach(btn=>btn.addEventListener("click",()=>deleteContestEntry(btn.dataset.contestDelete)));
}

async function deleteContestEntry(id){
  const item=contestEntries.find(x=>x.id===id);
  if(!item||!confirm("Naozaj chceš odstrániť túto účasť zo súťaže?"))return;
  const {error}=await db.from("zahrada_contest_entries").delete().eq("id",id);
  if(error){alert("Účasť sa nepodarilo vymazať: "+error.message);return}
  contestEntries=contestEntries.filter(x=>x.id!==id);
  renderContestAdmin();
}

async function drawContestWinners(redraw=false){
  if(redraw&&!confirm("Naozaj chceš zrušiť aktuálnych výhercov a vyžrebovať nových?"))return;
  if(!redraw&&!confirm("Vyžrebovať náhodne troch výhercov a ihneď ich zverejniť na stránke?"))return;
  setSave("Žrebujem výhercov…");
  const {data,error}=await db.rpc("zahrada_draw_contest_winners",{p_contest_key:"opory-2026",p_redraw:redraw});
  if(error){alert("Žrebovanie sa nepodarilo: "+error.message);setSave("Chyba žrebovania");return}
  contestLoaded=false;
  await loadContestAdmin();
  setSave("Výhercovia zverejnení");
}

$("#contest-draw-btn")?.addEventListener("click",()=>drawContestWinners(false));
$("#contest-redraw-btn")?.addEventListener("click",()=>drawContestWinners(true));
$("#contest-refresh")?.addEventListener("click",()=>{contestLoaded=false;loadContestAdmin()});
$("#contest-admin-search")?.addEventListener("input",renderContestEntries);
$("#contest-admin-photo-file")?.addEventListener("change",async event=>{
  const file=event.target.files?.[0];if(!file)return;
  const message=$("#contest-admin-photo-message");
  message.textContent="Nahrávam fotografiu…";
  try{
    const url=await uploadMedia(file,"contest");
    const {error}=await db.from("zahrada_contests").update({image_url:url}).eq("contest_key","opory-2026");
    if(error)throw error;
    contestRecord.image_url=url;
    renderContestAdmin();
    message.textContent="Fotografia bola uložená.";
    message.className="message ok";
  }catch(error){
    console.error(error);
    message.textContent="Fotografiu sa nepodarilo nahrať.";
    message.className="message error";
  }finally{
    event.target.value="";
  }
});

async function listMediaFolder(prefix,depth=0){
  const {data,error}=await db.storage.from("zahrada-media").list(prefix,{limit:100,sortBy:{column:"created_at",order:"desc"}});
  if(error)throw error;
  let out=[];
  for(const item of data||[]){
    const path=prefix?prefix+"/"+item.name:item.name;
    if(item.metadata||item.id){
      out.push({path,name:item.name,metadata:item.metadata||{},created_at:item.created_at||item.updated_at||""});
    }else if(depth<2){
      out=out.concat(await listMediaFolder(path,depth+1));
    }
  }
  return out;
}

async function loadMediaLibrary(){
  const box=$("#media-library");if(!box)return;
  box.innerHTML='<div class="empty">Načítavam médiá…</div>';
  try{
    const [postsMedia,videosMedia,galleryMedia]=await Promise.all([listMediaFolder("posts"),listMediaFolder("videos"),listMediaFolder("gallery")]);
    const files=[...postsMedia,...videosMedia,...galleryMedia].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
    if(!files.length){box.innerHTML='<div class="empty">Zatiaľ tu nie sú žiadne médiá.</div>';mediaLoaded=true;return}
    box.innerHTML=files.map(file=>{
      const url=db.storage.from("zahrada-media").getPublicUrl(file.path).data.publicUrl;
      const type=String(file.metadata?.mimetype||"");
      const isVideo=type.startsWith("video/")||/\.(mp4|webm|mov)$/i.test(file.name);
      return `<article class="media-card">
        <div class="media-preview">${isVideo?`<video src="${esc(url)}" muted controls preload="metadata"></video>`:`<img src="${esc(url)}" alt="">`}</div>
        <strong>${esc(file.name)}</strong>
        <small>${esc(file.path)}</small>
        <button class="mini-btn" type="button" data-copy-media="${esc(url)}">Kopírovať odkaz</button>
      </article>`;
    }).join("");
    box.querySelectorAll("[data-copy-media]").forEach(btn=>btn.addEventListener("click",async()=>{
      try{await navigator.clipboard.writeText(btn.dataset.copyMedia);btn.textContent="Skopírované"}catch(e){prompt("Skopíruj odkaz:",btn.dataset.copyMedia)}
    }));
    mediaLoaded=true;
  }catch(err){box.innerHTML='<div class="empty">Médiá sa nepodarilo načítať.</div>';setSave("Chyba médií")}
}
$("#media-refresh").addEventListener("click",()=>{mediaLoaded=false;loadMediaLibrary()});

let radarRows=[];
async function loadRadarAdmin(){
  const box=$("#radar-admin-list");
  box.innerHTML='<div class="empty">Načítavam pozorovania…</div>';
  const {data,error}=await db.from("zahrada_radar_observations").select("id,district,topic,title,details,image_url,status,observed_at,created_at").order("created_at",{ascending:false}).limit(500);
  if(error){console.error(error);box.innerHTML='<div class="empty">Pozorovania sa nepodarilo načítať.</div>';return}
  radarRows=data||[];radarLoaded=true;renderRadarAdmin();
}
function renderRadarAdmin(){
  const status=$("#radar-admin-status").value;
  for(const name of ["pending","approved","archived"])$("#radar-stat-"+name).textContent=String(radarRows.filter(x=>x.status===name).length);
  const rows=radarRows.filter(x=>x.status===status);
  $("#radar-admin-list").innerHTML=rows.length?rows.map(item=>`<article class="radar-admin-card" data-radar-id="${esc(item.id)}">
    <img src="${esc(item.image_url||"")}" alt="${esc(item.title)}" loading="lazy">
    <div><small>${esc(item.district)} · ${esc(item.topic)} · ${esc(formatDate(item.created_at))}</small><h4>${esc(item.title)}</h4><p>${esc(item.details)}</p><div class="radar-admin-actions">
      ${status!=="approved"?`<button type="button" data-radar-action="approved">Schváliť</button>`:""}
      ${status!=="archived"?`<button type="button" data-radar-action="archived">Archivovať</button>`:""}
      ${status!=="rejected"?`<button type="button" data-radar-action="rejected">Zamietnuť</button>`:""}
    </div></div></article>`).join(""):'<div class="empty">V tomto stave nie sú žiadne pozorovania.</div>';
}
$("#radar-admin-status").addEventListener("change",renderRadarAdmin);
$("#radar-admin-refresh").addEventListener("click",()=>{radarLoaded=false;loadRadarAdmin()});
$("#radar-admin-list").addEventListener("click",async event=>{
  const button=event.target.closest("[data-radar-action]");
  if(!button)return;
  const id=button.closest("[data-radar-id]")?.dataset.radarId;
  const item=radarRows.find(x=>x.id===id);
  if(!item)return;
  const status=button.dataset.radarAction;
  button.disabled=true;setSave("Ukladám radar…");
  const {error}=await db.from("zahrada_radar_observations").update({status,reviewed_at:new Date().toISOString()}).eq("id",id);
  if(error){console.error(error);setSave("Uloženie zlyhalo");button.disabled=false;return}
  item.status=status;
  if(status==="rejected"&&item.image_url){
    const marker="/storage/v1/object/public/zahrada-radar/";
    const path=item.image_url.split(marker)[1];
    if(path)await db.storage.from("zahrada-radar").remove([decodeURIComponent(path)]);
  }
  renderRadarAdmin();setSave("Pozorovanie upravené");
});

async function loadOporyCount(){
  const {count,error}=await db.from("zahrada_opory_interest").select("id",{count:"exact",head:true}).eq("status","new");
  const badge=$("#opory-nav-count");
  if(error||!badge)return;
  badge.hidden=!count;badge.textContent=String(count||0);
}
let oporyRows=[];
async function loadOporyAdmin(){
  const box=$("#opory-admin-list");
  box.innerHTML='<div class="empty">Načítavam záujemcov…</div>';
  const {data,error}=await db.from("zahrada_opory_interest").select("id,created_at,name,email,size,plant,note,status").order("created_at",{ascending:false}).limit(500);
  if(error){console.error(error);box.innerHTML='<div class="empty">Záujemcov sa nepodarilo načítať.</div>';return}
  oporyRows=data||[];oporyLoaded=true;renderOporyAdmin();loadOporyCount();
}
function renderOporyAdmin(){
  const status=$("#opory-admin-status").value;
  for(const state of ["new","contacted","closed"])$("#opory-stat-"+state).textContent=String(oporyRows.filter(x=>x.status===state).length);
  const rows=oporyRows.filter(x=>x.status===status);
  $("#opory-admin-list").innerHTML=rows.length?rows.map(item=>`<article class="opory-admin-card" data-opory-id="${esc(item.id)}">
    <small>${esc(formatDate(item.created_at))} · ${esc(item.plant)} · ${esc(item.size)}</small>
    <h4>${esc(item.name)}</h4><p>${esc(item.note||"Bez poznámky")}</p>
    <a href="mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent("Opora pre rastliny – odpoveď na nezáväzný záujem")}">${esc(item.email)} ↗</a>
    <div class="opory-admin-actions">
      ${status!=="contacted"?'<button type="button" data-opory-status="contacted">Označiť ako kontaktovaný</button>':""}
      ${status!=="closed"?'<button type="button" data-opory-status="closed">Uzavrieť</button>':""}
      ${status!=="new"?'<button type="button" data-opory-status="new">Vrátiť medzi nové</button>':""}
      <button type="button" data-opory-delete>Vymazať kontakt</button>
    </div></article>`).join(""):'<div class="empty">V tomto stave zatiaľ nie sú žiadni záujemcovia.</div>';
}
$("#opory-admin-status").addEventListener("change",renderOporyAdmin);
$("#opory-admin-refresh").addEventListener("click",()=>{oporyLoaded=false;loadOporyAdmin()});
$("#opory-admin-list").addEventListener("click",async event=>{
  const button=event.target.closest("[data-opory-status],[data-opory-delete]");
  if(!button)return;
  const id=button.closest("[data-opory-id]")?.dataset.oporyId;
  const item=oporyRows.find(row=>row.id===id);
  if(!item)return;
  if(button.hasAttribute("data-opory-delete")&&!confirm("Natrvalo vymazať tento kontakt?"))return;
  button.disabled=true;setSave("Ukladám záujem…");
  const next=button.dataset.oporyStatus;
  const {error}=next?await db.from("zahrada_opory_interest").update({status:next}).eq("id",id):await db.from("zahrada_opory_interest").delete().eq("id",id);
  if(error){console.error(error);button.disabled=false;setSave("Uloženie zlyhalo");return}
  if(next)item.status=next;
  else oporyRows=oporyRows.filter(row=>row.id!==id);
  renderOporyAdmin();loadOporyCount();setSave("Záujem upravený");
});


async function loadCommunitySubmissionCount(){
  const badge=$("#community-submissions-nav-count");
  const {count,error}=await db.from("zahrada_community_submissions").select("id",{count:"exact",head:true}).eq("status","pending");
  if(error){console.error(error);return}if(badge){badge.textContent=String(count||0);badge.hidden=!(count||0)}
}
async function loadCommunitySubmissions(){
  const box=$("#community-submissions-admin-list");if(box)box.innerHTML='<div class="empty">Načítavam návrhy…</div>';
  const {data,error}=await db.from("zahrada_community_submissions").select("id,display_name,title,body,media_urls,status,created_at,moderated_at").order("created_at",{ascending:false}).limit(300);
  if(error){console.error(error);if(box)box.innerHTML='<div class="empty">Návrhy sa nepodarilo načítať.</div>';setSave("Chyba návrhov");return}
  communitySubmissions=data||[];communitySubmissionsLoaded=true;renderCommunitySubmissions();loadCommunitySubmissionCount();
}
function renderCommunitySubmissions(){
  const box=$("#community-submissions-admin-list");if(!box)return;
  ["pending","approved","rejected"].forEach(s=>$("#community-stat-"+s).textContent=String(communitySubmissions.filter(x=>x.status===s).length));
  const state=$("#community-submissions-status").value,rows=communitySubmissions.filter(x=>x.status===state);
  if(!rows.length){box.innerHTML='<div class="empty">V tomto stave zatiaľ nie sú žiadne návrhy.</div>';return}
  const prefix="https://bkyappgttwjxakkwycub.supabase.co/storage/v1/object/public/zahrada-media/community-submissions/";
  box.innerHTML=rows.map(item=>{
    const media=(Array.isArray(item.media_urls)?item.media_urls:[]).slice(0,3).map(file=>{
      const url=String(file.url||"");if(!url.startsWith(prefix))return "";
      const video=String(file.type||"").startsWith("video/");
      return '<a class="community-admin-media" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+(video?'<video src="'+esc(url)+'" controls preload="metadata"></video>':'<img src="'+esc(url)+'" alt="Priložená fotografia" loading="lazy">')+'<span>Otvoriť súbor ↗</span></a>';
    }).join("");
    let actions="";if(state!=="approved")actions+='<button type="button" class="btn primary" data-community-status="approved">Schváliť a zverejniť</button>';
    if(state!=="rejected")actions+='<button type="button" class="mini-btn danger-mini" data-community-status="rejected">Zamietnuť</button>';
    if(state!=="pending")actions+='<button type="button" class="mini-btn" data-community-status="pending">Vrátiť medzi čakajúce</button>';
    const label=state==="pending"?"Čaká na kontrolu":state==="approved"?"Schválené":"Zamietnuté",badge=state==="approved"?"published":state==="rejected"?"draft":"pending";
    return '<article class="community-admin-card" data-community-id="'+esc(item.id)+'"><div class="community-admin-card-head"><div><span class="badge '+badge+'">'+label+'</span><h3>'+esc(item.title)+'</h3></div><time>'+esc(formatDate(item.created_at))+'</time></div><p class="community-admin-body">'+esc(item.body)+'</p><p class="community-admin-author">Od: <strong>'+esc(item.display_name)+'</strong></p>'+(media?'<div class="community-admin-media-grid">'+media+'</div>':"")+'<div class="community-admin-actions">'+actions+'</div></article>';
  }).join("");
}
$("#community-submissions-status").addEventListener("change",renderCommunitySubmissions);
$("#community-submissions-refresh").addEventListener("click",()=>{communitySubmissionsLoaded=false;loadCommunitySubmissions()});
$("#community-submissions-admin-list").addEventListener("click",async event=>{
  const button=event.target.closest("[data-community-status]");if(!button)return;
  const id=button.closest("[data-community-id]")?.dataset.communityId,item=communitySubmissions.find(row=>row.id===id);if(!item)return;
  button.disabled=true;setSave("Ukladám zmenu…");
  const next=button.dataset.communityStatus,{error}=await db.from("zahrada_community_submissions").update({status:next,moderated_at:next==="pending"?null:new Date().toISOString()}).eq("id",id);
  if(error){console.error(error);button.disabled=false;setSave("Zmenu sa nepodarilo uložiť");return}
  item.status=next;item.moderated_at=next==="pending"?null:new Date().toISOString();renderCommunitySubmissions();loadCommunitySubmissionCount();setSave(next==="approved"?"Nápad zverejnený":next==="rejected"?"Nápad zamietnutý":"Nápad vrátený medzi čakajúce");
});

checkAdmin();

$("#home-video-add").addEventListener("submit",async event=>{
  event.preventDefault();
  if(app.hidden||posterBusy)return;
  const form=event.currentTarget,title=form.elements.title.value.trim(),description=form.elements.description.value.trim(),file=form.elements.file.files?.[0],status=$("#home-video-add-status"),button=form.querySelector("button");
  if(!title||!file||!["video/mp4","video/webm"].includes(file.type)||file.size>100*1024*1024){status.textContent="Vyber MP4 alebo WebM do 100 MB a vyplň názov.";return}
  if(!confirm("Nahrať a zverejniť toto video na titulnej stránke?"))return;
  posterBusy=true;button.disabled=true;status.textContent="Nahrávam video…";
  try{
    const url=await uploadMedia(file,"videos/home");
    await updateHomeVideos(items=>[...items,{id:crypto.randomUUID(),url,title,description}]);
    form.reset();renderHomeVideos();status.textContent="Video je zverejnené.";setSave("Video zverejnené");
  }catch(error){status.textContent="Video sa nepodarilo zverejniť: "+error.message;setSave("Chyba")}
  finally{posterBusy=false;button.disabled=false}
});

