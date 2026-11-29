'use strict';
const byId = id => document.getElementById(id);
const menu = document.querySelector('.menu');
const nav = byId('nav');
function closeMenu() {menu.setAttribute('aria-expanded','false');nav.classList.remove('open');}
menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));});
nav.addEventListener('click',closeMenu);
document.addEventListener('keydown',e=>{if(e.key==='Escape' && nav.classList.contains('open')){closeMenu();menu.focus();}});
const slides = [
 ['hero','Pohled z ulice','Vizualizace vstupů do bytů a parkování před domem'],
 ['zahrady','Pohled ze zahrad','Vizualizace teras a oplocených zahrad'],
 ['pozemek','Pohled ze strany','Vizualizace domu a zahrad z boční strany']
];
let slide = 0, heroUsed = false;
function showSlide(number) {
 slide=(number+slides.length)%slides.length;
 const [asset,title,alt]=slides[slide], image=byId('hero-img');
 if(slide===0) image.srcset='assets/hero-800.webp 800w, assets/hero-1280.webp 1280w, assets/hero.webp 2000w';
 else image.removeAttribute('srcset');
 image.alt=alt;image.src='assets/'+asset+'.webp';
 byId('hero-caption').textContent='0'+(slide+1)+' / 03　 '+title;
}
byId('hprev').onclick=()=>{heroUsed=true;showSlide(slide-1);};
byId('hnext').onclick=()=>{heroUsed=true;showSlide(slide+1);};
function preferredHero(content) {
 const i=slides.findIndex(s=>content?.hero==='assets/'+s[0]+'.webp');
 if(i>=0 && !heroUsed)showSlide(i);
}
document.addEventListener('na-vinici-obsah',e=>preferredHero(e.detail));
preferredHero(window.naViniciObsah);

const lightbox=byId('photo-dialog');
document.querySelectorAll('[data-zoom]').forEach(button=>button.addEventListener('click',()=>{
 const image=button.querySelector('img');byId('full-img').src=image.src;byId('full-img').alt=image.alt;
 byId('full-caption').textContent=image.alt;lightbox.showModal();
}));
lightbox.addEventListener('click',e=>{if(e.target===lightbox){const r=lightbox.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)lightbox.close();}});
let flat=1,floor='np';
const floors={np:['Vstup','a pokoje.','Z ulice vstoupíte do zádveří se schodištěm. Na vstupním podlaží jsou tři pokoje a samostatné WC.','vstupní podlaží'],pp:['Život','u zahrady.','Obývací pokoj s jídelnou a kuchyní navazuje na terasu. V tomto podlaží je také koupelna s vanou a WC a technická místnost.','zahradní podlaží']};
function drawFlat() {
 const f=floors[floor], label='Byt '+flat;
 document.querySelectorAll('[data-flat]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.flat)===flat)));
 document.querySelectorAll('[data-floor]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.floor===floor)));
 byId('detail-kicker').textContent=label+' / dispozice';byId('floor-title').replaceChildren(f[0]+' ',Object.assign(document.createElement('em'),{textContent:f[1]}));
 byId('floor-copy').textContent=f[2];
 byId('flat-note').textContent=flat===2 ? (floor==='np'?'Největší pokoj má 15,0 m².':'Kuchyň má 9,1 m². Zahrada měří 82 m².') : (floor==='np'?'Byty 1 a 3 mají zrcadlové dispozice.':'Obývací pokoj s jídelnou má 20,8 m², kuchyň 8,3 m².');byId('floor-img').src='assets/byt-'+flat+'-'+floor+'.webp';
 byId('floor-img').alt='Půdorys Bytu '+flat+', '+f[3]+'. Dle projektové dokumentace, orientační.';
 byId('tour-choice').href='prostor/prohlidka-'+flat+'/';byId('tour-choice').textContent='Projít '+label+' ve 3D ↗';
 updateReserveLink();
}
function updateReserveLink() {
 const status=document.querySelector('[data-dostupnost="'+flat+'"]').dataset.stav;
 const closed=['Rezervováno','Prodáno'].includes(status), link=byId('reserve-choice');
 link.href=closed?'#kontakt':'rezervace/?byt='+flat;
 link.textContent=closed?'Zeptat se makléře ↗':'Požádat o rezervaci ↗';
}
document.addEventListener('na-vinici-byty',updateReserveLink);
const url=new URL(location.href);
if(['1','2','3'].includes(url.searchParams.get('byt')))flat=Number(url.searchParams.get('byt'));
drawFlat();
document.querySelectorAll('[data-flat]').forEach(b=>b.addEventListener('click',()=>{
 flat=Number(b.dataset.flat);drawFlat();
 const target=new URL(location.href);target.searchParams.set('byt',flat);target.hash='byty';history.replaceState(null,'',target);
 byId('detail').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}));
document.querySelectorAll('[data-floor]').forEach(b=>b.addEventListener('click',()=>{floor=b.dataset.floor;drawFlat();}));
const poi=byId('poi'),map=byId('area-map'),mapButton=byId('show-map');
let start, places, mapLoaded=false;
function showPlace() {
 const place=places?.[Number(poi.value)];if(!place)return;
 byId('walk-time').textContent=place.pesky_min+' min';byId('drive-time').textContent=place.autem_min+' min';
 const end=[place.lat,place.lon];byId('route').href='https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route='+encodeURIComponent(start.join(',')+';'+end.join(','));
 if(mapLoaded){
  const xpad=Math.max(.003,Math.abs(end[1]-start[1])*.17),ypad=Math.max(.002,Math.abs(end[0]-start[0])*.22);
  const box=[Math.min(start[1],end[1])-xpad,Math.min(start[0],end[0])-ypad,Math.max(start[1],end[1])+xpad,Math.max(start[0],end[0])+ypad];
  map.src='https://www.openstreetmap.org/export/embed.html?bbox='+encodeURIComponent(box.join(','))+'&layer=mapnik&marker='+encodeURIComponent(end.join(','));
  map.title='Mapa · '+place.nazev;
 }
}
fetch('assets/poi.json').then(r=>{if(!r.ok)throw new Error();return r.json();}).then(d=>{
 start=d.pozemek_stred_wgs84;places=d.poi;poi.replaceChildren(...places.map((p,i)=>new Option(p.nazev,i)));showPlace();
}).catch(()=>{poi.disabled=true;});
poi.addEventListener('change',showPlace);
mapButton.addEventListener('click',()=>{
 mapLoaded=true;map.hidden=false;mapButton.hidden=true;map.src=map.dataset.src;showPlace();
});
