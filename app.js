'use strict';
const SB_URL='https://hcxgznflhxjjrasdpkbq.supabase.co';
const SB_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhjeGd6bmZsaHhqanJhc2Rwa2JxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0MDgzMzMsImV4cCI6MjExMDk4NDMzM30.4VD48Qyc55RVJIbqTTjAfaes0UtWFGVjZx6EhF430wo';
const sb=supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=(p,f)=>`<svg viewBox="0 0 24 24" ${f?'fill="currentColor"':'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}>${p}</svg>`;
const I={
 home:svg('<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>'),
 search:svg('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
 lib:svg('<path d="M4 4v16M9 4v16M14 6l5 14"/>'),
 star:svg('<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.2 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>'),
 user:svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),
 play:svg('<path d="M7 4.5v15l13-7.5z"/>',1),
 pause:svg('<rect x="6" y="4" width="4.5" height="16" rx="1"/><rect x="13.5" y="4" width="4.5" height="16" rx="1"/>',1),
 next:svg('<path d="M6 5l10 7-10 7zM18 5h2v14h-2z"/>',1),
 prev:svg('<path d="M18 5L8 12l10 7zM4 5h2v14H4z"/>',1),
 shuf:svg('<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'),
 rep:svg('<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>'),
 heart:svg('<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/>'),
 heartf:svg('<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/>',1),
 add:svg('<path d="M12 5v14M5 12h14"/>'),
 down:svg('<path d="M12 3v13M6 11l6 6 6-6M4 21h16"/>'),
 chev:svg('<path d="M6 9l6 6 6-6"/>'),
 up:svg('<path d="M12 16V4M6 9l6-6 6 6M4 21h16"/>'),
 shield:svg('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>')
};
const S={user:null,profile:null,premium:false,sub:[],tracks:[],artists:[],likes:new Set(),playlists:[],settings:{},
 queue:[],idx:-1,shuffle:false,repeat:0,offline:new Set(),counted:null};
const audio=new Audio(); audio.preload='metadata';
const FREE_PLAYLISTS=3;
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2600)}
const fmt=s=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const imgOr=(u)=>u?`style="background-image:url('${esc(u)}')"`:`style="background-image:linear-gradient(135deg,#4b2fd0,#19d3c5)"`;
const ugly=e=>{const m=e?.message||String(e);if(/Invalid login/i.test(m))return'الإيميل أو كلمة السر غلط';if(/already registered/i.test(m))return'الإيميل ده مسجل قبل كده';if(/at least 6/i.test(m))return'كلمة السر لازم 6 حروف على الأقل';if(/email/i.test(m)&&/invalid|valid/i.test(m))return'اكتب إيميل صحيح';if(/rate limit/i.test(m))return'محاولات كتير، جرب بعد شوية';return'حصلت مشكلة: '+m};

/* ---------- data ---------- */
async function loadCatalog(){
  const [t,a,s]=await Promise.all([
    sb.from('mx_tracks').select('*,artist:mx_artists(id,name,avatar_url,is_demo)').eq('status','published').order('created_at',{ascending:false}).limit(500),
    sb.from('mx_artists').select('*').order('created_at',{ascending:false}).limit(200),
    sb.from('mx_settings').select('*')]);
  S.tracks=t.data||[]; S.artists=a.data||[]; S.settings={}; (s.data||[]).forEach(r=>S.settings[r.key]=r.value);
}
async function loadUser(){
  const {data}=await sb.auth.getSession(); S.user=data.session?.user||null;
  S.profile=null;S.premium=false;S.sub=[];S.likes=new Set();S.playlists=[];
  if(S.user){
    const [p,l,pl,sub]=await Promise.all([
      sb.from('mx_profiles').select('*').eq('id',S.user.id).maybeSingle(),
      sb.from('mx_likes').select('track_id'),
      sb.from('mx_playlists').select('*').order('created_at',{ascending:false}),
      sb.from('mx_subscriptions').select('*').eq('user_id',S.user.id).order('created_at',{ascending:false})]);
    S.profile=p.data; (l.data||[]).forEach(r=>S.likes.add(r.track_id)); S.playlists=pl.data||[];
    S.sub=sub.data||[]; S.premium=S.sub.some(x=>x.status==='active'&&new Date(x.expires_at)>new Date());
  }
  await loadOffline();
}
async function loadOffline(){S.offline=new Set();try{const c=await caches.open('naghm-audio');(await c.keys()).forEach(r=>S.offline.add(r.url))}catch(e){}}
const isAdmin=()=>S.profile?.role==='admin';
const isArtist=()=>['artist','admin'].includes(S.profile?.role);

