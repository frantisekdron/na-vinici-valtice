import { ApartmentViewer } from '../engine/index-DtVO_4_e.js?v=pudorys1';

const query = new URLSearchParams(location.search);
const flat = ['1','2','3'].includes(query.get('byt')) ? query.get('byt') : '1';
const level = query.get('podlazi') === 'pp' ? 'pp' : 'np';
const base = new URL('../prohlidka-' + flat + '/tours/demo/', location.href);
const root = document.getElementById('app');

async function openModel() {
  const response = await fetch(new URL('tour.json', base));
  if (!response.ok) throw Error('Model není dostupný');
  const {title, apartment, spawn, settings, lightmap} = await response.json();
  // Frame the interior only; keep the building, stairs and furnishing from the tour.
  apartment.rooms = apartment.rooms.filter(room => !['grass', 'paving'].includes(room.floor));
  const rooms = new Set(apartment.rooms.map(room => room.id));
  apartment.furnishing.items = apartment.furnishing.items.filter(item => rooms.has(item.roomId));
  apartment.railings = apartment.railings.filter(rail => rail.style !== 'fence');
  const manifest = {version:1, source:'demo', title, units:'m', apartment, spawn, settings, lightmap};
  const viewer = new ApartmentViewer(root, manifest, {baseUrl:base.href, ui:false, keyboardScope:'canvas'});
  addEventListener('pagehide', () => viewer.handle.destroy(), {once:true});
  await viewer.handle.ready;
  viewer.setMode('dollhouse', {cut:true});
  const number = apartment.levels.findIndex(item => item.id === '1' + level);
  viewer.selectLevel('dollhouse', number);
  viewer.handle.setFurnished(true);
  await viewer.handle.furnishingReady();
  const elevation = apartment.levels[number].elevation;
  const points = apartment.rooms.filter(room => room.level === '1' + level).flatMap(room => room.polygon);
  const xs = points.map(p => p[0]), zs = points.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const orbit = viewer.controllers.dollhouse;
  orbit.onWalkRequest = null;
  orbit.cancelTeleport();
  orbit.target.set((x0+x1)/2, elevation + .3, (z0+z1)/2);
  orbit.goal.copy(orbit.target);
  orbit.setExtent(Math.max(x1-x0,z1-z0));
  orbit.core.set(-.41, 1.08, Math.max(x1-x0, z1-z0) * 1.64);
  orbit.applyPose(0);
  viewer.renderer.clippingPlanes = [
    {normal: orbit.target.clone().set(0,1,0), constant: -elevation + .16},
    {normal: orbit.target.clone().set(0,-1,0), constant: elevation + 1.65}
  ];
  viewer.scene.background = null;
  viewer.renderer.setClearColor(0x26332a, 1);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.body.dataset.ready = 'true';
    parent.postMessage({type:'na-vinici-plan', state:'ready'}, location.origin);
  }));
}
openModel().catch(error => {
  console.error('3D půdorys:', error);
  document.body.dataset.ready = 'error';
  parent.postMessage({type:'na-vinici-plan', state:'error'}, location.origin);
});
