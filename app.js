(()=>{
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&','<':'<','>':'>','"':'"',"'":'&#39;'}[c]));
const plainTitle=s=>s.titlePlain||s.title;
const titleHTML=s=>s.titleStrike?`<s>${esc(s.titleStrike)}</s> ${esc(plainTitle(s))}`:esc(s.title);
// starfield
const cv=$('#stars'),cx=cv?cv.getContext('2d'):null;let st=[];
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;let raf=0,lt=0;
const L=[{n:90,r:.7,v:.004,a:.55},{n:60,r:1.1,v:.009,a:.7},{n:30,r:1.6,v:.016,a:.85}];
function rs(){const d=devicePixelRatio||1;cv.width=innerWidth*d;cv.height=innerHeight*d;const k=Math.min(1,innerWidth/1200)*.5+.5;st=[];
 L.forEach(l=>{for(let i=0;i<Math.round(l.n*k);i++)st.push({x:Math.random()*cv.width,y:Math.random()*cv.height,r:(l.r+Math.random()*.4)*d,a:l.a,v:l.v*d,dx:l.v*.35*d,p:Math.random()*6.28,s:.0006+Math.random()*.0022})});if(still)dr(0)}
function dr(t){raf=0;const dt=lt?Math.min(t-lt,50):16;lt=t;cx.clearRect(0,0,cv.width,cv.height);cx.fillStyle='#fff';
 for(const s of st){if(!still){s.p+=s.s*dt;s.y+=s.v*dt;s.x+=s.dx*dt;if(s.y>cv.height)s.y-=cv.height;if(s.x>cv.width)s.x-=cv.width}
  cx.globalAlpha=s.a*(still?.7:.35+.65*Math.abs(Math.sin(s.p)));cx.beginPath();cx.arc(s.x,s.y,s.r,0,6.28);cx.fill()}
 if(!still&&!document.hidden)raf=requestAnimationFrame(dr)}
document.addEventListener('visibilitychange',()=>{lt=0;if(!document.hidden&&!still&&!raf)raf=requestAnimationFrame(dr)});
addEventListener('resize',rs);rs();if(!still)raf=requestAnimationFrame(dr);
// state
let songs=[],view=[],cur=-1,genre=null,yt=null,ytReady=false,ytTimer,ignoreYTEnd=false,playlistRefs=null;
const logoAudio=$('#logoAudio'),logoMuteBtn=$('#logoMute');
let logoSongHold=false,logoAdHold=false;
const logoMuted=()=>{try{return localStorage.getItem('oom-logo-muted')==='1'}catch(e){return false}};
const logoSetMuted=on=>{try{localStorage.setItem('oom-logo-muted',on?'1':'0')}catch(e){}if(logoMuteBtn){logoMuteBtn.textContent=on?'🔇':'🔊';logoMuteBtn.setAttribute('aria-pressed',on?'true':'false');logoMuteBtn.setAttribute('aria-label',on?'Unmute logo music':'Mute logo music');logoMuteBtn.title=on?'Unmute logo music':'Mute logo music'}};
const logoBlocked=()=>!logoAudio||logoMuted()||logoSongHold||logoAdHold;
const logoPause=()=>{if(logoAudio&&!logoAudio.paused)logoAudio.pause()};
const logoTryPlay=()=>{if(logoBlocked()){logoPause();return}const p=logoAudio.play();if(p&&p.catch)p.catch(()=>{})};
const logoHoldSong=()=>{logoSongHold=true;logoPause()};
const logoReleaseSong=()=>{logoSongHold=false;logoTryPlay()};
const logoStartsSong=e=>{const t=e.target;if(!t||!t.closest)return false;if(t.closest('.pbtn,[data-play],[data-play-song],#play,#prev,#next'))return true;if(e.type==='keydown'&&e.code==='Space'&&!/INPUT|TEXTAREA|SELECT|BUTTON|A/.test((t.tagName||'')))return true;return false};
let logoUnlocked=false;
const logoUnlock=()=>{if(!logoAudio||logoUnlocked)return Promise.resolve();const wasMuted=logoAudio.muted,t=logoAudio.currentTime;logoAudio.muted=true;return logoAudio.play().then(()=>{logoUnlocked=true;if(logoBlocked())logoAudio.pause();logoAudio.currentTime=t;logoAudio.muted=wasMuted}).catch(()=>{logoAudio.muted=wasMuted})};
if(logoAudio){logoAudio.volume=$('#vol')?+$('#vol').value||.9:.9;logoSetMuted(logoMuted());if(!logoMuted())logoTryPlay();['pointerdown','keydown','touchstart'].forEach(ev=>document.addEventListener(ev,e=>{if(logoStartsSong(e)){logoUnlock();return}logoTryPlay()}, {capture:true}));logoMuteBtn&&logoMuteBtn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const on=!logoMuted();logoSetMuted(on);on?logoPause():logoTryPlay()});}
const audio=$('#audio'),fmt=t=>isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00';
const ytId=u=>{if(!u)return'';const m=String(u).match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);return m?m[1]:(/^[\w-]{11}$/.test(u)?u:'')};
const mode=s=>s.audio?'audio':ytId(s.youtube)?'youtube':'link';
const asset=u=>{if(!u)return u;if(/^(https?:|data:|\/\/)/i.test(u))return u;return u.startsWith('/')?u:'/'+u};
const slugify=t=>String(t||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/['\u2019]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'song';
function addSlugs(list){const used=new Set();list.forEach(s=>{let sl=(s.slug&&String(s.slug).trim())||slugify(s.title),base=sl,n=2;while(used.has(sl))sl=base+'-'+n++;used.add(sl);s.slug=sl})}
const songHash=s=>'#song-'+(s.slug||s.id);
// Clean share URL: static page per song (built by tools/build-song-pages.py) with its own card meta; #song-<slug> hash links still work.
const SHARE_BASE='https://odysseyofmusic.com/song/';
function songUrl(s){return SHARE_BASE+encodeURIComponent(s.slug||s.id)+'/'}
function findSongRef(ref){if(!ref)return-1;let r=ref;try{r=decodeURIComponent(ref)}catch(e){}return songs.findIndex(s=>s.slug===r||String(s.id)===r)}
fetch('data/songs.json?v=20261229sol').then(r=>r.json()).then(d=>{songs=d.map(s=>({...s,tags:s.tags||(s.mood?[].concat(s.mood):[])}));addSlugs(songs);numberSongs();window.songs=songs;readCatFromUrl();tagsUI();render();sideUI();chartBind();goHash();dashInit();favInit();sitesInit()}).catch(e=>{if($('#grid'))$('#grid').textContent='Could not load songs.';console.error(e)});
const GENRES=['Romantic','Space theme','Techno','Slop core','Tech anthems','Free ads','More'];
const GCOL={Romantic:'#f472b6','Space theme':'#7dd3fc',Techno:'#a78bfa','Slop core':'#fb923c','Tech anthems':'#34d399','Free ads':'#fbbf24',More:'#94a3b8','Holiday Music':'#e11d48'};
function tagsUI(){const w=$('#tags');if(w){w.innerHTML='';w.hidden=true}}
if($('#search'))$('#search').addEventListener('input',render);
const SECS=[['music','#grid'],['books','#gridBooks']];
const isAd=s=>s.section==='ads'||s.genre==='Free ads';
const catalogSongs=()=>songs.filter(s=>!isAd(s));
// Dec 26 2026: permanent 1, 2, 3... song numbers (music only, A-Z by title). Each song keeps its number in every category/search view.
const songNo=new Map();
function numberSongs(){songNo.clear();songs.map((s,i)=>[s,i]).filter(([s])=>!isAd(s)&&secOf(s)==='music').sort((a,b)=>a[0].title.localeCompare(b[0].title,undefined,{sensitivity:'base'})||a[1]-b[1]).forEach(([s],k)=>songNo.set(s,k+1))}
const numOf=s=>songNo.get(s)||0;
function numberedMusic(){return songs.map((s,i)=>[s,i]).filter(([s])=>songNo.has(s)).sort((a,b)=>numOf(a[0])-numOf(b[0]))}
// "5", "#5", "number 5", "no 5", "no. 5", "song 5" -> 5
function numQuery(q){const m=String(q||'').trim().toLowerCase().match(/^(?:#|no\.?|number|num\.?|song)?\s*#?\s*(\d{1,3})$/);return m?+m[1]:null}
function songMatchesQuery(s,q){const n=numQuery(q);if(n!=null)return numOf(s)===n||String(s.title||'').toLowerCase().includes(q);return [s.title,s.titlePlain,s.titleStrike,s.subtitle,s.artist,s.lyrics,s.blurb,s.about,s.genre,s.genre2,...s.tags,...(s.labels||[]),...(s.categories||[]).map(catName)].join(' ').toLowerCase().includes(q)}
const secOf=s=>isAd(s)?'ads':(SECS.some(x=>x[0]===s.section)?s.section:'music'),rank=s=>SECS.findIndex(x=>x[0]===secOf(s));
// A paired tile has no in-flow content, so a grid row made only of paired tiles (e.g. two pairs side by side on phones) would collapse; give such tiles the height of the nearest standard tile.
function fitPairs(g){const ps=[...g.querySelectorAll(':scope > .paircell')];ps.forEach(p=>p.style.height='');const std=[...g.querySelectorAll(':scope > .card')].filter(c=>c.getBoundingClientRect().height>40);ps.forEach(p=>{const r=p.getBoundingClientRect();if(r.height>40||!std.length)return;let best=null,bd=Infinity;std.forEach(c=>{const q=c.getBoundingClientRect();const d=Math.abs(q.top-r.top)*4+Math.abs(q.left-r.left);if(d<bd){bd=d;best=q.height}});if(best)p.style.height=Math.round(best)+'px'})}
let fitT;addEventListener('resize',()=>{clearTimeout(fitT);fitT=setTimeout(()=>{const g=$('#grid');if(g)fitPairs(g)},150)});
const PAIRS=[[48,3],[4,40],[12,58],[34,73],[41,'super-model-runway-ghosts'],[33,71],[55,72],[11,31]];
const pairKey=(x,k)=>typeof k==='string'?x.slug===k:(!!x.rank&&+x.rank===k);
// Song categories (data/songs.json "categories"). A pair tile shows whenever either half is in the category.
const CATS=[['holiday-music','Holiday Music','assets/catcovers/holiday-music.jpg'],['ai-si','AI / SI','assets/catcovers/ai-si.jpg'],['dance-edm-techno','Dance / EDM / Techno','assets/catcovers/dance-edm-techno.jpg'],['romantic','Romantic','assets/catcovers/romantic.jpg'],['space','Space','assets/catcovers/space.jpg'],['slop-hack','Slop / Hack','assets/catcovers/slop-hack.jpg'],['period-romance','Period Romance','assets/catcovers/period-romance.jpg']];
let cat=null;const catName=id=>(CATS.find(c=>c[0]===id)||[])[1]||'';
function readCatFromUrl(){const m=location.hash.match(/^#category-([\w-]+)$/),q=new URLSearchParams(location.search).get('category'),id=m?m[1]:q;cat=id&&CATS.some(c=>c[0]===id)?id:null} /* default category on load: All songs (2026-12-26, Christmas is over) */
function catSet(id){const out=new Set(songs.filter(s=>secOf(s)==='music'&&(s.categories||[]).includes(id)));PAIRS.forEach(([vr,ar])=>{const v=songs.find(x=>pairKey(x,vr)&&secOf(x)==='music'),a=songs.find(x=>pairKey(x,ar)&&secOf(x)==='music');if(v&&a&&(out.has(v)||out.has(a))){out.add(v);out.add(a)}});return out}
function drawCatBar(){const bar=$('#catbar');if(!bar||!songs.length)return;
 if(!bar.dataset.built){bar.dataset.built='1';const tot=songs.filter(s=>secOf(s)==='music').length;
  bar.innerHTML=CATS.map(c=>'<button type="button" class="cattile" data-cat="'+c[0]+'" aria-pressed="false"><img src="'+c[2]+'" alt="" width="160" height="160" decoding="async"><span class="catname">'+esc(c[1])+'</span><span class="catn">'+catSet(c[0]).size+'</span></button>').join('')+'<button type="button" class="cattile catall" data-cat="" aria-pressed="false"><span class="catname">All songs</span><span class="catn">'+tot+'</span></button>';
  bar.addEventListener('click',e=>{const b=e.target.closest('[data-cat]');if(!b)return;cat=b.dataset.cat||null;try{history.replaceState(null,'',cat?location.pathname+location.search+'#category-'+cat:location.pathname+location.search)}catch(_){}render();requestAnimationFrame(()=>{const first=$('#grid .card')||$('#grid');if(first){first.style.scrollMarginTop='16px';first.scrollIntoView({behavior:'smooth',block:'start'})}})})}
 bar.querySelectorAll('[data-cat]').forEach(b=>{const on=(b.dataset.cat||null)===cat;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')})}
addEventListener('hashchange',()=>{if(/^#category-/.test(location.hash)){readCatFromUrl();if(songs.length)render()}});
function render(){const q=$('#search')?$('#search').value.trim().toLowerCase():'';const cs=cat?catSet(cat):null;
 view=songs.map((s,i)=>[s,i]).sort((a,b)=>rank(a[0])-rank(b[0])||a[0].title.localeCompare(b[0].title,undefined,{sensitivity:'base'})||a[1]-b[1]).map(x=>x[0]).filter(s=>{
  return !isAd(s)&&(!cs||cs.has(s)||secOf(s)!=='music')/* books stay visible under a music category */&&(!q||songMatchesQuery(s,q))});
 const musicView=view.filter(s=>secOf(s)==='music'),musicTot=songs.filter(s=>secOf(s)==='music').length;
 if($('#count'))$('#count').textContent=(q||cat)?musicView.length+' of '+musicTot+' songs'+(cat?' in '+catName(cat):'')+', A–Z':musicTot+' songs, A–Z';drawCatBar();
 const html=view.map((s,i)=>{const m=mode(s),y=ytId(s.youtube);const img=asset(s.cover)||(y?`https://i.ytimg.com/vi/${y}/hqdefault.jpg`:'');
 const badge=secOf(s)==='music'&&s.genre?`<span class="gbadge" style="background:${GCOL[s.genre]||'#94a3b8'}">${esc(s.genre)}</span>`:'';
 const badge2=s.genre2?`<span class="gbadge secbadge">also ${esc(s.genre2)}</span>`:'';
 const lab=(s.labels||[]).map(l=>'<span class="gbadge langbadge">'+esc(l)+'</span>').join('');
 const rn=numOf(s)?`<span class="rn" data-num="${numOf(s)}">${numOf(s)}</span>`:(secOf(s)!=='music'&&s.rank?`<span class="rn" data-rank="${+s.rank}">${+s.rank}</span>`:'');
 const views=s.views!=null?' · '+Number(s.views).toLocaleString()+' views':'';
 return `<article class="card${songs.indexOf(s)===cur?' playing':''}" draggable="true" data-i="${i}" data-sid="${esc(s.id)}" data-slug="${esc(s.slug||s.id)}" id="song-${esc(s.slug||s.id)}"><div class="cover">${esc(plainTitle(s)).slice(0,2)}${img?`<img src="${esc(img)}" alt="" loading="lazy">`:''}${rn}
 
 ${m==='link'?'':`<button class="pbtn" data-play="${i}" aria-label="Play ${esc(plainTitle(s))}">▶</button>`}</div>
 <div class="body"><h3>${titleHTML(s)}</h3>${s.subtitle?`<p class="subtitle">${esc(s.subtitle)}</p>`:''}${lab?`<div class="labels">${lab}</div>`:''}<div class="meta">${esc(s.artist||'')}${s.duration?' · '+esc(s.duration):''}${s.date?' · '+esc(s.date):''}${views}${s.blurb?' · '+esc(s.blurb):''}</div>
 <div class="row">${s.audio&&ytId(s.youtube)?`<a class="btn ytwatch" href="https://youtu.be/${esc(ytId(s.youtube))}" target="_blank" rel="noopener">&#9654; Watch on YouTube</a>`:''}${s.video?`<a class="btn" href="${songUrl(s)}">Watch</a>`:''}${m==='link'&&s.source?`<a class="btn" href="${esc(s.source)}"${/\.pdf(\?|#|$)/i.test(s.source)?' download':` target="_blank" rel="noopener"`}>${/\.pdf(\?|#|$)/i.test(s.source)?'Free download':(secOf(s)==='books'?'View':'Open')+' ↗'}</a>`:''}${s.article?`<a class="btn" href="${esc(s.article)}">Read the Grokapedia entry</a>`:''}${s.link?`<a class="btn" href="${esc(s.link)}" target="_blank" rel="noopener">${esc(s.linkLabel||'Open')} ↗</a>`:''}
 ${s.lyrics?`<button data-ly="${i}" aria-expanded="false">Lyrics</button>`:''}<button type="button" class="copylink" data-copy="${i}" aria-label="Copy link to ${esc(plainTitle(s))}">Copy link</button></div>
 ${s.lyrics?`<div class="lyrics" id="ly${i}" hidden>${esc(s.lyrics)}</div>`:''}</div></article>`});
 // Paired entries: video version with its audio version side by side in one shared cell, placed at the video song spot.
 const pairOf=new Map(),pairedAway=new Set();
 PAIRS.forEach(([vr,ar])=>{const pm=(x,k)=>typeof k==='string'?x.slug===k:(!!x.rank&&+x.rank===k);const vi=view.findIndex(x=>pm(x,vr)&&secOf(x)==='music'),ai=view.findIndex(x=>pm(x,ar)&&secOf(x)==='music');if(vi>=0&&ai>=0&&vi!==ai){pairOf.set(vi,ai);pairedAway.add(ai)}});
 SECS.forEach(([k,g])=>{if(!$(g))return;
  if(k==='music'){$(g).innerHTML=view.map((s,i)=>secOf(s)!=='music'||pairedAway.has(i)?'':pairOf.has(i)?`<div class="paircell"><div class="pairmain">${html[i]}</div><div class="pairside">${html[pairOf.get(i)].replace('<div class="body">','<div class="body"><span class="pairlbl">&#9834; Audio</span>')}</div></div>`:html[i]).join('');$(g).querySelectorAll('.paircell .card').forEach(c=>{const so=songs.find(x=>String(x.id)===c.dataset.sid);const mt=c.querySelector('.meta');if(so&&mt)mt.textContent=[so.artist,so.duration].filter(Boolean).join(' · ');c.querySelectorAll('.ytwatch').forEach(a=>{a.classList.add('yticon');a.title='Watch on YouTube';a.setAttribute('aria-label','Watch '+((so&&so.title)||'')+' on YouTube');a.innerHTML='&#9654; YT'})});fitPairs($(g));$(g).parentElement.hidden=false;return}
  const h=view.map((s,i)=>secOf(s)===k?html[i]:'').join('');$(g).innerHTML=h;$(g).parentElement.hidden=!h});drawFavs&&drawFavs()}
SECS.forEach(([,g])=>{const gel=$(g);if(gel)gel.addEventListener('click',e=>{const p=e.target.closest('[data-play]'),l=e.target.closest('[data-ly]'),c=e.target.closest('[data-copy]');
 if(c){const s=view[+c.dataset.copy];if(!s)return;e.preventDefault();e.stopPropagation();const url=songUrl(s);const done=()=>{c.textContent='Copied';c.classList.add('copied');setTimeout(()=>{c.textContent='Copy link';c.classList.remove('copied')},1400)};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(url).then(done).catch(()=>{prompt('Copy this link',url)});else prompt('Copy this link',url);return}
 if(p){const s=view[+p.dataset.play],i=songs.indexOf(s);i===cur?toggle():load(i,true)}
 if(l){const d=$('#ly'+l.dataset.ly),o=d.hidden;d.hidden=!o;l.setAttribute('aria-expanded',o)}})});
function playlistQueue(){if(!playlistRefs||!playlistRefs.length)return null;const q=[];for(const ref of playlistRefs){const i=findSongRef(ref);if(i>=0&&mode(songs[i])!=='link')q.push(i)}return q.length?q:null}
function setPlaylist(refs){playlistRefs=refs&&refs.length?refs.map(String):null;return playlistQueue()||[]}
function playable(){const q=playlistQueue();if(q)return q;return songs.map((s,i)=>i).sort((a,b)=>rank(songs[a])-rank(songs[b])||songs[a].title.localeCompare(songs[b].title,undefined,{sensitivity:'base'})||a-b).filter(i=>!isAd(songs[i])&&mode(songs[i])!=='link')}
function stopAll(){audio.pause();if(yt&&ytReady&&yt.stopVideo){ignoreYTEnd=true;yt.stopVideo()}clearInterval(ytTimer)}
function load(i,go){stopAll();cur=i;tpEnded=false;tpShow(0);chartActive();const s=songs[i];dashTrack(s,go);$('#pTitle').innerHTML=titleHTML(s);const sub=$('#pSub');if(sub){sub.textContent=s.subtitle||'';sub.hidden=!s.subtitle}$('#pArtist').textContent=s.artist||'';
 const y=ytId(s.youtube),img=asset(s.cover)||(y?`https://i.ytimg.com/vi/${y}/default.jpg`:'');const pc=$('#pCover');pc.hidden=!img;if(img)pc.src=img;
 $('#ytWrap').classList.toggle('on',mode(s)==='youtube');$('#player').classList.remove('closed');const pa=$('#pArt');if(pa){const sh=mode(s)==='audio'&&!!img;pa.hidden=!sh;if(sh)pa.src=img}
 if(mode(s)==='audio'){audio.src=asset(s.audio);audio.volume=+$('#vol').value;if(go){logoHoldSong();audio.play().catch(()=>{})}}
 else withYT(()=>{yt.setVolume($('#vol').value*100);if(go){logoHoldSong();yt.loadVideoById(y)}else yt.cueVideoById(y);ytTimer=setInterval(ytTick,500)});
 render();setBtn(go)}
function withYT(cb){if(ytReady)return cb();window._ytq=cb;if(!window.YT){const t=document.createElement('script');t.src='https://www.youtube.com/iframe_api';document.head.appendChild(t)}}
window.onYouTubeIframeAPIReady=()=>{yt=new YT.Player('yt',{width:240,height:136,playerVars:{playsinline:1,controls:0},events:{onReady:()=>{ytReady=true;window._ytq&&window._ytq()},
 onStateChange:e=>{setBtn(e.data===1);if(e.data===1)ignoreYTEnd=false;if(e.data===0){if(ignoreYTEnd){ignoreYTEnd=false;return}step(1)}}}})};
function ytTick(){if(!ytReady||mode(songs[cur])!=='youtube')return;trackProgress();const d=yt.getDuration(),t=yt.getCurrentTime();$('#cur').textContent=fmt(t);$('#dur').textContent=fmt(d);if(d)$('#seek').value=t/d*100}
function isPlaying(){if(!audio.paused)return true;if(ytReady&&yt&&yt.getPlayerState){const st=yt.getPlayerState();if(st===1||st===3)return true}return false}
function toggle(){const otherAud=[...document.querySelectorAll('audio')].filter(a=>a!==audio&&!a.paused);if(!audio.paused){audio.pause();otherAud.forEach(a=>a.pause());setBtn(false);return}if(ytReady&&yt&&yt.getPlayerState&&(yt.getPlayerState()===1||yt.getPlayerState()===3)){yt.pauseVideo();otherAud.forEach(a=>a.pause());setBtn(false);return}if(otherAud.length){otherAud.forEach(a=>a.pause());setBtn(false);return}if(cur<0){const p=playable();if(p.length)load(p[0],true);return}
 if(mode(songs[cur])==='audio'){logoHoldSong();audio.play().catch(()=>{})}else if(ytReady){logoHoldSong();yt.playVideo()}}
function step(d){const p=playable();if(!p.length)return;let k=p.indexOf(cur);if(k<0)k=d>=0?-1:0;k=(k+d+p.length)%p.length;load(p[k],true)}
function setBtn(on){dashPlay(on);$('#play').textContent=on?'⏸':'▶';$('#play').setAttribute('aria-label',on?'Pause':'Play');document.querySelectorAll('.card.playing .pbtn').forEach(b=>b.textContent=on?'⏸':'▶');
 document.querySelectorAll('[data-play-song]').forEach(b=>{const i=findSongRef(b.getAttribute('data-play-song'));b.textContent=(i===cur&&on)?'Pause':'Play'})}
$('#play').onclick=toggle;$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);$('#pArt')&&($('#pArt').onclick=toggle);$('#player .np')&&($('#player .np').onclick=toggle);
document.addEventListener('click',e=>{const b=e.target.closest('[data-play-song]');if(!b)return;e.preventDefault();const i=findSongRef(b.getAttribute('data-play-song'));if(i<0)return;i===cur?toggle():load(i,true)});
// 2026-12-21f: live Track Progress readout in the WAVEFORM · VISUALIZER card (replaces the static ENERGY 0%)
let tpEnded=false;
function tpPct(t,d){t=+t;d=+d;if(!Number.isFinite(d)||d<=0||!Number.isFinite(t))return 0;return Math.min(100,Math.max(0,Math.round(t/d*100)))}
function tpShow(p){const e=$('#eNum');if(e&&e.textContent!==p+'%')e.textContent=p+'%'}
function trackProgress(){if(cur<0)return tpShow(0);const m=mode(songs[cur]);
 if(m==='audio'){if(audio.ended||tpEnded)return tpShow(Number.isFinite(audio.duration)&&audio.duration>0?100:0);return tpShow(tpPct(audio.currentTime,audio.duration))}
 if(m==='youtube'&&ytReady&&yt.getDuration){try{return tpShow(tpPct(yt.getCurrentTime(),yt.getDuration()))}catch(e){}}
 tpShow(0)}
['timeupdate','loadedmetadata','durationchange','seeked','play','pause'].forEach(ev=>audio.addEventListener(ev,()=>{if(ev==='play'||ev==='seeked')tpEnded=false;trackProgress()}));
audio.addEventListener('ended',()=>{tpEnded=true;trackProgress()});
audio.addEventListener('emptied',()=>{tpEnded=false;tpShow(0)});
audio.onplay=()=>setBtn(true);audio.onpause=()=>setBtn(false);audio.onended=()=>step(1);
audio.ontimeupdate=()=>{$('#cur').textContent=fmt(audio.currentTime);$('#dur').textContent=fmt(audio.duration);if(audio.duration)$('#seek').value=audio.currentTime/audio.duration*100};
$('#seek').oninput=e=>{if(cur<0)return;const f=e.target.value/100;if(mode(songs[cur])==='audio'){if(audio.duration)audio.currentTime=f*audio.duration}else if(ytReady)yt.seekTo(f*yt.getDuration(),true)};
$('#vol').oninput=e=>{audio.volume=+e.target.value;if(logoAudio)logoAudio.volume=+e.target.value;if(ytReady)yt.setVolume(e.target.value*100)};
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!/INPUT|BUTTON|A/.test(e.target.tagName)){e.preventDefault();toggle()}});

// top: date + news
if($('#today'))$('#today').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'});
fetch('data/news.json').then(r=>r.json()).then(n=>{if(!$('#news'))return;$('#news').innerHTML=n.map(x=>`<li>${x.link?`<a href="${esc(x.link)}"${/^https?:/.test(x.link)?' target="_blank" rel="noopener"':''}>${esc(x.text)}</a>`:esc(x.text)}</li>`).join('')}).catch(()=>{$('.news').hidden=true});
// sidebar

function chartBind(){const root=$('#musicChart');if(!root||root.dataset.bound)return;root.dataset.bound='1';
 root.addEventListener('click',e=>{const li=e.target.closest('.rk[data-sid]');if(!li||!root.contains(li))return;const i=songs.findIndex(s=>String(s.id)===li.dataset.sid);if(i<0)return;if(mode(songs[i])==='link')return;i===cur?toggle():load(i,true)});
 root.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const li=e.target.closest('.rk[data-sid]');if(!li||!root.contains(li));return;e.preventDefault();li.click()})}
function chartActive(){document.querySelectorAll('#musicChart .rk.on').forEach(el=>el.classList.remove('on'));if(cur<0||!songs[cur])return;const el=document.querySelector('#musicChart .rk[data-sid="'+CSS.escape(String(songs[cur].id))+'"]');if(el)el.classList.add('on')}

function sideUI(){if(!$('#sList')||!$('#sCount'))return;const cat=catalogSongs();$('#sCount').textContent='('+cat.length+')';$('#sList').innerHTML=songs.map((s,i)=>[s,i]).filter(([s])=>!isAd(s)).sort((a,b)=>a[0].title.localeCompare(b[0].title,undefined,{sensitivity:'base'})||a[1]-b[1]).map(([s,i])=>`<li draggable="true" data-sid="${esc(s.id)}"><a href="${songHash(s)}" data-si="${i}">${titleHTML(s)}</a></li>`).join('')}
function extUrl(s){const y=ytId(s.youtube);return s.source||(y?'https://www.youtube.com/watch?v='+y:'')}
function focusSong(i,go){const s=songs[i];if(!s)return;
 if(!view.includes(s)){if($('#search'))$('#search').value='';cat=null;render()}
 if(mode(s)!=='link')load(i,go);const el=document.getElementById('song-'+(s.slug||s.id));if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),1600)}}
function goHash(){if(!songs.length)return;const m=location.hash.match(/^#song-(.+)$/);const q=new URLSearchParams(location.search).get('song');const ref=m?m[1]:q;const i=findSongRef(ref);if(i>=0)focusSong(i,false)}
addEventListener('hashchange',goHash);
if($('#sFilter'))$('#sFilter').addEventListener('input',e=>{const q=e.target.value.trim().toLowerCase();$('#sList').querySelectorAll('li').forEach(li=>li.hidden=q&&!li.textContent.toLowerCase().includes(q))});
if($('#sList'))$('#sList').addEventListener('click',e=>{const l=e.target.closest('[data-si]');if(!l)return;e.preventDefault();const i=+l.dataset.si,s=songs[i];if(s)history.pushState(null,'',songHash(s));focusSong(i,false);
 if(matchMedia('(max-width:900px)').matches){$('#sideB').classList.remove('open');$('#sideT').setAttribute('aria-expanded','false')}});
if($('#sideT'))$('#sideT').onclick=()=>{const o=$('#sideB').classList.toggle('open');$('#sideT').setAttribute('aria-expanded',o)};
// dashboard
const LS='rl_plays';let plays=0,playing=false,energy=0;try{plays=+localStorage.getItem(LS)||0}catch(e){}
function dashInit(){const cat=catalogSongs();if($('#songN'))$('#songN').textContent=cat.length;if($('#secTot'))$('#secTot').textContent=cat.length;
 const n={music:0,books:0};cat.forEach(s=>n[secOf(s)]++);
 document.querySelectorAll('[data-sc]').forEach(b=>b.textContent=n[b.dataset.sc]);
 const nm={music:'Music',books:'Books and things'};
 if($('#secList'))$('#secList').innerHTML=Object.keys(n).map(k=>`<li><a href="#${k}"><i></i>${nm[k]}</a><span class="bar"><span style="width:${Math.round(n[k]/cat.length*100)}%"></span></span><b>${n[k]}</b></li>`).join('');
 renderAllSongsBox();renderAllMusicPanel();
 showStats()}
function showStats(){if(!$('#plays')||!$('#lastPlayed'))return;$('#plays').textContent=plays.toLocaleString();let l='';try{l=localStorage.getItem('rl_last')||''}catch(e){}$('#lastPlayed').textContent=l||'—'}
function dashTrack(s,go){const y=ytId(s.youtube),img=asset(s.cover)||(y?`https://i.ytimg.com/vi/${y}/mqdefault.jpg`:'');
 document.querySelectorAll('.ncov').forEach(im=>{if(img){im.src=img;im.hidden=false}else im.hidden=true});
 if($('#fTitle'))$('#fTitle').innerHTML=titleHTML(s);if($('#fArtist'))$('#fArtist').textContent=s.artist?'· '+s.artist:'';if($('#vTitle'))$('#vTitle').innerHTML=titleHTML(s);
 if(go){plays++;try{localStorage.setItem(LS,plays);localStorage.setItem('rl_last',plainTitle(s))}catch(e){}showStats()}}
function dashPlay(on){playing=!!on;if($('#fPlayI'))$('#fPlayI').textContent=on?'⏸':'▶';if($('#fPlay'))$('#fPlay').setAttribute('aria-label',on?'Pause':'Play');
 if($('#stText'))$('#stText').textContent=on?'playing':(cur<0?'idle':'paused');document.body.classList.toggle('isplaying',playing);if(on&&!vraf)vraf=requestAnimationFrame(viz)}
if($('#fPlay'))$('#fPlay').onclick=()=>toggle();if($('#fPrev'))$('#fPrev').onclick=()=>step(-1);if($('#fNext'))$('#fNext').onclick=()=>step(1);
function dateTick(){const d=new Date(),p=n=>String(n).padStart(2,'0');if($('#bigDate'))$('#bigDate').textContent=p(d.getMonth()+1)+'/'+p(d.getDate())+'/'+d.getFullYear()}
dateTick();setInterval(dateTick,30000);
const vc=$('#viz'),vx=vc?vc.getContext('2d'):null,dj=$('#dj');let vraf=0,ph=0;
function vsize(){if(!vc)return;const d=devicePixelRatio||1,r=vc.getBoundingClientRect();vc.width=Math.max(1,r.width*d);vc.height=Math.max(1,r.height*d)}
addEventListener('resize',vsize);vsize();
function viz(t){if(!vc)return;vraf=0;const w=vc.width,h=vc.height;if(!w||!h){vsize()}
 const tgt=playing?.55+.45*Math.abs(Math.sin(t/240))*(.6+.4*Math.sin(t/1700)):0;energy+=(tgt-energy)*.12;ph+=playing&&!still?.08:0;
 vx.clearRect(0,0,w,h);const g=vx.createLinearGradient(0,0,w,0);g.addColorStop(0,'#3b82f6');g.addColorStop(.5,'#d4af37');g.addColorStop(1,'#3b82f6');
 vx.lineWidth=2;vx.strokeStyle=g;vx.beginPath();
 for(let x=0;x<w;x++){const y=h/2+Math.sin(x*.02+ph)*energy*h*.4*Math.sin(x*.005);vx.lineTo(x,y)}
 vx.stroke();if((playing||energy>.01)&&!document.hidden)vraf=requestAnimationFrame(viz)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&playing&&!vraf)vraf=requestAnimationFrame(viz)});
vraf=requestAnimationFrame(viz);

const SITES=[
 {title:'Rose Leo Art',url:'https://rose-leo.pixels.com/',blurb:'Original prints and wall art by Rose Marie Leo on Fine Art America.'},
 {title:'Bored.com',url:'https://www.bored.com/',blurb:'A collection of fun and interesting websites to explore.'},
 {title:'x.com',url:'https://www.x.com/',blurb:'A Global Town Square & Ultimate Chat Room. The Everything APP.'},
 {title:'The Boring Company',url:'https://www.boringcompany.com/',blurb:''},
 {title:'Starlink (Referral Link)',url:'https://starlink.com/?referral=RC-DF-17814596-82115-4',blurb:''},
 {title:'Neuralink',url:'https://www.neuralink.com/',blurb:''},
 {title:'Tesla',url:'https://www.tesla.com/',blurb:''},
 {title:'SpaceX',url:'https://www.spacex.com/',blurb:''},
 {title:'Grok Bot at SpaceXAI (Referral Link)',url:'https://grok.com/refer/bot?code=4THKGG6QY7ER',blurb:''}
];
function sitesInit(){
  const list=$('#siteList');if(!list)return;
  const draw=arr=>{if(!Array.isArray(arr)||!arr.length)return;
    list.innerHTML=arr.map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>${s.blurb?`<span>${esc(s.blurb)}</span>`:''}</li>`).join('')};
  draw(SITES);
  fetch('data/sites.json?v=20261220b').then(r=>r.ok?r.json():null).then(d=>{if(d)draw(d)}).catch(()=>{})}

const FAV_KEY='rl_favs',FAV_MAX=5;let favs=[];
const coverOf=s=>{const y=ytId(s.youtube);return asset(s.cover)||(y?`https://i.ytimg.com/vi/${y}/default.jpg`:'')};
function loadFavs(){try{favs=JSON.parse(localStorage.getItem(FAV_KEY)||'[]')}catch(e){favs=[]}
 if(!Array.isArray(favs))favs=[];favs=favs.map(String).filter((id,i,a)=>a.indexOf(id)===i&&songs.some(s=>String(s.id)===id)).slice(0,FAV_MAX)}
function saveFavs(){try{localStorage.setItem(FAV_KEY,JSON.stringify(favs))}catch(e){}}
function isFav(id){return favs.includes(String(id))}
function addFav(id){id=String(id||'');if(!id||isFav(id)||!songs.some(s=>String(s.id)===id))return;
 if(favs.length>=FAV_MAX){const box=$('#favs');if(box){box.classList.add('full');setTimeout(()=>box.classList.remove('full'),900)}return}
 favs.push(id);saveFavs();drawFavs()}
function removeFav(id){id=String(id||'');favs=favs.filter(x=>x!==id);saveFavs();drawFavs()}
function drawFavs(){const box=$('#favs');if(!box)return;loadFavs();box.innerHTML=favs.map(id=>{const s=songs.find(x=>String(x.id)===id);if(!s)return'';const img=coverOf(s);return `<div class="fav" data-sid="${esc(id)}"><img src="${esc(img)}" alt=""><span>${esc(plainTitle(s))}</span><button type="button" aria-label="Remove">×</button></div>`}).join('')}
function favInit(){loadFavs();drawFavs();document.addEventListener('click',e=>{const b=e.target.closest('.fav button');if(!b)return;const id=b.closest('.fav').dataset.sid;removeFav(id)});document.addEventListener('click',e=>{const f=e.target.closest('.fav');if(!f||e.target.closest('button'))return;const id=f.dataset.sid;const i=songs.findIndex(s=>String(s.id)===id);if(i>=0)focusSong(i,true)})}
document.getElementById('pClose')&&document.getElementById('pClose').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();try{stopAll();setBtn(false)}catch(_){}document.getElementById('player').classList.add('closed');logoReleaseSong()});
window.oomLogoAd=on=>{logoAdHold=!!on;on?logoPause():logoTryPlay()};
window.load=load;window.playable=playable;window.render=render;window.findSongRef=findSongRef;window.setPlaylist=setPlaylist;window.step=step;

/* 2026-12-22a: tap/click a song cover or title to play it (buttons, links, Copy link, Lyrics and the action row keep their own behavior) */
document.addEventListener('click',e=>{
 const t=e.target;if(!t||!t.closest)return;
 const card=t.closest('#grid .card, #gridBooks .card');if(!card)return;
 if(t.closest('button, a, input, select, textarea, .row, .lyrics, .favbtn, .pbtn, .copylink, [data-open-lb]'))return;
 if(!t.closest('.cover, h3'))return;
 const i=songs.findIndex(s=>String(s.id)===card.dataset.sid);if(i<0)return;
 if(mode(songs[i])==='link')return;
 i===cur?toggle():load(i,true);
});

// ===== Dec 26 2026: All Songs box (Filter repurposed) + Date row "All Music" list =====
let allSongsExpanded=false;
function songListItem(s,i){return `<li data-sid="${esc(s.id)}"><a href="${songHash(s)}" data-playi="${i}"><span class="ln">${numOf(s)}</span><span class="lt">${titleHTML(s)}</span></a></li>`}
function renderAllSongsBox(){
 const ol=$('#latest');if(!ol||!songNo.size)return;
 const inp=$('#allSongsSearch'),q=inp?inp.value.trim().toLowerCase():'';
 const all=numberedMusic();
 let rows=all,note='';
 if(q){const n=numQuery(q);rows=all.filter(([s])=>n!=null?(numOf(s)===n||String(s.title||'').toLowerCase().includes(q)):String(plainTitle(s)+' '+(s.title||'')+' '+(s.artist||'')).toLowerCase().includes(q));note=rows.length+' found'}
 else if(!allSongsExpanded)rows=all.slice(0,5);
 ol.innerHTML=rows.length?rows.map(([s,i])=>songListItem(s,i)).join(''):'<li class="allsongs-empty">No song matches that number or title.</li>';
 ol.classList.toggle('is-open',allSongsExpanded||!!q);
 const tag=$('#allSongsTag');if(tag)tag.textContent=q?note:all.length+' songs';
 const btn=$('#allSongsToggle');
 if(btn){btn.hidden=!!q;btn.setAttribute('aria-expanded',allSongsExpanded?'true':'false');btn.innerHTML=allSongsExpanded?'Show fewer &#9652;':`Show all ${all.length} songs &#9662;`}
}
function renderAllMusicPanel(){
 const ol=$('#allMusicList');if(!ol||!songNo.size)return;
 const all=numberedMusic();
 ol.innerHTML=all.map(([s,i])=>songListItem(s,i)).join('');
 const c=$('#allMusicCount');if(c)c.textContent='('+all.length+' songs)';
 const bc=$('#allMusicBtnCount');if(bc)bc.textContent=all.length;
}
function wireSongLists(){
 const play=e=>{const a=e.target.closest('[data-playi]');if(!a)return;e.preventDefault();const i=+a.dataset.playi;if(songs[i]){history.pushState(null,'',songHash(songs[i]));focusSong(i,true)}};
 const latest=$('#latest');if(latest)latest.addEventListener('click',play);
 const aml=$('#allMusicList');if(aml)aml.addEventListener('click',play);
 const t=$('#allSongsToggle');if(t)t.addEventListener('click',()=>{allSongsExpanded=!allSongsExpanded;renderAllSongsBox()});
 const inp=$('#allSongsSearch');if(inp){inp.addEventListener('input',renderAllSongsBox);inp.addEventListener('search',renderAllSongsBox)}
 const b=$('#allMusicBtn'),pn=$('#allMusicPanel');
 if(b&&pn)b.addEventListener('click',()=>{const open=pn.hidden;if(open)renderAllMusicPanel();pn.hidden=!open;b.setAttribute('aria-expanded',open?'true':'false');b.classList.toggle('open',open)});
}
wireSongLists();
})();

(()=>{const P=document.getElementById('player'),g=P&&P.querySelector('.pgrip');if(!g)return;let sx,sy,ox,oy,d=false,pid=null;
const fit=()=>{const w=Math.max(160,Math.min(560,Math.min(P.clientWidth*.3,(P.clientHeight-40)/.5625)));P.style.setProperty('--ytw',w+'px')};
if(window.ResizeObserver)new ResizeObserver(fit).observe(P);fit();
const flo=()=>{if(P.classList.contains('floating')&&P.style.left&&P.style.top&&P.style.right==='auto'&&P.style.bottom==='auto')return;const r=P.getBoundingClientRect();P.classList.add('floating');P.style.width=r.width+'px';P.style.height=r.height+'px';P.style.left=r.left+'px';P.style.top=r.top+'px';P.style.right='auto';P.style.bottom='auto'};
const pt=e=>(e.touches&&e.touches[0])||(e.changedTouches&&e.changedTouches[0])||e;
const mv=e=>{if(!d)return;const p=pt(e);let x=ox+p.clientX-sx,y=oy+p.clientY-sy;x=Math.max(-P.offsetWidth+80,Math.min(innerWidth-80,x));y=Math.max(0,Math.min(innerHeight-30,y));P.style.left=x+'px';P.style.top=y+'px';if(e.cancelable)e.preventDefault()};
const up=e=>{if(!d)return;d=false;P.classList.remove('dragging');if(pid!=null){try{g.releasePointerCapture(pid)}catch(_){ }pid=null}};
const dn=e=>{if(e.target&&e.target.closest&&e.target.closest('#pClose'))return;if(typeof e.button==='number'&&e.button!==0)return;flo();const p=pt(e),r=P.getBoundingClientRect();sx=p.clientX;sy=p.clientY;ox=r.left;oy=r.top;d=true;P.classList.add('dragging');if(e.pointerId!=null){pid=e.pointerId;try{g.setPointerCapture(e.pointerId)}catch(_){ }}if(e.cancelable)e.preventDefault()};
const po={passive:false};
g.addEventListener('pointerdown',dn,po);
g.addEventListener('pointermove',mv,po);
g.addEventListener('pointerup',up);
g.addEventListener('pointercancel',up);
if(!window.PointerEvent){g.addEventListener('mousedown',dn);g.addEventListener('touchstart',dn,po);addEventListener('mousemove',mv,po);addEventListener('touchmove',mv,po);addEventListener('mouseup',up);addEventListener('touchend',up);addEventListener('touchcancel',up)}
g.addEventListener('dblclick',()=>{P.classList.remove('floating');['width','height','left','top','right','bottom'].forEach(k=>P.style[k]='')})})();

(()=>{const lb=document.getElementById('adLb'),stage=document.getElementById('adLbStage'),close=document.getElementById('adLbClose');if(!lb||!stage)return;
let last=null;
const hide=()=>{stage.querySelectorAll('video').forEach(v=>{try{v.pause()}catch(e){}});stage.innerHTML='';lb.hidden=true;document.body.classList.remove('adlb-open');if(last&&last.focus)last.focus();window.oomLogoAd&&window.oomLogoAd(false)};
const showFrom=el=>{if(!el)return;last=el;
  const type=el.getAttribute('data-lb-type')||'img';
  const alt=el.getAttribute('data-lb-alt')||'';
  stage.innerHTML='';
  if(type==='youtube'||type==='video'){window.oomLogoAd&&window.oomLogoAd(true)}if(type==='youtube'){const id=el.getAttribute('data-yt');if(!id)return;const ifr=document.createElement('iframe');ifr.src='https://www.youtube.com/embed/'+id+'?autoplay=1';ifr.title=alt||'Video';ifr.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';ifr.allowFullscreen=true;stage.appendChild(ifr)}
  else if(type==='video'){const v=document.createElement('video');v.src=el.getAttribute('data-lb')||'';v.controls=true;v.playsInline=true;v.autoplay=true;const poster=el.getAttribute('data-lb-poster');if(poster)v.poster=poster;if(alt)v.setAttribute('aria-label',alt);stage.appendChild(v)}
  else{const img=document.createElement('img');img.src=el.getAttribute('data-lb')||'';img.alt=alt;stage.appendChild(img)}
  lb.hidden=false;document.body.classList.add('adlb-open');(close||lb).focus()};
document.addEventListener('click',e=>{const openBtn=e.target.closest('[data-open-lb]');if(openBtn){e.preventDefault();const card=openBtn.closest('.adcard');showFrom(card&&card.querySelector('.ad-frame'));return}
  const frame=e.target.closest('.ad-frame');if(frame){e.preventDefault();showFrom(frame)}});
close&&close.addEventListener('click',e=>{e.stopPropagation();hide()});
lb.addEventListener('click',e=>{if(e.target===lb)hide()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!lb.hidden){e.preventDefault();hide()}});

})();


/* 2026-12-22: All songs drawer toggles on every screen size */
(()=>{const t=document.getElementById('sideT'),b=document.getElementById('sideB');if(!t||!b)return;
 t.onclick=()=>{const o=b.classList.toggle('open');t.setAttribute('aria-expanded',o)};
 document.getElementById('sList').addEventListener('click',()=>{b.classList.remove('open');t.setAttribute('aria-expanded','false')});
})();