/* ---------- player ---------- */
function curTrack(){return S.queue[S.idx]}
async function playList(list,i){S.queue=list.slice();S.idx=i;await loadAndPlay()}
async function loadAndPlay(){
  const t=curTrack(); if(!t)return;
  let src=t.audio_url;
  try{const c=await caches.open('naghm-audio');const r=await c.match(t.audio_url);if(r){src=URL.createObjectURL(await r.blob())}}catch(e){}
  audio.src=src; S.counted=null;
  setMedia(); renderPlayer();
  try{await audio.play()}catch(e){}
}
function setMedia(){
  const t=curTrack(); if(!t||!('mediaSession' in navigator))return;
  try{
  navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist?.name||'',album:'نغم',artwork:t.cover_url?[{src:t.cover_url,sizes:'512x512',type:'image/jpeg'}]:[]});
  const ms=navigator.mediaSession;
  ms.setActionHandler('play',()=>audio.play());ms.setActionHandler('pause',()=>audio.pause());
  ms.setActionHandler('previoustrack',prev);ms.setActionHandler('nexttrack',()=>next(true));
  ms.setActionHandler('seekto',e=>{audio.currentTime=e.seekTime});
  ms.setActionHandler('seekbackward',()=>{audio.currentTime-=10});ms.setActionHandler('seekforward',()=>{audio.currentTime+=10});
  }catch(e){}
}
function toggle(){if(!curTrack())return;audio.paused?audio.play():audio.pause()}
function next(manual){
  if(!S.queue.length)return;
  if(S.repeat===2&&!manual){audio.currentTime=0;audio.play();return}
  let n;
  if(S.shuffle&&S.queue.length>1){do{n=Math.floor(Math.random()*S.queue.length)}while(n===S.idx)}
  else n=S.idx+1;
  if(n>=S.queue.length){if(S.repeat===1||manual)n=0;else{audio.pause();audio.currentTime=0;return}}
  S.idx=n;loadAndPlay();
}
function prev(){if(audio.currentTime>4){audio.currentTime=0;return}S.idx=S.idx>0?S.idx-1:S.queue.length-1;loadAndPlay()}
audio.addEventListener('ended',()=>next(false));
audio.addEventListener('play',renderPlayState);audio.addEventListener('pause',renderPlayState);
audio.addEventListener('timeupdate',()=>{
  const t=curTrack();if(!t)return;
  const p=audio.duration?audio.currentTime/audio.duration*100:0;
  const b=$('#mini .bar i');if(b)b.style.width=p+'%';
  const r=$('#seek');if(r&&!r.dragging){r.value=p*10}
  const c=$('#cur');if(c)c.textContent=fmt(audio.currentTime);const d=$('#dur');if(d)d.textContent=fmt(audio.duration);
  if(S.counted!==t.id&&audio.currentTime>10){S.counted=t.id;sb.rpc('mx_inc_play',{t:t.id}).then(()=>{})}
  if('mediaSession' in navigator&&audio.duration&&isFinite(audio.duration)){try{navigator.mediaSession.setPositionState({duration:audio.duration,position:Math.min(audio.currentTime,audio.duration),playbackRate:1})}catch(e){}}
});
function renderPlayState(){
  const pl=!audio.paused;
  document.querySelectorAll('.pp').forEach(e=>e.innerHTML=pl?I.pause:I.play);
  document.querySelectorAll('.tr[data-id]').forEach(e=>e.classList.toggle('cur',e.dataset.id===curTrack()?.id));
}
function renderPlayer(){
  const t=curTrack();
  const m=$('#mini');
  if(!t){m.classList.add('hidden');return}
  m.classList.remove('hidden');
  m.innerHTML=`<div class="im" ${imgOr(t.cover_url)}></div><div class="mt"><div class="tt">${esc(t.title)}</div><div class="sb">${esc(t.artist?.name||'')}</div></div>
   <button class="ib ${S.likes.has(t.id)?'on':''}" id="mlike">${S.likes.has(t.id)?I.heartf:I.heart}</button>
   <button class="ib pp" id="mpp">${audio.paused?I.play:I.pause}</button><button class="ib" id="mnx">${I.next}</button><div class="bar"><i></i></div>`;
  m.onclick=e=>{if(e.target.closest('button'))return;openFull()};
  $('#mpp').onclick=e=>{e.stopPropagation();toggle()};$('#mnx').onclick=e=>{e.stopPropagation();next(true)};
  $('#mlike').onclick=e=>{e.stopPropagation();like(t.id)};
  if(!$('#full').classList.contains('hidden'))openFull();
  renderPlayState();
}
function openFull(){
  const t=curTrack();if(!t)return;
  const f=$('#full');f.classList.remove('hidden');
  const off=S.offline.has(t.audio_url);
  f.innerHTML=`<div class="top"><button class="ib" id="fc">${I.chev}</button><span class="mut">بيشتغل دلوقتي</span><button class="ib" id="fpl">${I.add}</button></div>
  <div class="big" ${imgOr(t.cover_url)}></div>
  <h2>${esc(t.title)}</h2><div class="ar"><a href="#/artist/${t.artist?.id}" id="fa">${esc(t.artist?.name||'')}</a></div>
  <input type="range" id="seek" min="0" max="1000" value="0"><div class="tm"><span id="cur">0:00</span><span id="dur">0:00</span></div>
  <div class="ctl"><button class="ib ${S.shuffle?'on':''}" id="fsh">${I.shuf}</button><button class="ib" id="fpv">${I.prev}</button>
   <button class="play pp" id="fpp">${audio.paused?I.play:I.pause}</button><button class="ib" id="fnx">${I.next}</button>
   <button class="ib ${S.repeat?'on':''}" id="frp">${I.rep}</button></div>
  <div class="ctl"><button class="ib ${S.likes.has(t.id)?'on':''}" id="fl">${S.likes.has(t.id)?I.heartf:I.heart}</button>
   <button class="ib ${off?'on':''}" id="fdl" title="تحميل للاستماع بدون نت">${I.down}</button></div>
  <div class="tm" style="justify-content:center;gap:14px"><span>${S.repeat===2?'تكرار أغنية':S.repeat===1?'تكرار الكل':''}</span><span>${off?'محمّلة':''}</span></div>`;
  const s=$('#seek');
  s.oninput=()=>{s.dragging=true};s.onchange=()=>{if(audio.duration)audio.currentTime=s.value/1000*audio.duration;s.dragging=false};
  $('#fc').onclick=()=>f.classList.add('hidden');
  $('#fa').onclick=()=>f.classList.add('hidden');
  $('#fpp').onclick=toggle;$('#fnx').onclick=()=>next(true);$('#fpv').onclick=prev;
  $('#fsh').onclick=()=>{S.shuffle=!S.shuffle;openFull()};
  $('#frp').onclick=()=>{S.repeat=(S.repeat+1)%3;openFull()};
  $('#fl').onclick=()=>like(t.id);
  $('#fpl').onclick=()=>addToPlaylist(t.id);
  $('#fdl').onclick=()=>download(t);
  renderPlayState();
}
async function download(t){
  if(!S.user){toast('سجّل دخول الأول');$('#full').classList.add('hidden');location.hash='#/login';return}
  if(!S.premium){toast('التحميل للمشتركين بس');$('#full').classList.add('hidden');location.hash='#/sub';return}
  try{const c=await caches.open('naghm-audio');
    if(S.offline.has(t.audio_url)){await c.delete(t.audio_url);S.offline.delete(t.audio_url);toast('اتمسح من التحميلات');openFull();return}
    toast('بيتحمّل...');const r=await fetch(t.audio_url);await c.put(t.audio_url,r);S.offline.add(t.audio_url);toast('اتحمّل، هتسمعه بدون نت');openFull()}
  catch(e){toast('التحميل فشل')}
}
async function like(id){
  if(!S.user){toast('سجّل دخول الأول');$('#full').classList.add('hidden');location.hash='#/login';return}
  if(S.likes.has(id)){S.likes.delete(id);await sb.from('mx_likes').delete().eq('track_id',id).eq('user_id',S.user.id)}
  else{S.likes.add(id);await sb.from('mx_likes').insert({track_id:id,user_id:S.user.id})}
  renderPlayer();route(true);
}
function modal(html){const m=$('#modal');m.innerHTML=`<div class="sheet">${html}</div>`;m.classList.remove('hidden');m.onclick=e=>{if(e.target===m)closeModal()}}
function closeModal(){$('#modal').classList.add('hidden')}
async function addToPlaylist(tid){
  if(!S.user){toast('سجّل دخول الأول');$('#full').classList.add('hidden');location.hash='#/login';return}
  modal(`<h3>ضيف لبلايليست</h3>${S.playlists.map(p=>`<div class="tr" data-p="${p.id}"><div class="mt"><div class="tt">${esc(p.name)}</div></div></div>`).join('')||'<p class="mut">مفيش بلايليستات لسه.</p>'}
   <label>بلايليست جديدة</label><input id="npn" placeholder="اسم البلايليست"><p></p><button class="btn" id="npb">إنشاء وإضافة</button>`);
  document.querySelectorAll('#modal .tr[data-p]').forEach(e=>e.onclick=async()=>{
    const r=await sb.from('mx_playlist_tracks').insert({playlist_id:e.dataset.p,track_id:tid});
    toast(r.error?(r.error.code==='23505'?'موجودة بالفعل':'مشكلة'):'اتضافت');closeModal()});
  $('#npb').onclick=async()=>{
    const n=$('#npn').value.trim();if(!n)return;
    if(!S.premium&&S.playlists.length>=FREE_PLAYLISTS){closeModal();$('#full').classList.add('hidden');toast(`الباقة المجانية لحد ${FREE_PLAYLISTS} بلايليستات`);location.hash='#/sub';return}
    const r=await sb.from('mx_playlists').insert({name:n,owner:S.user.id}).select().single();
    if(r.error)return toast('مشكلة');S.playlists.unshift(r.data);
    await sb.from('mx_playlist_tracks').insert({playlist_id:r.data.id,track_id:tid});toast('اتعملت واتضافت');closeModal()};
}

