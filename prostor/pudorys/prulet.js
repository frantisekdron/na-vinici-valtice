// Positions in the tour manifest are floor coordinates. The camera ends at standing eye height.
export function interiorFlight(viewer, waypoint, elevation, cut) {
  const camera = viewer.camera;
  const walk = viewer.controllers.walk;
  const [x, , z] = waypoint.position;
  const eye = viewer.manifest.settings.eyeHeight ?? 1.65;
  const start = camera.position.clone();
  const end = start.clone().set(x, elevation + eye, z);
  const overhead = end.clone();
  overhead.y += 4.8;
  const entryRotation = camera.quaternion.clone();
  const rotation = camera.rotation.clone().set((waypoint.pitch ?? -2) * Math.PI/180, waypoint.yaw * Math.PI/180, 0, 'YXZ');
  const endRotation = entryRotation.clone().setFromEuler(rotation);
  const overheadRotation = entryRotation.clone().setFromEuler(rotation.clone().set(-1.30, rotation.y, 0, 'YXZ'));
  const fov = camera.fov;
  const blend = value => { const t = Math.min(1, Math.max(0, value)); return t*t*(3-2*t); };
  function sample(t) {
    const u = blend(t), v = 1-u;
    // A quadratic Bézier bends in over the room, then descends vertically through the open ceiling.
    camera.position.copy(start).multiplyScalar(v*v).addScaledVector(overhead,2*v*u).addScaledVector(end,u*u);
    camera.quaternion.slerpQuaternions(entryRotation, overheadRotation, blend(t/.60));
    camera.quaternion.slerp(endRotation, blend((t-.39)/.61));
    camera.fov = fov + (viewer.settings.fov - fov) * u;
    camera.updateProjectionMatrix();
    cut[1].constant = elevation + 1.65 + 2.65 * blend((t-.50)/.45);
  }
  function finish() {
    viewer.renderer.clippingPlanes = [];
    viewer.setMode('walk', {cut:true});
    walk.poseTo({x, y:elevation + eye, z, yawDeg:waypoint.yaw, pitchDeg:waypoint.pitch ?? -2},
      {animate:false, walk:true});
  }
  return {sample, finish};
}
