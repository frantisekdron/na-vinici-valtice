import { ApartmentViewer } from '../engine/index-DtVO_4_e.js?v=pudorys1';

import { interiorFlight } from './prulet.js?v=1';

const query = new URLSearchParams(location.search);
const flat = ['1','2','3'].includes(query.get('byt')) ? query.get('byt') : '1';
const level = query.get('podlazi') === 'pp' ? 'pp' : 'np';
const base = new URL('../prohlidka-' + flat + '/tours/demo/', location.href);
const root = document.getElementById('app');

async function openModel() {
  const response = await fetch(new URL('tour.json', base));
  if (!response.ok) throw Error('Model není dostupný');
  const {title, apartment, spawn, settings, waypoints, lightmap} = await response.json();
  // Frame the interior only; keep the building, stairs and furnishing from the tour.
  apartment.rooms = apartment.rooms.filter(room => !['grass', 'paving'].includes(room.floor));
  const rooms = new Set(apartment.rooms.map(room => room.id));
  apartment.furnishing.items = apartment.furnishing.items.filter(item => rooms.has(item.roomId));
  apartment.railings = apartment.railings.filter(rail => rail.style !== 'fence');
  const manifest = {version:1, source:'demo', title, units:'m', apartment, spawn, settings, lightmap};
  const viewer = new ApartmentViewer(root, manifest, {baseUrl:base.href, ui:false, keyboardScope:'window'});
  addEventListener('pagehide', () => viewer.handle.destroy(), {once:true});
  viewer.canvas.addEventListener('webglcontextlost', () => {
    parent.postMessage({type:'na-vinici-plan', state:'error'}, location.origin);
  }, {once:true});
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
  const candidates = waypoints.filter(point => Math.abs(point.position[1] - elevation) < .1 && point.id !== 'terasa');
  const destination = candidates.find(point => point.id === (level === 'pp' ? 'obyvak' : 'pokoj-12'));
  orbit.cancelTeleport();
  orbit.target.set((x0+x1)/2, elevation + .3, (z0+z1)/2);
  orbit.goal.copy(orbit.target);
  orbit.setExtent(Math.max(x1-x0,z1-z0));
  orbit.core.set(-.41, 1.08, Math.max(x1-x0, z1-z0) * 1.64);
  orbit.applyPose(0);
  const cut = viewer.renderer.clippingPlanes = [
    {normal: orbit.target.clone().set(0,1,0), constant: -elevation + .16},
    {normal: orbit.target.clone().set(0,-1,0), constant: elevation + 1.65}
  ];
  viewer.scene.background = null;
  viewer.renderer.setClearColor(0x26332a, 1);
  const notify = state => {
    document.body.dataset.view = state;
    parent.postMessage({type:'na-vinici-plan', state}, location.origin);
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function enter(point = destination, immediate = false) {
    if (!point || viewer.mode !== 'dollhouse' || document.body.dataset.view === 'flying') return;
    const path = interiorFlight(viewer, point, elevation, cut);
    const update = orbit.update;
    const arrive = () => {
      orbit.update = update;
      if (!immediate && !reduced.matches) {
        // At eye level the walk model restores ceilings and the view outside the windows.
        // Blend those surfaces at the final camera pose.
        path.sample(1);
        viewer.renderer.render(viewer.scene, viewer.camera);
        const cover = document.createElement('canvas');
        cover.className = 'arrival-cover';
        cover.width = viewer.canvas.width;
        cover.height = viewer.canvas.height;
        const context = cover.getContext('2d');
        if (context) {
          context.drawImage(viewer.canvas,0,0);
          root.append(cover);
          cover.animate([{opacity:1},{opacity:0}], {duration:260}).finished.finally(() => cover.remove());
        }
      }
      path.finish();
      notify('inside');
    };
    if (immediate || reduced.matches) { arrive(); return; }
    notify('flying');
    const start = performance.now();
    orbit.update = () => {
      const t = Math.min(1,(performance.now()-start)/1850);
      path.sample(t);
      if (t === 1) arrive();
    };
  }
  const roomsOnFloor = apartment.rooms.filter(room => room.level === '1' + level);
  function clickedRoom(x,z) {
    return roomsOnFloor.find(({polygon}) => {
      let inside = false;
      for (let i=0, j=polygon.length-1; i<polygon.length; j=i++) {
        const [ax,az] = polygon[i], [bx,bz] = polygon[j];
        if ((az>z) !== (bz>z) && x < (bx-ax)*(z-az)/(bz-az)+ax) inside = !inside;
      }
      return inside;
    });
  }
  function enterAt(x,z) {
    const room = clickedRoom(x,z);
    if (!room) return;
    const point = candidates.find(item => item.roomId === room.id);
    if (point) { enter(point); return; }
    const spot = viewer.resolveSpot(x,z,room,number);
    if (spot) enter({position:[spot[0],elevation,spot[1]],yaw:orbit.camera.rotation.y*180/Math.PI,pitch:-3});
  }
  // Project taps onto this floor even when a piece of furniture covers the floor mesh.
  let down;
  viewer.canvas.addEventListener('pointerdown', ev => {
    down = ev.isPrimary && ev.button === 0 ? {id:ev.pointerId,x:ev.clientX,y:ev.clientY} : null;
  });
  viewer.canvas.addEventListener('pointercancel', () => { down = null; });
  viewer.canvas.addEventListener('pointerup', ev => {
    if (!down || down.id !== ev.pointerId) return;
    const distance = Math.hypot(ev.clientX-down.x,ev.clientY-down.y);
    down = null;
    if (distance > 7 || document.body.dataset.view !== 'ready') return;
    const rect = viewer.canvas.getBoundingClientRect();
    const ndc = orbit.ndc.set(2*(ev.clientX-rect.left)/rect.width-1,1-2*(ev.clientY-rect.top)/rect.height);
    orbit.rc.setFromCamera(ndc,viewer.camera);
    const {origin,direction} = orbit.rc.ray;
    const t = (elevation-origin.y)/direction.y;
    if (t>0) enterAt(origin.x+t*direction.x,origin.z+t*direction.z);
  });
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== parent || event.data?.type !== 'na-vinici-enter') return;
    enter(destination, event.data.immediate === true);
  });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.body.dataset.ready = 'true';
    notify('ready');
  }));
}
openModel().catch(error => {
  console.error('3D půdorys:', error);
  document.body.dataset.ready = 'error';
  parent.postMessage({type:'na-vinici-plan', state:'error'}, location.origin);
});