/* ---------- ui helpers ---------- */
function trackRow(t,i){
  return `<div class="tr" data-id="${t.id}" data-i="${i}"><span class="n">${i+1}</span><div class="im" ${imgOr(t.cover_url)}></div>
   <div class="mt"><div class="tt">${esc(t.title)}</div><div class="sb">${esc(t.artist?.name||'')} ${t.artist?.is_demo?'<span class="pill demo">تجريبي</span>':''}</div></div>
   <button class="ib ${S.likes.has(t.id)?'on':''}" data-like="${t.id}">${S.likes.has(t.id)?I.heartf:I.heart}</button>
   <button class="ib" data-add="${t.id}">${I.add}</button></div>`}
function bindTracks(list){
  document.querySelectorAll('.tr[data-id]').forEach(e=>e.onclick=ev=>{
    const l=ev.target.closest('[data-like]');if(l){like(l.dataset.like);return}
    const a=ev.target.closest('[data-add]');if(a){addToPlaylist(a.dataset.add);return}
    playList(list,+e.dataset.i)});
  renderPlayState();
}
function trackCard(t,k){return `<a class="card" data-card="${k}"><div class="im" ${imgOr(t.cover_url)}><div class="pl">${I.play}</div></div><b>${esc(t.title)}</b><span>${esc(t.artist?.name||'')}</span></a>`}
function artistCard(a){return `<a class="card art" href="#/artist/${a.id}"><div class="im" ${imgOr(a.avatar_url)}></div><b>${esc(a.name)}</b><span>فنان</span></a>`}

