'use strict';
const byId = id => document.getElementById(id);
const menu = document.querySelector('.menu');
const nav = byId('nav');
function closeMenu() {
  menu.setAttribute('aria-expanded', 'false');
  nav.classList.remove('open');
}
menu.addEventListener('click', () => menu.setAttribute('aria-expanded', String(nav.classList.toggle('open'))));
nav.addEventListener('click', closeMenu);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) { closeMenu(); menu.focus(); }
});

const slides = [
  ['zahrady', 'Pohled ze zahrad', 'Vizualizace domu z jihozápadu s terasami a soukromými zahradami', 1700],
  ['pozemek', 'Dům v krajině', 'Vizualizace domu a zahrad z nadhledu'],
  ['hero', 'Pohled z ulice', 'Vizualizace vstupů do bytů a parkování před domem', 2000]
];
let slide = 0, heroUsed = false;
function showSlide(number) {
  slide = (number + slides.length) % slides.length;
  const [asset, title, alt, width] = slides[slide], image = byId('hero-img');
  if (width) image.srcset = 'assets/' + asset + '-800.webp 800w, assets/' + asset + '-1280.webp 1280w, assets/' + asset + '.webp ' + width + 'w';
  else image.removeAttribute('srcset');
  image.alt = alt;
  image.src = 'assets/' + asset + '.webp';
  byId('hero-caption').textContent = '0' + (slide + 1) + ' / 03　 ' + title;
}
byId('hprev').onclick = () => { heroUsed = true; showSlide(slide - 1); };
byId('hnext').onclick = () => { heroUsed = true; showSlide(slide + 1); };
function preferredHero(content) {
  const index = slides.findIndex(s => content?.hero === 'assets/' + s[0] + '.webp');
  if (index >= 0 && !heroUsed) showSlide(index);
}
document.addEventListener('na-vinici-obsah', event => preferredHero(event.detail));
preferredHero(window.naViniciObsah);

const lightbox = byId('photo-dialog');
const galleryButtons = [...document.querySelectorAll('[data-room]')];
let galleryPosition = -1;
function enlarge(button) {
  const image = button.querySelector('img');
  if (!image) return;
  byId('full-img').src = image.src;
  byId('full-img').alt = image.alt;
  galleryPosition = galleryButtons.indexOf(button);
  byId('dialog-gallery').hidden = galleryPosition < 0;
  byId('full-caption').textContent = image.alt;
  lightbox.classList.toggle('is-plan', image.id === 'floor-img');
  if (!lightbox.open) lightbox.showModal();
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-zoom]');
  if (button) enlarge(button);
});
function stepRoom(step) {
  enlarge(galleryButtons[(galleryPosition + step + galleryButtons.length) % galleryButtons.length]);
}
byId('light-prev').onclick = () => stepRoom(-1);
byId('light-next').onclick = () => stepRoom(1);
lightbox.addEventListener('keydown', event => {
  if (galleryPosition < 0) return;
  if (event.key === 'ArrowLeft') stepRoom(-1);
  if (event.key === 'ArrowRight') stepRoom(1);
});
lightbox.addEventListener('click', event => {
  if (event.target !== lightbox) return;
  const r = lightbox.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) lightbox.close();
});

