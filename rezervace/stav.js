(() => {
  const url = 'https://na-vinici-verejny-formular.frantisekdron.chatgpt.site/api/verejne';
  const original = new Map();
  let running = false;
  async function refresh() {
    if (running || document.hidden) return;
    running = true;
    try {
      const response = await fetch(url, {credentials:'omit', cache:'no-store', signal:AbortSignal.timeout(12000)});
      if (!response.ok) throw new Error();
      const {units, content} = await response.json();
      if (!Array.isArray(units) || units.length !== 3) throw new Error();
      document.querySelectorAll('[data-dostupnost]').forEach(el => {
        const flat = units.find(u => String(u.id) === el.dataset.dostupnost);
        if (flat) {el.textContent = flat.status;el.dataset.stav = flat.status;}
      });
      document.querySelectorAll('[data-obsah]').forEach(el => {
        if (!original.has(el)) original.set(el,el.textContent);
        const value = content?.[el.dataset.obsah] || original.get(el);
        if (value!==el.textContent) el.textContent = value;
      });
      window.naViniciObsah = content || {};
      document.dispatchEvent(new CustomEvent('na-vinici-obsah',{detail:window.naViniciObsah}));
      document.dispatchEvent(new CustomEvent('na-vinici-byty',{detail:units}));
    } catch {
      document.querySelectorAll('[data-dostupnost]').forEach(el => {
        el.textContent='Ověřit u makléře';delete el.dataset.stav;
      });
    } finally { running = false; }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',refresh,{once:true});
  else refresh();
  addEventListener('online', refresh);
  document.addEventListener('visibilitychange', refresh);
  setInterval(refresh,60000);
})();