/* ---------- views ---------- */
const V=()=>$('#view');
async function vHome(){
  const top=[...S.tracks].sort((a,b)=>b.plays-a.plays).slice(0,12);
  const fresh=S.tracks.slice(0,12);
  const genres=[...new Set(S.tracks.map(t=>t.genre).filter(Boolean))];
  V().innerHTML=`<div class="hero"><h1>${S.user?`أهلاً ${esc(S.profile?.name||'')}`:'اسمع. اكتشف. ارفع.'}</h1>
   <p>منصة موسيقى عربية لفنانين مستقلين. استمع مجاناً، وسجّل كفنان وارفع شغلك.</p>
   ${S.user?(S.premium?'<span class="pill pr">مشترك نغم بريميوم</span>':'<a class="btn white" href="#/sub">جرّب بريميوم</a>'):'<a class="btn white" href="#/login">ابدأ دلوقتي</a>'}</div>
   <h2>الأكثر استماعاً</h2><div class="row" id="r1">${top.map((t,i)=>trackCard(t,i)).join('')}</div>
   <h2>الفنانين</h2><div class="row">${S.artists.map(artistCard).join('')}</div>
   <h2>جديد على نغم</h2><div class="row" id="r2">${fresh.map((t,i)=>trackCard(t,i)).join('')}</div>
   ${genres.length?`<h2>الأنواع</h2><div class="chips">${genres.map(g=>`<a class="chip" href="#/search/${encodeURIComponent(g)}">${esc(g)}</a>`).join('')}</div>`:''}`;
  $('#r1').querySelectorAll('[data-card]').forEach(e=>e.onclick=()=>playList(top,+e.dataset.card));
  $('#r2').querySelectorAll('[data-card]').forEach(e=>e.onclick=()=>playList(fresh,+e.dataset.card));
}
function vSearch(q){
  q=decodeURIComponent(q||'');
  V().innerHTML=`<h1>بحث</h1><div class="search">${I.search}<input id="q" placeholder="أغنية، فنان، نوع..." value="${esc(q)}" autocomplete="off"></div><div id="res"></div>`;
  const run=()=>{
    const s=$('#q').value.trim().toLowerCase();
    const list=s?S.tracks.filter(t=>(t.title+' '+(t.artist?.name||'')+' '+t.genre+' '+t.description).toLowerCase().includes(s)):S.tracks;
    const arts=s?S.artists.filter(a=>a.name.toLowerCase().includes(s)):[];
    $('#res').innerHTML=(arts.length?`<h2>فنانين</h2><div class="row">${arts.map(artistCard).join('')}</div>`:'')+
      `<h2>${s?'أغاني':'كل الأغاني'}</h2><div class="list">${list.map((t,i)=>trackRow(t,i)).join('')||'<div class="empty">مفيش نتائج</div>'}</div>`;
    bindTracks(list)};
  $('#q').oninput=run;run();
}
async function vArtist(id){
  const a=S.artists.find(x=>x.id===id);if(!a){V().innerHTML='<div class="empty">الفنان مش موجود</div>';return}
  const list=S.tracks.filter(t=>t.artist_id===id);
  V().innerHTML=`<div class="hdr art"><div class="im" ${imgOr(a.avatar_url)}></div><div><span class="mut">فنان ${a.is_demo?'<span class="pill demo">محتوى تجريبي</span>':''}</span><h1>${esc(a.name)}</h1><div class="mut">${list.length} أغنية · ${list.reduce((s,t)=>s+(+t.plays||0),0)} استماع</div></div></div>
   ${a.bio?`<p class="mut">${esc(a.bio)}</p>`:''}
   <button class="btn" id="pa" ${list.length?'':'disabled'}>${I.play} تشغيل الكل</button>
   <h2>الأغاني</h2><div class="list">${list.map((t,i)=>trackRow(t,i)).join('')||'<div class="empty">لسه مفيش أغاني</div>'}</div>`;
  bindTracks(list);$('#pa').onclick=()=>playList(list,0);
}
function newPlaylistModal(after){
  modal(`<h3>بلايليست جديدة</h3><input id="npn" placeholder="الاسم"><p></p><button class="btn" id="npb">إنشاء</button>`);
  $('#npb').onclick=async()=>{
    const n=$('#npn').value.trim();if(!n)return;
    if(!S.premium&&S.playlists.length>=FREE_PLAYLISTS){closeModal();toast('وصلت الحد المجاني');location.hash='#/sub';return}
    const r=await sb.from('mx_playlists').insert({name:n,owner:S.user.id}).select().single();
    if(r.error)return toast('مشكلة');S.playlists.unshift(r.data);closeModal();after()};
}
async function vLibrary(){
  if(!S.user)return gate('مكتبتك','سجّل دخول عشان تحفظ أغانيك وبلايليستاتك.');
  const liked=S.tracks.filter(t=>S.likes.has(t.id));
  V().innerHTML=`<h1>مكتبتي</h1>
   <div class="grid2"><a class="card" href="#/liked" style="width:auto"><div class="im" style="background:linear-gradient(135deg,#7c5cff,#ff5d7a);display:grid;place-items:center;font-size:42px">♥</div><b>الأغاني المفضلة</b><span>${liked.length} أغنية</span></a>
   ${S.playlists.map(p=>`<a class="card" href="#/playlist/${p.id}" style="width:auto"><div class="im" style="background:linear-gradient(135deg,#19d3c5,#4b2fd0);display:grid;place-items:center;font-size:42px">♪</div><b>${esc(p.name)}</b><span>بلايليست</span></a>`).join('')}</div>
   <p class="mut" style="margin-top:18px">${S.premium?'بلايليستات بلا حدود.':`الباقة المجانية: لحد ${FREE_PLAYLISTS} بلايليستات (${S.playlists.length}/${FREE_PLAYLISTS}).`}</p>
   <button class="btn sec" id="np">${I.add} بلايليست جديدة</button>`;
  $('#np').onclick=()=>newPlaylistModal(vLibrary);
}
function vLiked(){
  if(!S.user)return gate('المفضلة','سجّل دخول.');
  const list=S.tracks.filter(t=>S.likes.has(t.id));
  V().innerHTML=`<h1>الأغاني المفضلة</h1>${list.length?`<button class="btn" id="pa">${I.play} تشغيل الكل</button>`:''}<div class="list" style="margin-top:12px">${list.map((t,i)=>trackRow(t,i)).join('')||'<div class="empty">اضغط على القلب جنب أي أغنية</div>'}</div>`;
  bindTracks(list);if(list.length)$('#pa').onclick=()=>playList(list,0);
}
async function vPlaylist(id){
  const p=S.playlists.find(x=>x.id===id);if(!p){V().innerHTML='<div class="empty">مش موجودة</div>';return}
  const r=await sb.from('mx_playlist_tracks').select('track_id').eq('playlist_id',id);
  const ids=(r.data||[]).map(x=>x.track_id);const list=S.tracks.filter(t=>ids.includes(t.id));
  V().innerHTML=`<h1>${esc(p.name)}</h1>${list.length?`<button class="btn" id="pa">${I.play} تشغيل</button> `:''}<button class="btn sec sm" id="dp">مسح البلايليست</button>
   <div class="list" style="margin-top:12px">${list.map((t,i)=>trackRow(t,i)).join('')||'<div class="empty">فاضية. ضيف أغاني بزر +</div>'}</div>`;
  bindTracks(list);if(list.length)$('#pa').onclick=()=>playList(list,0);
  $('#dp').onclick=async()=>{if(!confirm('تمسح البلايليست؟'))return;await sb.from('mx_playlists').delete().eq('id',id);S.playlists=S.playlists.filter(x=>x.id!==id);location.hash='#/library'};
}
function gate(t,m){V().innerHTML=`<h1>${t}</h1><div class="box"><p>${m}</p><a class="btn" href="#/login">تسجيل الدخول</a></div>`}
function vLogin(){
  if(S.user){location.hash='#/account';return}
  let mode='in';
  const draw=()=>{V().innerHTML=`<h1>${mode==='in'?'تسجيل الدخول':'حساب جديد'}</h1><div class="box">
   ${mode==='up'?'<label>الاسم</label><input id="nm" placeholder="اسمك" autocomplete="name">':''}
   <label>الإيميل</label><input id="em" type="email" inputmode="email" autocomplete="email" dir="ltr" placeholder="you@email.com">
   <label>كلمة السر</label><input id="pw" type="password" autocomplete="${mode==='in'?'current-password':'new-password'}" dir="ltr" placeholder="6 حروف على الأقل">
   <p></p><button class="btn" id="go" style="width:100%">${mode==='in'?'دخول':'إنشاء الحساب'}</button>
   <p class="mut" style="text-align:center">${mode==='in'?'معندكش حساب؟ <a href="#" id="sw" style="color:var(--ac2)">سجّل</a>':'عندك حساب؟ <a href="#" id="sw" style="color:var(--ac2)">ادخل</a>'}</p></div>`;
   $('#sw').onclick=e=>{e.preventDefault();mode=mode==='in'?'up':'in';draw()};
   $('#go').onclick=async()=>{
     const email=$('#em').value.trim(),password=$('#pw').value;if(!email||!password)return toast('كمّل البيانات');
     $('#go').disabled=true;
     const r=mode==='in'?await sb.auth.signInWithPassword({email,password}):await sb.auth.signUp({email,password,options:{data:{name:($('#nm').value||'').trim()||email.split('@')[0]}}});
     $('#go').disabled=false;
     if(r.error)return toast(ugly(r.error));
     if(!r.data.session)return toast('اتسجّل، دوس دخول');
     await loadUser();toast('أهلاً بيك');location.hash='#/';route()}};
  draw();
}
function vAccount(){
  if(!S.user){location.hash='#/login';return}
  const sub=S.sub.find(x=>x.status==='active'&&new Date(x.expires_at)>new Date());
  V().innerHTML=`<h1>حسابي</h1><div class="box"><h3>${esc(S.profile?.name||'')}</h3><div class="mut" dir="ltr" style="text-align:right">${esc(S.user.email)}</div>
   <p>${S.premium?`<span class="pill pr">بريميوم</span> لحد ${new Date(sub.expires_at).toLocaleDateString('ar-EG')}`:'<span class="pill">باقة مجانية</span> <a href="#/sub" style="color:var(--ac2)">ترقية</a>'}</p></div>
   <div class="list"><a class="tr" href="#/studio"><div class="mt"><div class="tt">${isArtist()?'استوديو الفنان':'سجّل كفنان'}</div><div class="sb">ارفع أغانيك وادّي إذن النشر</div></div></a>
   ${isAdmin()?'<a class="tr" href="#/admin"><div class="mt"><div class="tt">لوحة الإدارة</div><div class="sb">الاشتراكات والمحتوى</div></div></a>':''}</div>
   <p></p><button class="btn sec" id="lo">تسجيل الخروج</button>`;
  $('#lo').onclick=async()=>{await sb.auth.signOut();audio.pause();S.queue=[];S.idx=-1;await loadUser();renderPlayer();location.hash='#/';route()};
}
function vSub(){
  const price=S.settings.monthly_price||'30',num=S.settings.wallet_number||'',wn=S.settings.wallet_name||'فودافون كاش';
  const pend=S.sub.find(x=>x.status==='pending');
  V().innerHTML=`<h1>نغم بريميوم</h1><div class="box"><div class="price">${esc(price)} <small class="mut" style="font-size:16px">جنيه / شهر</small></div>
   <div class="prem-item">✓ <span>تحميل الأغاني للاستماع بدون نت</span></div>
   <div class="prem-item">✓ <span>بلايليستات بلا حدود (المجاني: ${FREE_PLAYLISTS})</span></div>
   <div class="prem-item">✓ <span>دعم الفنانين المستقلين</span></div></div>
   ${S.premium?`<div class="box"><b class="ok">اشتراكك شغال ✓</b></div>`:
    pend?`<div class="box"><b>طلبك قيد المراجعة</b><p class="mut">هنفعّل اشتراكك أول ما نتأكد من التحويل. كود التحويل: <span dir="ltr">${esc(pend.payment_ref)}</span></p></div>`:
    `<div class="box"><h3>إزاي تشترك</h3><ol style="line-height:2;padding-inline-start:20px;margin:0"><li>حوّل <b>${esc(price)} جنيه</b> على ${esc(wn)}: <b dir="ltr" style="user-select:all">${esc(num)}</b> <button class="btn sm sec" id="cp">نسخ</button></li>
    <li>اكتب هنا رقم الموبايل اللي حوّلت منه أو رقم العملية</li><li>هنفعّل اشتراكك يدوياً بعد المراجعة</li></ol>
    ${S.user?`<label>رقم الموبايل المحوَّل منه / رقم العملية</label><input id="ref" dir="ltr" inputmode="numeric" placeholder="01xxxxxxxxx"><p></p><button class="btn" id="rq" style="width:100%">أرسل طلب التفعيل</button>`:`<p></p><a class="btn" href="#/login">سجّل دخول الأول</a>`}</div>`}
   ${S.sub.length?`<h2>طلباتي</h2><div class="list">${S.sub.map(x=>`<div class="tr"><div class="mt"><div class="tt">${new Date(x.created_at).toLocaleDateString('ar-EG')} · ${esc(x.amount)} ج</div><div class="sb">${{pending:'قيد المراجعة',active:'مفعّل',rejected:'مرفوض'}[x.status]}</div></div></div>`).join('')}</div>`:''}`;
  const cp=$('#cp');if(cp)cp.onclick=()=>{navigator.clipboard?.writeText(num);toast('اتنسخ')};
  const rq=$('#rq');if(rq)rq.onclick=async()=>{const ref=$('#ref').value.trim();if(ref.length<6)return toast('اكتب الرقم صح');
    rq.disabled=true;const r=await sb.rpc('mx_request_sub',{ref});if(r.error){rq.disabled=false;return toast('مشكلة، جرب تاني')}
    await loadUser();toast('وصل طلبك');vSub()};
}
function vStudio(){
  if(!S.user)return gate('استوديو الفنان','سجّل دخول الأول.');
  if(!isArtist()){
    V().innerHTML=`<h1>سجّل كفنان</h1><div class="box"><label>اسم الفنان</label><input id="an"><label>نبذة</label><textarea id="ab"></textarea><p></p><button class="btn" id="ba">إنشاء ملف الفنان</button></div>`;
    $('#ba').onclick=async()=>{const n=$('#an').value.trim();if(!n)return toast('اكتب الاسم');
      const r=await sb.rpc('mx_become_artist',{artist_name:n,artist_bio:$('#ab').value.trim()});if(r.error)return toast('مشكلة');
      await loadUser();await loadCatalog();nav();vStudio()};return}
  const mine=S.artists.filter(a=>a.owner===S.user.id);
  V().innerHTML=`<h1>استوديو الفنان</h1>
  <div class="box"><h3>رفع أغنية</h3>
   <label>الفنان</label><select id="ua">${mine.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>
   <label>اسم الأغنية</label><input id="ut"><label>النوع</label><input id="ug" placeholder="راب، لو-فاي، شعبي...">
   <label>وصف</label><textarea id="ud"></textarea>
   <label>ملف الصوت (MP3/M4A/OGG، لحد 50 ميجا)</label><input id="uf" type="file" accept="audio/*">
   <label>الغلاف (اختياري، JPG/PNG لحد 5 ميجا)</label><input id="uc" type="file" accept="image/*">
   <div class="lic"><label style="display:flex;gap:10px;align-items:flex-start;margin:0;color:var(--tx)"><input type="checkbox" id="ul" style="width:22px;margin-top:3px"><span>أقرّ إني صاحب حقوق الأغنية (أو معايا إذن كتابي من صاحبها)، وبمنح منصة نغم <b>إذن نشر غير حصري</b> لعرضها وبثّها على المنصة، وأقدر أسحبها في أي وقت. أتحمّل المسؤولية عن أي ادعاء بانتهاك حقوق.</span></label></div>
   <progress id="up" max="100" value="0" class="hidden"></progress><p></p><button class="btn" id="ub" style="width:100%">${I.up} رفع ونشر</button></div>
  <h2>أغانيّ</h2><div id="mt" class="list"></div>`;
  const mt=S.tracks.filter(t=>mine.some(a=>a.id===t.artist_id));
  $('#mt').innerHTML=mt.map((t,i)=>trackRow(t,i)).join('')||'<div class="empty">لسه مرفعتش حاجة</div>';bindTracks(mt);
  $('#ub').onclick=async()=>{
    const f=$('#uf').files[0],c=$('#uc').files[0],title=$('#ut').value.trim();
    if(!title)return toast('اكتب اسم الأغنية');if(!f)return toast('اختار ملف الصوت');
    if(!$('#ul').checked)return toast('لازم توافق على إذن النشر');
    if(f.size>50*1024*1024)return toast('الملف أكبر من 50 ميجا');
    if(c&&c.size>5*1024*1024)return toast('الغلاف أكبر من 5 ميجا');
    const b=$('#ub'),pr=$('#up');b.disabled=true;pr.classList.remove('hidden');pr.value=10;
    try{
      const ext=(f.name.split('.').pop()||'mp3').toLowerCase().replace(/[^a-z0-9]/g,'')||'mp3',id=crypto.randomUUID();
      const dur=await new Promise(r=>{const a=new Audio();a.preload='metadata';a.src=URL.createObjectURL(f);a.onloadedmetadata=()=>r(Math.round(a.duration)||0);a.onerror=()=>r(0)});
      const r=await sb.storage.from('mx-audio').upload(`${S.user.id}/${id}.${ext}`,f,{contentType:f.type||'audio/mpeg'});
      if(r.error)throw r.error;pr.value=70;
      const au=sb.storage.from('mx-audio').getPublicUrl(`${S.user.id}/${id}.${ext}`).data.publicUrl;let cu=null;
      if(c){const ce=(c.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'');
        const r2=await sb.storage.from('mx-images').upload(`${S.user.id}/${id}.${ce}`,c,{contentType:c.type});
        if(r2.error)throw r2.error;cu=sb.storage.from('mx-images').getPublicUrl(`${S.user.id}/${id}.${ce}`).data.publicUrl}
      pr.value=90;
      const ins=await sb.from('mx_tracks').insert({artist_id:$('#ua').value,title,genre:$('#ug').value.trim(),description:$('#ud').value.trim(),audio_url:au,cover_url:cu,duration:dur,license_ack:true,license_ack_at:new Date().toISOString()});
      if(ins.error)throw ins.error;pr.value=100;toast('اتنشرت 🎉');await loadCatalog();vStudio();
    }catch(e){toast('الرفع فشل: '+(e.message||''));b.disabled=false;pr.classList.add('hidden')}};
}
async function vAdmin(){
  if(!isAdmin()){gate('الإدارة','للأدمن بس.');return}
  const [subs,users,trs]=await Promise.all([
    sb.from('mx_subscriptions').select('*').order('created_at',{ascending:false}).limit(100),
    sb.from('mx_profiles').select('id,name,role'),
    sb.from('mx_tracks').select('id,title,status,plays,artist:mx_artists(name)').order('created_at',{ascending:false}).limit(100)]);
  const un={};(users.data||[]).forEach(u=>un[u.id]=u.name);
  const s=subs.data||[];
  V().innerHTML=`<h1>لوحة الإدارة</h1><div class="box"><b>${(users.data||[]).length}</b> مستخدم · <b>${S.tracks.length}</b> أغنية منشورة</div>
  <h2>طلبات الاشتراك</h2><div class="list">${s.map(x=>`<div class="tr"><div class="mt"><div class="tt">${esc(un[x.user_id]||x.user_id.slice(0,6))} · ${esc(x.amount)} ج</div><div class="sb" dir="ltr" style="text-align:right">${esc(x.payment_ref)} · ${x.status}${x.expires_at?' · until '+new Date(x.expires_at).toLocaleDateString('en-GB'):''}</div></div>
   ${x.status==='pending'?`<button class="btn sm ok" data-act="${x.id}">تفعيل</button><button class="btn sm red" data-rej="${x.id}">رفض</button>`:''}</div>`).join('')||'<div class="empty">مفيش طلبات</div>'}</div>
  <h2>الإعدادات</h2><div class="box"><label>رقم محفظة فودافون كاش</label><input id="sw" dir="ltr" value="${esc(S.settings.wallet_number||'')}"><label>اسم المحفظة</label><input id="sn" value="${esc(S.settings.wallet_name||'')}"><label>سعر الاشتراك الشهري (جنيه)</label><input id="sp" dir="ltr" value="${esc(S.settings.monthly_price||'')}"><p></p><button class="btn" id="ss">حفظ</button></div>
  <h2>المحتوى</h2><div class="list">${(trs.data||[]).map(t=>`<div class="tr"><div class="mt"><div class="tt">${esc(t.title)}</div><div class="sb">${esc(t.artist?.name||'')} · ${t.plays} استماع · ${t.status==='published'?'منشور':'مخفي'}</div></div><button class="btn sm sec" data-hide="${t.id}" data-st="${t.status}">${t.status==='published'?'إخفاء':'إظهار'}</button></div>`).join('')}</div>`;
  document.querySelectorAll('[data-act]').forEach(b=>b.onclick=async()=>{const r=await sb.rpc('mx_activate_sub',{sid:b.dataset.act,ok:true});toast(r.error?'مشكلة':'اتفعّل');vAdmin()});
  document.querySelectorAll('[data-rej]').forEach(b=>b.onclick=async()=>{await sb.rpc('mx_activate_sub',{sid:b.dataset.rej,ok:false});vAdmin()});
  document.querySelectorAll('[data-hide]').forEach(b=>b.onclick=async()=>{await sb.from('mx_tracks').update({status:b.dataset.st==='published'?'hidden':'published'}).eq('id',b.dataset.hide);await loadCatalog();vAdmin()});
  $('#ss').onclick=async()=>{for(const [k,i] of [['wallet_number','sw'],['wallet_name','sn'],['monthly_price','sp']])await sb.from('mx_settings').upsert({key:k,value:$('#'+i).value.trim()});await loadCatalog();toast('اتحفظ')};
}