const flats = {1: ['95,3', 115], 2: ['100,6', 82], 3: ['95,3', 169]};
const floors = {
  np: ['Vstup', 'a pokoje.', 'Z ulice vstoupíte do zádveří. Na tomto podlaží jsou tři pokoje a samostatné WC. Schodiště vede dolů do společného obytného prostoru.', 'vstupní podlaží'],
  pp: ['Život', 'u zahrady.', 'Obývací pokoj s jídelnou a kuchyní se otevírá na terasu. Na stejném podlaží je koupelna s vanou a WC a technická místnost.', 'zahradní podlaží']
};
const initialFlat = new URL(location.href).searchParams.get('byt');
let flat = ['1','2','3'].includes(initialFlat) ? Number(initialFlat) : 1;
let floor = 'np', legends, drawnGallery = 0;
function updateReserveLink() {
  const status = document.querySelector('[data-dostupnost="' + flat + '"]').dataset.stav;
  const closed = ['Rezervováno', 'Prodáno'].includes(status), link = byId('reserve-choice');
  link.href = closed ? '#kontakt' : 'rezervace/?byt=' + flat;
  link.textContent = closed ? 'Zeptat se makléře ↗' : 'Požádat o rezervaci ↗';
}
function drawLegend() {
  const items = legends?.[flat + '-' + floor];
  if (!items) return;
  byId('room-key').replaceChildren(...items.map(({cislo, nazev}) => {
    const li = document.createElement('li'), number = document.createElement('b');
    number.textContent = cislo;
    li.append(number, nazev);
    return li;
  }));
}
function drawGallery() {
  if (drawnGallery === flat) return;
  drawnGallery = flat;
  const label = flat === 3 ? 'Vizualizace z 3D modelu' : 'Vizualizace';
  byId('gallery-title').textContent = 'Interiér bytu ' + flat;
  galleryButtons.forEach(button => {
    const figure = button.closest('figure'), room = figure.querySelector('strong').textContent;
    const image = button.querySelector('img');
    image.alt = room + ' · Byt ' + flat + ' · ' + label;
    image.src = 'assets/interiery/byt-' + flat + '-' + button.dataset.room + '.webp';
    button.setAttribute('aria-label', 'Zvětšit obrázek · ' + image.alt);
    figure.querySelector('.vis-type').textContent = label;
  });
}
function drawFlat() {
  const f = floors[floor], label = 'Byt ' + flat;
  document.querySelectorAll('[data-flat]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.flat) === flat)));
  document.querySelectorAll('[data-pick]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.pick) === flat)));
  document.querySelectorAll('[data-floor]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.floor === floor)));
  byId('details-jump').replaceChildren('Prozkoumat ' + label + ' ', Object.assign(document.createElement('span'), {textContent:'↓'}));
  byId('detail-heading').textContent = label;
  byId('sheet-metrics').textContent = '4+kk · ' + flats[flat][0] + ' m² · zahrada ' + flats[flat][1] + ' m²';
  byId('detail-kicker').textContent = floor === 'np' ? '1. NP / od ulice' : '1. PP / do zahrady';
  byId('floor-title').replaceChildren(f[0] + ' ', Object.assign(document.createElement('em'), {textContent:f[1]}));
  byId('floor-copy').textContent = f[2];
  byId('flat-note').textContent = flat === 2 ? (floor === 'np' ? 'Největší pokoj má 15 m².' : 'Kuchyň má 9,1 m².') : (floor === 'np' ? 'Byty 1 a 3 mají zrcadlové dispozice.' : 'Obývací pokoj s jídelnou má 20,8 m², kuchyň 8,3 m².');
  byId('floor-img').src = 'assets/plany/byt-' + flat + '-' + floor + '.svg';
  byId('floor-img').alt = 'Půdorys bytu ' + flat + ' · ' + f[3] + '. Dle projektové dokumentace, orientační.';
  byId('technical-plan').href = 'assets/byt-' + flat + '-' + floor + '.webp';
  byId('tour-choice').href = 'prostor/prohlidka-' + flat + '/';
  byId('tour-choice').textContent = 'Projít ' + label + ' ve 3D ↗';
  drawGallery();
  drawLegend();
  updateReserveLink();
}
function pickFlat(number, level) {
  flat = Number(number);
  if (level) floor = level;
  drawFlat();
  const target = new URL(location.href);
  target.searchParams.set('byt', flat);
  target.hash = 'byty';
  history.replaceState(null, '', target);
}
document.addEventListener('na-vinici-byty', updateReserveLink);
document.querySelectorAll('[data-flat]').forEach(b => b.addEventListener('click', () => pickFlat(b.dataset.flat)));
document.querySelectorAll('[data-floor]').forEach(b => b.addEventListener('click', () => { floor = b.dataset.floor; drawFlat(); }));
document.querySelectorAll('[data-pick]').forEach(hit => {
  hit.addEventListener('click', () => pickFlat(hit.dataset.pick, hit.dataset.level));
  hit.addEventListener('keydown', event => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault(); pickFlat(hit.dataset.pick, hit.dataset.level);
    }
  });
});
drawFlat();
fetch('assets/plany/legenda.json').then(r => r.ok ? r.json() : Promise.reject()).then(data => {
  legends = data;
  drawLegend();
}).catch(() => { document.querySelector('.rooms h4').hidden = true; });

const animation = byId('roof-animation');
let view = 'dum', sequence = 0, stopTimer;
function stopAnimation() {
  clearTimeout(stopTimer);
  animation.hidden = true;
  animation.pause();
}
animation.addEventListener('ended', stopAnimation);
animation.addEventListener('error', stopAnimation);
document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
  if (view === button.dataset.view) return;
  view = button.dataset.view;
  const token = ++sequence, inside = view === 'podlazi';
  stopAnimation();
  const poster = byId('model-poster');
  poster.src = 'assets/vyber/' + view + '.webp';
  poster.alt = inside ? 'Rozložený model. Vlevo jsou obytné prostory u zahrad, vpravo pokoje vstupního podlaží.' : 'Model ze zahrad, zleva Byt 3, Byt 2 a Byt 1.';
  byId('model-key').textContent = inside ? 'Vlevo 1. PP · vpravo 1. NP' : 'Pohled ze zahrad';
  byId('inside-zones').style.display = inside ? '' : 'none';
  byId('outside-zones').style.display = inside ? 'none' : '';
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
  if (!inside || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!animation.hasAttribute('src')) animation.src = 'assets/vyber/otevreni.mp4';
  animation.currentTime = 0;
  animation.play().then(() => {
    if (token !== sequence || animation.ended) return;
    animation.hidden = false;
    stopTimer = setTimeout(stopAnimation, 3500);
  }).catch(() => {});
}));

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
