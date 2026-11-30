// A failed renderer or an interrupted module load must still lead into this apartment.
(() => {
  const app = document.getElementById('app');
  const link = document.getElementById('panorama-link');
  const target = new URL('../panorama/', location.href);
  const params = new URLSearchParams(location.search);
  target.searchParams.set('byt', link.dataset.flat);
  for (const key of ['start', 'zpet', 'podlazi']) {
    if (params.has(key)) target.searchParams.set(key, params.get(key));
  }
  link.href = target.href;
  function recover() { location.replace(target.href); }
  const failed = '.fdp-fatal, .fdp-loading-error:not([hidden])';
  const observer = new MutationObserver(records => {
    for (const record of records) {
      const nodes = record.type === 'attributes' ? [record.target] : record.addedNodes;
      for (const node of nodes) {
        if (node.nodeType === 1 && (node.matches(failed) || node.querySelector(failed))) {
          observer.disconnect();
          recover();
          return;
        }
      }
    }
  });
  observer.observe(app, {childList:true, subtree:true, attributes:true, attributeFilter:['hidden']});
  if (app.querySelector(failed)) recover();
  app.addEventListener('webglcontextlost', recover, true);
  // The module tag can fail before the renderer has a chance to display its error.
  document.getElementById('tour-engine').addEventListener('error', recover);
})();