/* ---------- shell ---------- */
const NAV=[['#/','الرئيسية','home'],['#/search','بحث','search'],['#/library','مكتبتي','lib'],['#/sub','بريميوم','star'],[null,'حسابي','user']];
function nav(){
  const cur=location.hash||'#/';
  const items=NAV.map(([h,l,ic])=>{h=h||(S.user?'#/account':'#/login');return `<a href="${h}" class="${(cur===h||(h!=='#/'&&cur.startsWith(h)))?'on':''}">${I[ic]}<span>${l}</span></a>`}).join('');
  $('#tabs').innerHTML=items;
  $('#side').innerHTML=`<div class="logo"><i>♪</i>نغم</div>${items}${isArtist()?`<a href="#/studio">${I.up}<span>استوديو الفنان</span></a>`:''}${isAdmin()?`<a href="#/admin">${I.shield}<span>الإدارة</span></a>`:''}`;
}
async function route(soft){
  nav();const h=(location.hash||'#/').slice(1);const [,p,a]=h.split('/');
  if(!soft)window.scrollTo(0,0);
  try{
  if(!p)await vHome();else if(p==='search')vSearch(a);else if(p==='artist')await vArtist(a);else if(p==='library')await vLibrary();
  else if(p==='liked')vLiked();else if(p==='playlist')await vPlaylist(a);else if(p==='login')vLogin();else if(p==='account')vAccount();
  else if(p==='sub')vSub();else if(p==='studio')vStudio();else if(p==='admin')await vAdmin();else await vHome();
  }catch(e){console.error(e);V().innerHTML='<div class="empty">حصلت مشكلة في التحميل</div>'}
  renderPlayState();
}
window.addEventListener('hashchange',()=>route());
(async()=>{
  V().innerHTML='<div class="empty">...</div>';
  await Promise.all([loadCatalog(),loadUser()]);
  await route();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
