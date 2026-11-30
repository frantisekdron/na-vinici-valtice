const params = new URLSearchParams(location.search);
const flat = ['1','2','3'].includes(params.get('byt')) ? params.get('byt') : '1';
const level = params.get('podlazi');
const embedded = window.parent !== window;
const roomNames = {
  vstup:'Zádveří', 'pokoj-10':'Pokoj u ulice', 'pokoj-12':'Pokoj u zahrady',
  'pokoj-13':'Pokoj s nikou', 'pokoj-15':'Pokoj s nikou', schodiste:'Schodiště',
  hala:'Hala', koupelna:'Koupelna', kuchyn:'Kuchyň', jidelna:'Jídelna', obyvak:'Obývací pokoj', terasa:'Terasa'
};
const scene = document.getElementById('scene');
const world = document.getElementById('world');
const room = document.getElementById('room');
const status = document.getElementById('status');
const back = document.getElementById('back');
const site = new URL('../../', location.href);
const title = 'Byt ' + flat + ' · prohlídka 360°';
document.title = document.getElementById('title').textContent = title;
back.href = site.href + '?byt=' + flat + '#otevrit-dum';
try {
  const target = new URL(params.get('zpet') || back.href, location.href);
  if (target.origin === site.origin && target.pathname.startsWith(site.pathname)) back.href = target.href;
} catch {}
back.hidden = embedded;
let yaw = 0, pitch = 0, distance = 1, revision = 0;
function draw() {
  pitch = Math.max(-85, Math.min(85, pitch));
  world.style.transform = 'translateZ(' + distance + 'px) rotateX(' + pitch + 'deg) rotateY(' + yaw + 'deg)';
}
function resize() {
  distance = Math.max(scene.clientHeight * .72, scene.clientWidth * .37);
  scene.style.perspective = distance + 'px';
  draw();
}
window.addEventListener('resize', resize);
resize();
let pointer;
scene.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0) return;
  pointer = {id:e.pointerId, x:e.clientX, y:e.clientY};
  scene.setPointerCapture(e.pointerId);
});
scene.addEventListener('pointermove', e => {
  if (pointer?.id !== e.pointerId) return;
  yaw -= (e.clientX-pointer.x) * 60/distance;
  pitch += (e.clientY-pointer.y) * 60/distance;
  pointer.x = e.clientX; pointer.y = e.clientY;
  draw();
});
scene.addEventListener('lostpointercapture', () => { pointer = null; });
scene.addEventListener('keydown', e => {
  const step = {ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,8],ArrowDown:[0,-8]}[e.key];
  if (!step) return;
  e.preventDefault(); yaw += step[0]; pitch += step[1]; draw();
});
function notify(state) {
  if (embedded) parent.postMessage({type:'na-vinici-plan',state}, location.origin);
}
async function init() {
  const response = await fetch('rooms.json');
  if (!response.ok) throw new Error();
  const places = (await response.json())[flat].filter(p => !embedded || !level || p.floor === level);
  for (const p of places) room.add(new Option(roomNames[p.id] + (embedded ? '' : ' · 1. ' + p.floor.toUpperCase()), p.id));
  async function select(id) {
    const place = places.find(p => p.id === id) || places[0];
    const token = ++revision;
    const img = new Image();
    img.src = flat + '-' + place.id + '.webp';
    room.value = place.id;
    status.textContent = 'Načítání místnosti…';
    try {
      await img.decode();
      if (revision !== token) return;
      for (const face of world.children) face.style.backgroundImage = 'url("' + img.src + '")';
      yaw = -place.yaw; pitch = 0; draw();
      status.textContent = '';
      document.body.dataset.room = place.id;
      notify('panorama');
    } catch {
      if (revision === token) status.textContent = 'Pohled se nepodařilo načíst. Vyberte jiné místo.';
    }
  }
  function step(n) { select(places[(room.selectedIndex+n+places.length)%places.length].id); }
  room.addEventListener('change', () => select(room.value));
  document.getElementById('prev').onclick = () => step(-1);
  document.getElementById('next').onclick = () => step(1);
  await select(params.get('start') || (level === 'np' ? 'pokoj-12' : 'obyvak'));
}
init().catch(() => { status.textContent = 'Prohlídku se nepodařilo načíst. Obnovte stránku.'; });
