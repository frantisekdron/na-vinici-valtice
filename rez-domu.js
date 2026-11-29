// The motion and all thirteen stills follow the same camera in the project's 3D model.
(() => {
  const get = id => document.getElementById(id);
  const video = get('roof-animation');
  const poster = get('model-poster');
  const range = get('rez-progress');
  const play = get('rez-play');
  const dialog = get('house-dialog');
  const inlineHost = get('otevrit-dum');
  const layout = inlineHost.querySelector('.selector-layout');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const chapters = {dum: 0, strecha: 30, podlazi: 100};
  const buttons = Array.from(layout.querySelectorAll('[data-view]'));
  const labels = layout.querySelector('.plate-labels');
  const outsideZones = get('outside-zones');
  const insideZones = get('inside-zones');
  const key = get('model-key');
  const playLabel = get('play-label');
  const stills = Array.from({length: 13}, (_, i) =>
    'assets/vyber/rez/' + String(i).padStart(2, '0') + '.webp?v=60');
  const endpoints = ['assets/vyber/dum.webp?v=60', 'assets/vyber/podlazi.webp?v=60'];
  let progress = 0;
  let mode = 'paused';
  let generation = 0;
  let prepared;
  let objectUrl;
  let seekTarget = null;
  let sliderFrame = 0;

  function paintSlider(percent) {
    if (range.value !== String(percent)) range.value = percent;
    const fill = percent + '%';
    if (range.style.getPropertyValue('--opened') !== fill) range.style.setProperty('--opened', fill);
  }
  function followVideo() {
    if (mode !== 'playing') return;
    paintSlider(Math.min(99, Math.round(100 * video.currentTime / video.duration)));
    sliderFrame = requestAnimationFrame(followVideo);
  }

  function draw() {
    const outside = progress === 0, inside = progress === 100;
    const busy = mode === 'playing' || mode === 'loading';
    const percent = Math.round(progress);
    const status = mode === 'loading' ? 'Načítání animace…' :
      mode === 'error' ? 'Animaci se nepodařilo načíst. Můžete rovnou vybrat obě podlaží.' :
      outside ? 'Pohled ze zahrad' : inside ? 'Vyberte byt přímo v podlaží' :
      progress < 29 ? 'Střecha se zvedá' : progress < 65 ? 'Patra se oddělují' : 'Pohled do dispozic';
    if (video.hidden) {
      const src = outside ? endpoints[0] : inside ? endpoints[1] : stills[Math.round(progress * 12 / 100)];
      if (poster.getAttribute('src') !== src) poster.src = src;
      if (poster.alt !== status && !busy) poster.alt = status;
    }
    paintSlider(percent);
    range.setAttribute('aria-valuetext', percent + ' % · ' + status);
    if (key.textContent !== status) key.textContent = status;
    const label = mode === 'loading' ? 'Zrušit načítání' : mode === 'playing' ? 'Pozastavit' :
      mode === 'error' ? 'Zkusit znovu' : inside ? 'Přehrát znovu' : outside ? 'Otevřít dům' : 'Pokračovat';
    if (playLabel.textContent !== label) {
      playLabel.textContent = label;
      play.firstElementChild.textContent = busy ? 'Ⅱ' : inside || mode === 'error' ? '↺' : '▶';
    }
    outsideZones.style.display = outside && !busy ? '' : 'none';
    insideZones.style.display = inside && !busy ? '' : 'none';
    labels.hidden = !inside || busy;
    const active = outside ? 'dum' : inside ? 'podlazi' : progress >= 16 && progress <= 45 ? 'strecha' : '';
    for (const button of buttons) {
      const pressed = String(button.dataset.view === active);
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    }
  }

  // Download the short clip before playback so a slow connection cannot interrupt the opening.
  function prepare() {
    if (prepared) return prepared;
    prepared = (async () => {
      const mobile = matchMedia('(max-width: 680px)').matches;
      const url = 'assets/vyber/' + (mobile ? 'rez-60-mobil.mp4' : 'rez-60.mp4');
      const endPoster = new Image();
      endPoster.src = endpoints[1];
      endPoster.decode().catch(() => {});
      const response = await fetch(url);
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      if (!blob.size) throw new Error('Empty animation');
      objectUrl = URL.createObjectURL(blob);
      await new Promise((resolve, reject) => {
        const cleanup = () => {
          video.removeEventListener('loadeddata', loaded);
          video.removeEventListener('error', failed);
        };
        const loaded = () => { cleanup(); resolve(); };
        const failed = () => { cleanup(); reject(new Error('Video unavailable')); };
        video.addEventListener('loadeddata', loaded);
        video.addEventListener('error', failed);
        video.preload = 'auto';
        video.src = objectUrl;
        video.load();
      });
    })().catch(error => {
      prepared = undefined;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = undefined;
      throw error;
    });
    return prepared;
  }
  function warm() { prepare().catch(() => {}); }
  function pause() {
    ++generation;
    cancelAnimationFrame(sliderFrame);
    seekTarget = null;
    if (mode === 'playing' && !video.ended) progress = Math.min(99, 100 * video.currentTime / video.duration);
    video.pause();
    mode = 'paused';
    draw();
  }
  function applySeek() {
    if (mode !== 'paused' || seekTarget === null || video.readyState < 2 || video.seeking) return;
    if (Math.abs(video.currentTime - seekTarget) > 1 / 120) {
      video.currentTime = seekTarget;
    } else {
      video.hidden = false;
      seekTarget = null;
    }
  }
  video.addEventListener('seeked', applySeek);
  function selectPosition(value) {
    pause();
    progress = value;
    if (value === 0 || value === 100) video.hidden = true;
    else {
      const token = generation;
      prepare().then(() => {
        if (generation !== token) return;
        seekTarget = value * video.duration / 100;
        applySeek();
      }).catch(() => {});
    }
    draw();
  }
  async function start() {
    pause();
    if (progress >= 100) selectPosition(0);
    const token = generation;
    mode = 'loading';
    draw();
    try {
      await prepare();
      if (generation !== token) return;
      video.currentTime = progress * video.duration / 100;
      video.hidden = false;
      await video.play();
      if (generation !== token) return;
      mode = 'playing';
      draw();
      followVideo();
    } catch {
      if (generation !== token) return;
      mode = 'error';
      video.hidden = true;
      draw();
    }
  }
  video.addEventListener('timeupdate', () => {
    if (mode !== 'playing' || video.ended) return;
    progress = Math.min(99, 100 * video.currentTime / video.duration);
    draw();
  });
  video.addEventListener('ended', () => {
    if (mode === 'playing') selectPosition(100);
  });
  play.addEventListener('click', () => mode === 'playing' || mode === 'loading' ? pause() : start());
  range.addEventListener('input', () => selectPosition(Number(range.value)));
  buttons.forEach(button => button.addEventListener('click', () => selectPosition(chapters[button.dataset.view])));
  document.querySelectorAll('[data-open-house], #rez-play, #rez-progress').forEach(control => {
    control.addEventListener('pointerenter', () => { if (!reduced.matches) warm(); }, {once:true});
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (mode === 'loading' || mode === 'playing')) pause();
  });

  const frame = get('model-frame');
  const flatStage = get('flat-stage');
  const flatControls = get('flat-controls');
  const houseControls = layout.querySelector('.cutaway-control');
  const mount = get('orbit-mount');
  const orbitButton = get('orbit-start');
  const back = get('back-to-house');
  let selection;
  let opener;
  let revision = 0;
  let transitions = [];
  let orbitTimeout;

  let flightRequest;
  let flight;
  let flightUrl;

  function stopFlight() {
    flightRequest?.abort();
    flightRequest = null;
    if (flight) {
      flight.pause();
      flight.remove();
      flight.removeAttribute('src');
      flight.load();
      flight = null;
    }
    if (flightUrl) URL.revokeObjectURL(flightUrl);
    flightUrl = null;
  }
  async function loadFlight(src) {
    const controller = new AbortController();
    flightRequest = controller;
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(src, {signal:controller.signal});
      if (!response.ok) return null;
      const blob = await response.blob();
      if (controller.signal.aborted) return null;
      const clip = document.createElement('video');
      flight = clip;
      clip.muted = clip.playsInline = true;
      clip.preload = 'auto';
      clip.id = 'flat-flight';
      clip.setAttribute('aria-hidden','true');
      flightUrl = URL.createObjectURL(blob);
      await new Promise((resolve, reject) => {
        const done = event => {
          clip.removeEventListener('loadeddata', done);
          clip.removeEventListener('error', done);
          controller.signal.removeEventListener('abort', done);
          if (event.type === 'loadeddata') resolve();
          else reject(new Error('Flight unavailable'));
        };
        clip.addEventListener('loadeddata', done);
        clip.addEventListener('error', done);
        controller.signal.addEventListener('abort', done);
        clip.src = flightUrl;
        clip.load();
      });
      return clip;
    } catch {
      if (flightRequest === controller) stopFlight();
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }
  function stopTransitions() {
    for (const animation of transitions) animation.cancel();
    transitions = [];
  }
  function stopOrbit() {
    clearTimeout(orbitTimeout);
    mount.replaceChildren();
    orbitButton.hidden = false;
    orbitButton.disabled = false;
    get('orbit-status').textContent = '';
  }
  function restoreHouse(focus = false) {
    ++revision;
    stopTransitions();
    stopFlight();
    stopOrbit();
    if (!selection) return;
    selection = null;
    flatStage.hidden = flatControls.hidden = true;
    houseControls.hidden = false;
    layout.querySelector('.model-zones').style.visibility = '';
    draw();
    if (focus) {
      const target = opener?.getClientRects().length ? opener : buttons[2];
      target.focus({preventScroll:true});
    }
  }
  async function showFlat({flat, floor, source}) {
    const token = ++revision;
    const wasOpen = !flatStage.hidden;
    const fromModel = source?.matches('[data-pick]');
    if (fromModel || source?.matches('[data-flat]')) opener = source;
    pause();
    stopTransitions();
    stopFlight();
    stopOrbit();
    selection = {flat, floor};
    const title = 'Byt ' + flat + ' · 3D půdorys';
    const description = title + ', ' + (floor === 'pp' ? 'zahradní podlaží' : 'vstupní podlaží');
    get('flat-plan-name').textContent = title;
    for (const button of flatControls.querySelectorAll('[data-plan-level]')) {
      button.setAttribute('aria-pressed', String(button.dataset.planLevel === floor));
    }
    flatControls.hidden = false;
    houseControls.hidden = true;
    const zones = layout.querySelector('.model-zones');
    zones.style.visibility = 'hidden';
    labels.hidden = true;
    if (fromModel) back.focus({preventScroll:true});
    if (source?.matches('[data-flat]') && frame.getBoundingClientRect().bottom < 90)
      frame.scrollIntoView({behavior:reduced.matches ? 'instant' : 'smooth', block:'center'});
    const image = new Image();
    image.alt = description;
    const asset = 'assets/vyber/byty/byt-' + flat + '-' + floor;
    image.src = asset + '.webp';
    const pendingClip = reduced.matches ? null : loadFlight(asset + '.mp4');
    orbitButton.disabled = true;
    get('orbit-status').textContent = 'Načítání půdorysu…';
    try {
      await image.decode();
    } catch {
      if (token === revision) {
        stopFlight();
        orbitButton.disabled = false;
        flatStage.hidden = true;
        get('orbit-status').textContent = 'Náhled se nepodařilo načíst. Otevřete otočný model.';
      }
      return;
    }
    if (token !== revision) return;
    const clip = await pendingClip;
    if (token !== revision) return;
    orbitButton.disabled = false;
    const previous = get('flat-preview');
    image.id = previous.id;
    previous.replaceWith(image);
    flatStage.hidden = false;
    get('orbit-status').textContent = '';
    if (clip) {
      image.after(clip);
      const endFlight = () => { if (flight === clip) stopFlight(); };
      clip.addEventListener('ended', endFlight, {once:true});
      clip.play().catch(endFlight);
    }
    if (reduced.matches) return;
    // Fly from the centre of the selected polygon to the framed apartment.
    const hit = fromModel ? source : (progress === 0 ? outsideZones : insideZones)
      .querySelector('[data-pick="' + flat + '"]' + (progress === 0 ? '' : '[data-level="' + floor + '"]'));
    const area = hit?.querySelector('polygon')?.getBBox();
    const x = area ? (area.x + area.width / 2) / 960 : .5;
    const y = area ? (area.y + area.height / 2) / 540 : .5;
    const easing = 'cubic-bezier(.22,.72,.2,1)';
    if (!wasOpen) {
      const distance = 1.55;
      const outgoing = video.hidden ? poster : video;
      transitions.push(outgoing.animate([{transform:'none'}, {
        transform:'translate(' + ((.5-x)*100) + '%, ' + ((.5-y)*100) + '%) scale(' + distance + ')',
        transformOrigin:(x*100) + '% ' + (y*100) + '%'}], {duration:720,easing}));
    }
    transitions.push(flatStage.animate([{opacity:0, transform:wasOpen ? 'translateY(5px)' : 'scale(.88)'},
      {opacity:1, transform:'none'}], {duration:wasOpen?280:680, delay:wasOpen?0:100, fill:'backwards',easing}));
  }
  orbitButton.addEventListener('click', () => {
    if (!selection) return;
    const {flat, floor} = selection;
    stopFlight();
    stopOrbit();
    flatStage.hidden = false;
    const embed = document.createElement('iframe');
    embed.title = 'Otočný 3D půdorys bytu ' + flat + ', 1. ' + floor.toUpperCase();
    embed.src = 'prostor/pudorys/?byt=' + flat + '&podlazi=' + floor + '&uvod=0&zarizeni=1';
    mount.append(embed);
    get('orbit-status').textContent = 'Načítání otočného modelu…';
    orbitButton.disabled = true;
    orbitTimeout = setTimeout(orbitError, 45000);
  });
  function orbitError() {
    stopOrbit();
    get('orbit-status').textContent = 'Otočný model se nepodařilo spustit. Můžete to zkusit znovu.';
  }
  window.addEventListener('message', event => {
    const embed = mount.firstElementChild;
    if (!embed || event.source !== embed.contentWindow || event.origin !== location.origin ||
        event.data?.type !== 'na-vinici-plan') return;
    if (event.data.state !== 'ready') { orbitError(); return; }
    clearTimeout(orbitTimeout);
    embed.classList.add('ready');
    orbitButton.hidden = true;
    get('orbit-status').textContent = 'Tahem otáčíte model. Kolečkem nebo dvěma prsty jej přiblížíte.';
    embed.focus({preventScroll:true});
  });
  back.addEventListener('click', () => {
    selectPosition(100);
    restoreHouse(true);
  });
  flatControls.querySelectorAll('[data-plan-level]').forEach(button => button.addEventListener('click', () => {
    if (selection && selection.floor !== button.dataset.planLevel)
      pickFlat(selection.flat, button.dataset.planLevel, button);
  }));
  document.addEventListener('na-vinici-vyber', event => showFlat(event.detail));
  document.addEventListener('na-vinici-zmena-pudorysu', () => restoreHouse());

  function openTheatre(playFromStart) {
    if (dialog.open) return;
    pause();
    if (playFromStart) restoreHouse();
    else if (mount.firstChild) stopOrbit();
    get('house-stage').append(layout);
    dialog.showModal();
    dialog.scrollTop = 0;
    if (playFromStart) {
      selectPosition(reduced.matches ? 100 : 0);
      if (!reduced.matches) start();
    }
  }
  function restoreInline() {
    if (dialog.open) return;
    pause();
    restoreHouse();
    inlineHost.append(layout);
    if (location.hash === '#otevrit-dum') history.replaceState(null, '', location.pathname + location.search + '#byty');
  }
  get('rez-enlarge').addEventListener('click', () => openTheatre(false));
  get('close-house').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', restoreInline);
  get('details-jump').addEventListener('click', event => {
    if (!dialog.open) return;
    event.preventDefault();
    dialog.addEventListener('close', () => {
      const detail = get('detail');
      detail.tabIndex = -1;
      detail.focus({preventScroll:true});
      detail.scrollIntoView({behavior:'instant', block:'start'});
      history.replaceState(null, '', location.pathname + location.search + '#detail');
    }, {once:true});
    dialog.close();
  });
  document.querySelectorAll('[data-open-house]').forEach(el => el.addEventListener('click', event => {
    event.preventDefault();
    openTheatre(true);
  }));
  if (location.hash === '#pudorys-3d') {
    const params = new URLSearchParams(location.search);
    const unit = ['1','2','3'].includes(params.get('byt')) ? params.get('byt') : '1';
    const level = params.get('podlazi') === 'pp' ? 'pp' : 'np';
    openTheatre(false);
    selectPosition(100);
    const hit = insideZones.querySelector('[data-pick="' + unit + '"][data-level="' + level + '"]');
    pickFlat(unit, level, hit);
  } else if (location.hash === '#otevrit-dum') openTheatre(true);
  else draw();
})();
