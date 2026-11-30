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
  if (!content || heroUsed) return;
  const preferred = slides.findIndex(s => content.hero === 'assets/' + s[0] + '.webp');
  const index = preferred < 0 ? 0 : preferred;
  if (slide !== index) showSlide(index);
}
document.addEventListener('na-vinici-obsah', event => preferredHero(event.detail));
preferredHero(window.naViniciObsah);

const lightbox = byId('photo-dialog');
const galleryButtons = [...document.querySelectorAll('[data-room]')];
const roomChoices = [...byId('room-choices').querySelectorAll('button')];
let frontRoom = 0;
function selectRoom(index) {
  frontRoom = (index + galleryButtons.length) % galleryButtons.length;
  galleryButtons.forEach((button, i) => {
    const slot = (i - frontRoom + galleryButtons.length) % galleryButtons.length;
    button.closest('figure').dataset.slot = slot;
    button.setAttribute('aria-label', (slot ? 'Zobrazit' : 'Zvětšit') + ' · ' + button.querySelector('img').alt);
    roomChoices[i].setAttribute('aria-pressed', String(!slot));
  });
}
roomChoices.forEach((choice, index) => choice.addEventListener('click', () => selectRoom(index)));
byId('gallery').addEventListener('keydown', event => {
  if (!event.target.closest('[data-room], #room-choices button')) return;
  const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
  if (!step) return;
  event.preventDefault();
  selectRoom(frontRoom + step);
  const controls = event.target.closest('#room-choices') ? roomChoices : galleryButtons;
  controls[frontRoom].focus({preventScroll:true});
});
let galleryPosition = -1;
function enlarge(button) {
  const image = button.dataset.zoomTarget ? byId(button.dataset.zoomTarget) : button.querySelector('img');
  if (!image) return;
  byId('full-img').src = image.src;
  byId('full-img').alt = image.alt;
  galleryPosition = galleryButtons.indexOf(button);
  lightbox.classList.toggle('is-room', galleryPosition >= 0);
  if (galleryPosition >= 0) selectRoom(galleryPosition);
  byId('dialog-gallery').hidden = galleryPosition < 0;
  byId('full-caption').textContent = image.alt;
  lightbox.classList.toggle('is-plan', image.id === 'floor-img');
  if (!lightbox.open) lightbox.showModal();
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-zoom]');
  if (!button) return;
  const room = galleryButtons.indexOf(button);
  if (room >= 0 && room !== frontRoom) selectRoom(room);
  else enlarge(button);
});
function stepRoom(step) {
  enlarge(galleryButtons[(galleryPosition + step + galleryButtons.length) % galleryButtons.length]);
}
byId('light-prev').onclick = () => stepRoom(-1);
byId('light-next').onclick = () => stepRoom(1);
lightbox.addEventListener('close', () => {
  if (galleryPosition >= 0) galleryButtons[frontRoom].focus({preventScroll:true});
});
function swipeRooms(surface, advance) {
  let start;
  surface.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  surface.addEventListener('touchcancel', () => { start = null; });
  surface.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    if (advance(dx < 0 ? 1 : -1)) event.preventDefault();
  }, {passive:false});
}
swipeRooms(byId('room-deck'), step => { selectRoom(frontRoom + step); return true; });
swipeRooms(byId('full-img'), step => {
  if (galleryPosition < 0) return false;
  stepRoom(step);
  return true;
});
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
const initialSelection = new URLSearchParams(location.search);
const initialFlat = initialSelection.get('byt');
let flat = ['1','2','3'].includes(initialFlat) ? Number(initialFlat) : 1;
let floor = initialSelection.get('podlazi') === 'pp' ? 'pp' : 'np';
let legends, drawnGallery = 0;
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
  byId('room-visual-label').textContent = label;
  galleryButtons.forEach((button, index) => {
    const room = roomChoices[index].textContent;
    const image = button.querySelector('img');
    image.alt = room + ' · Byt ' + flat + ' · ' + label;
    const name = 'byt-' + flat + '-' + button.dataset.room + '.webp';
    const original = 'assets/interiery/' + name;
    image.srcset = 'assets/nahledy/' + name + ' 640w, ' + original + (flat === 3 ? ' 960w' : ' 1600w');
    image.src = original;
  });
  selectRoom(0);
}
function drawFlat() {
  const f = floors[floor], label = 'Byt ' + flat;
  document.querySelectorAll('[data-flat]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.flat) === flat)));
  document.querySelectorAll('[data-pick]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.pick) === flat)));
  document.querySelectorAll('[data-floor]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.floor === floor)));
  byId('details-jump').replaceChildren('Půdorys bytu ' + flat + ' · ' + (floor === 'np' ? '1. NP ' : '1. PP '), Object.assign(document.createElement('span'), {textContent:'↓'}));
  byId('detail-heading').textContent = label;
  byId('sheet-metrics').textContent = '4+kk · ' + flats[flat][0] + ' m² · zahrada ' + flats[flat][1] + ' m²';
  byId('detail-kicker').textContent = floor === 'np' ? '1. NP / od ulice' : '1. PP / do zahrady';
  byId('floor-title').replaceChildren(f[0] + ' ', Object.assign(document.createElement('em'), {textContent:f[1]}));
  byId('floor-copy').textContent = f[2];
  byId('flat-note').textContent = flat === 2 ? (floor === 'np' ? 'Největší pokoj má 15 m².' : 'Kuchyň má 9,1 m².') : (floor === 'np' ? 'Byty 1 a 3 mají zrcadlové dispozice.' : 'Obývací pokoj s jídelnou má 20,8 m², kuchyň 8,3 m².');
  byId('floor-img').src = 'assets/plany/byt-' + flat + '-' + floor + '.svg';
  byId('floor-img').alt = 'Půdorys bytu ' + flat + ' · ' + f[3] + '. Dle projektové dokumentace, orientační.';
  byId('technical-plan').href = 'assets/byt-' + flat + '-' + floor + '.webp';
  byId('tour-choice').href = 'prostor/prohlidka-' + flat + '/?start=' + (floor === 'pp' ? 'obyvak' : 'pokoj-12');
  byId('tour-choice').textContent = 'Vstoupit do ' + (floor === 'pp' ? 'zahradního' : 'vstupního') + ' podlaží →';
  byId('model-tour-link').href = byId('tour-choice').href;
  byId('model-tour-link').textContent = 'Plná 3D prohlídka bytu ' + flat + ' ↗';
  drawGallery();
  drawLegend();
  updateReserveLink();
}
function rememberSelection(anchor) {
  const target = new URL(location.href);
  target.searchParams.set('byt', flat);
  if (floor === 'pp') target.searchParams.set('podlazi', 'pp');
  else target.searchParams.delete('podlazi');
  target.hash = anchor;
  history.replaceState(null, '', target);
}
function pickFlat(number, level, source) {
  flat = Number(number);
  if (level) floor = level;
  drawFlat();
  rememberSelection('byty');
  document.dispatchEvent(new CustomEvent('na-vinici-vyber', {detail:{flat, floor, source}}));
}
document.addEventListener('na-vinici-byty', updateReserveLink);
document.querySelectorAll('[data-flat]').forEach(b => b.addEventListener('click', () => pickFlat(b.dataset.flat, null, b)));
document.querySelectorAll('[data-floor]').forEach(b => b.addEventListener('click', () => { floor = b.dataset.floor; drawFlat(); rememberSelection('detail'); document.dispatchEvent(new Event('na-vinici-zmena-pudorysu')); }));
document.querySelectorAll('[data-pick]').forEach(hit => {
  hit.addEventListener('click', () => pickFlat(hit.dataset.pick, hit.dataset.level, hit));
  hit.addEventListener('keydown', event => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault(); pickFlat(hit.dataset.pick, hit.dataset.level, hit);
    }
  });
});
drawFlat();
fetch('assets/plany/legenda.json').then(r => r.ok ? r.json() : Promise.reject()).then(data => {
  legends = data;
  drawLegend();
}).catch(() => { document.querySelector('.rooms h4').hidden = true; });

const poi=byId('poi'),map=byId('area-map'),mapButton=byId('show-map');
let start, places, mapLoaded=false;
function showPlace() {
 const place=places?.[Number(poi.value)];if(!place)return;
 byId('walk-time').textContent=place.pesky_min+' min';byId('drive-time').textContent=place.autem_min+' min';
 const end=[place.lat,place.lon];
 const coordinates=encodeURIComponent(start.join(',')+';'+end.join(','));
 byId('route').href='https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route='+coordinates;
 byId('drive-route').href='https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route='+coordinates;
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
 mapLoaded=true;map.hidden=false;mapButton.hidden=true;
 if (places) showPlace(); else map.src=map.dataset.src;
});

const filmPlayer = byId('film-video');
if ('IntersectionObserver' in window) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let inView = false;
  let mayAutoplay = true;
  function syncFilmPlayback() {
    if (document.hidden || !inView) {
      if (!filmPlayer.paused && !filmPlayer.ended) {
        mayAutoplay = true;
        filmPlayer.pause();
      }
    } else if (mayAutoplay && filmPlayer.paused && !filmPlayer.ended && !reducedMotion.matches) {
      mayAutoplay = false;
      filmPlayer.play().catch(() => {}); // Native controls remain available when autoplay is blocked.
    }
  }
  filmPlayer.addEventListener('play', () => { mayAutoplay = false; });
  const filmObserver = new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1];
    inView = entry.intersectionRatio >= .25;
    syncFilmPlayback();
  }, {threshold: [0, .25]});
  filmObserver.observe(filmPlayer);
  document.addEventListener('visibilitychange', syncFilmPlayback);
}
