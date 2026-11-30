(() => {
  const get = id => document.getElementById(id);
  const video = get('roof-animation');
  const poster = get('model-poster');
  const trigger = get('open-cutaway');
  const dialog = get('house-dialog');
  const inlineHost = get('otevrit-dum');
  const layout = inlineHost.querySelector('.selector-layout');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motionChoice = get('house-motion');
  let motionRequested = false;
  function reduceMotion() { return reduced.matches && !motionRequested; }
  const labels = layout.querySelector('.plate-labels');
  const insideZones = get('inside-zones');
  const key = get('model-key');
  const closedPoster = 'assets/vyber/dum.webp?v=60';
  const openPoster = 'assets/vyber/podlazi.webp?v=60';
  let state = 'closed';
  let generation = 0;
  const exteriorBack = get('house-exterior');
  const clips = new Map();
  let motionOpens = true;
  let pendingFlat = null;
  let motionTimeout;

  function modelSources(src) {
    const stem = src.split('.webp')[0];
    return stem + '-640.webp 640w, ' + stem + '-960.webp 960w, ' + src + ' 1440w';
  }
  function draw() {
    motionChoice.hidden = !reduceMotion() || Boolean(selection) || state !== 'closed';
    const open = state === 'open';
    const loading = state === 'loading';
    const picking = open && !selection;
    trigger.hidden = Boolean(selection) || open || state === 'playing';
    trigger.setAttribute('aria-disabled', String(state !== 'closed'));
    trigger.firstElementChild.textContent = loading ? 'Načítání…' : 'Otevřít dům ↗';
    video.hidden = state !== 'playing';
    exteriorBack.hidden = !(open || selection) || state === 'playing';
    const outside = state === 'closed' || ((loading || state === 'playing') && motionOpens);
    const src = outside ? closedPoster : openPoster;
    if (poster.getAttribute('src') !== src) {
      poster.srcset = modelSources(src);
      poster.src = src;
    }
    poster.alt = open ? 'Otevřený dům se zahradním a vstupním podlažím' : 'Zavřený dům při pohledu ze zahrad';
    insideZones.style.display = picking ? '' : 'none';
    labels.hidden = !picking;
    key.textContent = picking ? 'Dům je otevřený. Vyberte byt v podlaží.' : loading ? 'Načítání animace' : '';
  }
  function prepare(opens) {
    const suffix = matchMedia('(max-width: 680px)').matches ? '-mobil' : '';
    const url = 'assets/vyber/' + (opens ? 'rez-60' : 'zavrit-60') + suffix + '.mp4';
    if (!clips.has(url)) {
      const request = fetch(url, {signal: AbortSignal.timeout(16000)}).then(async response => {
        if (!response.ok) throw new Error('Video není dostupné');
        return URL.createObjectURL(await response.blob());
      }).catch(error => { clips.delete(url); throw error; });
      clips.set(url, request);
    }
    return clips.get(url);
  }
  function settleHouse(open, focus = false) {
    ++generation;
    clearTimeout(motionTimeout);
    video.pause();
    state = open ? 'open' : 'closed';
    draw();
    if (pendingFlat) {
      if (!open) { playHouse(true); return; }
      const next = pendingFlat;
      pendingFlat = null;
      showFlat(next);
    } else if (focus && !selection) {
      const target = open ? insideZones.querySelector('[data-pick][aria-pressed=true]') || insideZones.querySelector('[data-pick]') : trigger;
      target.focus({preventScroll:true});
    }
  }
  async function playHouse(opens) {
    if (state === 'loading' || state === 'playing') return;
    if (state === (opens ? 'open' : 'closed')) return;
    motionOpens = opens;
    if (reduceMotion()) { settleHouse(opens, true); return; }
    const token = ++generation;
    state = 'loading';
    draw();
    const complete = () => { if (token === generation) settleHouse(opens, document.activeElement === trigger || document.activeElement === exteriorBack); };
    motionTimeout = setTimeout(complete, 18000);
    try {
      const url = await prepare(opens);
      if (token !== generation) return;
      video.src = url;
      state = 'playing';
      draw();
      await video.play();
      if (token !== generation) return;
      clearTimeout(motionTimeout);
      motionTimeout = setTimeout(complete, ((video.duration || 6) + 5) * 1000);
    } catch { complete(); }
  }
  video.addEventListener('ended', () => {
    if (state === 'playing' && video.ended) settleHouse(motionOpens, document.activeElement === document.body);
  });
  video.addEventListener('error', () => {
    if (state === 'playing' && video.error) settleHouse(motionOpens);
  });
  trigger.addEventListener('click', () => playHouse(true));
  motionChoice.addEventListener('click', () => {
    motionRequested = true;
    playHouse(true);
  });
  reduced.addEventListener('change', () => { motionRequested = false; draw(); });
  if (!reduceMotion() && 'IntersectionObserver' in window) {
    const warm = () => prepare(true).catch(() => {});
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); warm(); }
    }, {rootMargin:'250px'});
    observer.observe(inlineHost);
    document.querySelectorAll('[data-open-house]').forEach(control => {
      control.addEventListener('pointerenter', warm, {once:true});
      control.addEventListener('focus', warm, {once:true});
      control.addEventListener('touchstart', warm, {once:true, passive:true});
    });
  }

  const frame = get('model-frame');
  const flatStage = get('flat-stage');
  const flatControls = get('flat-controls');
  const mount = get('orbit-mount');
  const orbitButton = get('orbit-start');
  const back = get('back-to-house');
  let selection;
  let opener;
  let revision = 0;
  let transitions = [];
  let orbitTimeout;
  const enterButton = get('enter-floor');
  let intention = 'inside';
  let mediaFinished = false;
  let liveState = '';
  let hasArrivalFilm = false;

  let flightRequest;
  let flight;
  let flightUrl;
  let playbackTimeout;

  function stopFlight() {
    clearTimeout(playbackTimeout);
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
    const timeout = setTimeout(() => controller.abort(), 10000);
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
    flatStage.querySelector('.sheet-departure')?.remove();
  }
  function stopOrbit() {
    clearTimeout(orbitTimeout);
    mount.replaceChildren();
    orbitButton.hidden = false;
    orbitButton.disabled = false;
    enterButton.hidden = true;
    liveState = '';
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
    layout.querySelector('.model-zones').style.visibility = '';
    draw();
    if (focus) {
      const target = opener?.getClientRects().length ? opener : insideZones.querySelector('[data-pick]');
      target.focus({preventScroll:true});
    }
  }
  async function showFlat({flat, floor, source}) {
    const token = ++revision;
    const wasOpen = !flatStage.hidden;
    const fromModel = source?.matches('[data-pick]');
    if (fromModel || source?.matches('[data-flat]')) opener = source;
    settleHouse(true);
    stopTransitions();
    stopFlight();
    stopOrbit();
    selection = {flat, floor};
    intention = 'inside';
    mediaFinished = false;
    hasArrivalFilm = false;
    orbitButton.textContent = 'Půdorys shora';
    const title = 'Byt ' + flat + ' · 3D půdorys';
    const description = title + ', ' + (floor === 'pp' ? 'zahradní podlaží' : 'vstupní podlaží');
    get('flat-plan-name').textContent = title;
    for (const button of flatControls.querySelectorAll('[data-plan-level]')) {
      button.setAttribute('aria-pressed', String(button.dataset.planLevel === floor));
    }
    flatControls.hidden = false;
    draw();
    const zones = layout.querySelector('.model-zones');
    zones.style.visibility = 'hidden';
    labels.hidden = true;
    if (fromModel) back.focus({preventScroll:true});
    if (source?.matches('[data-flat]') && frame.getBoundingClientRect().bottom < 90)
      frame.scrollIntoView({behavior:reduceMotion() ? 'instant' : 'smooth', block:'center'});
    const image = new Image();
    image.alt = description;
    const asset = 'assets/vyber/byty/byt-' + flat + '-' + floor;
    image.src = asset + '.webp';
    const pendingClip = reduceMotion() ? null : loadFlight('assets/vyber/byty/vstup-' + flat + '-' + floor + '.mp4?v=pohyb2');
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
    const previous = get('flat-preview');
    image.id = previous.id;
    previous.replaceWith(image);
    flatStage.hidden = false;
    const clip = await pendingClip;
    if (token !== revision) return;
    orbitButton.disabled = false;
    get('orbit-status').textContent = '';
    hasArrivalFilm = Boolean(clip);
    mediaFinished = !clip;
    if (clip) {
      image.after(clip);
      clip.addEventListener('ended', () => {
        if (flight !== clip) return;
        clearTimeout(playbackTimeout);
        mediaFinished = true;
        mountModel();
        revealInterior();
      }, {once:true});
      function skipFlight() {
        if (flight !== clip) return;
        mediaFinished = true;
        hasArrivalFilm = false;
        stopFlight();
        mountModel();
        if (liveState === 'ready') requestEntry(false);
        else revealInterior();
      }
      clip.addEventListener('error', skipFlight, {once:true});
      playbackTimeout = setTimeout(skipFlight, (clip.duration || 4) * 1000 + 5000);
      clip.play().catch(skipFlight);
    }
    if (clip) {
      // Keep WebGL setup off the playback thread. Warm the files while the native video plays.
      for (const path of ['prostor/engine/index-DtVO_4_e.js?v=pudorys1', 'prostor/prohlidka-' + flat + '/tours/demo/tour.json']) {
        if (document.querySelector('link[rel="prefetch"][href="' + path + '"]')) continue;
        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.href = path;
        document.head.append(link);
      }
    } else mountModel();
    if (reduceMotion()) return;
    if (source?.matches('#sheet-enter, #tour-choice')) {
      const departure = get('floor-img').cloneNode(false);
      departure.removeAttribute('id');
      departure.alt = '';
      departure.className = 'sheet-departure';
      flatStage.append(departure);
      const animation = departure.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(1.2)'}], {duration:620,easing:'ease-out'});
      animation.finished.then(() => departure.remove(), () => departure.remove());
      transitions.push(animation);
      return;
    }
    // Fly from the centre of the selected polygon to the framed apartment.
    const hit = fromModel ? source : insideZones.querySelector('[data-pick="' + flat + '"][data-level="' + floor + '"]');
    const area = hit?.querySelector('polygon')?.getBBox();
    const x = area ? (area.x + area.width / 2) / 960 : .5;
    const y = area ? (area.y + area.height / 2) / 540 : .5;
    const easing = 'cubic-bezier(.22,.72,.2,1)';
    if (!wasOpen) {
      const distance = area?.width ? Math.min(3.6, 690/area.width) : 1.55;
      const outgoing = video.hidden ? poster : video;
      transitions.push(outgoing.animate([{transform:'none'}, {
        transform:'translate(' + ((.5-x)*100) + '%, ' + ((.5-y)*100) + '%) scale(' + distance + ')',
        transformOrigin:(x*100) + '% ' + (y*100) + '%'}], {duration:720,easing}));
    }
    const origin = wasOpen ? 'translateY(5px)' :
      'translate(' + ((x-.5)*65) + '%,' + ((y-.5)*65) + '%) scale(.57)';
    transitions.push(flatStage.animate([{opacity:0, transform:origin},
      {opacity:1, transform:'none'}], {duration:wasOpen?280:760, delay:wasOpen?0:70, fill:'backwards',easing}));
  }
  function mountModel() {
    if (!selection || mount.firstChild) return;
    const {flat, floor} = selection;
    const embed = document.createElement('iframe');
    embed.title = '3D prohlídka bytu ' + flat + ', 1. ' + floor.toUpperCase();
    embed.src = 'prostor/pudorys/?v=prohlidky3d&byt=' + flat + '&podlazi=' + floor + '&uvod=0&zarizeni=1';
    mount.append(embed);
    liveState = 'loading';
    orbitTimeout = setTimeout(orbitError, 55000);
  }
  function requestEntry(immediate) {
    const embed = mount.firstElementChild;
    if (!embed) return;
    if (!immediate) embed.classList.add('ready');
    embed.contentWindow.postMessage({type:'na-vinici-enter', immediate}, location.origin);
  }
  function revealInterior() {
    if (intention !== 'inside' || !mediaFinished) return;
    if (liveState === 'inside') {
      const embed = mount.firstElementChild;
      embed.classList.add('ready');
      if (document.activeElement === back || document.activeElement === enterButton) embed.focus({preventScroll:true});
      stopFlight();
      get('flat-plan-name').textContent = 'Byt ' + selection.flat + ' · ' + (selection.floor === 'pp' ? 'zahradní podlaží' : 'vstupní podlaží');
      get('orbit-status').textContent = matchMedia('(pointer:coarse)').matches
        ? 'Tažením se rozhlédnete, ťuknutím na podlahu přejdete dál.'
        : 'Tažením se rozhlédnete. Šipkami nebo kliknutím na podlahu se projdete.';
    } else if (liveState === 'loading') {
      get('orbit-status').textContent = 'Načítání ovládání prohlídky…';
    }
  }
  function showOrbit() {
    if (!selection) return;
    stopFlight();
    stopTransitions();
    const staticPlan = liveState === 'panorama';
    stopOrbit();
    intention = 'orbit';
    mediaFinished = true;
    flatStage.hidden = false;
    orbitButton.hidden = true;
    enterButton.hidden = false;
    get('flat-plan-name').textContent = 'Byt ' + selection.flat + ' · 3D půdorys';
    if (staticPlan) {
      liveState = 'static-plan';
      get('orbit-status').textContent = 'Vyberte vstup do podlaží pro návrat do prohlídky 360°.';
      return;
    }
    get('orbit-status').textContent = 'Načítání otočného modelu…';
    mountModel();
  }
  orbitButton.addEventListener('click', showOrbit);
  function enterFromPlan() {
    if (!selection || intention !== 'orbit') return;
    intention = 'inside';
    mediaFinished = true;
    hasArrivalFilm = false;
    enterButton.hidden = true;
    orbitButton.hidden = false;
    orbitButton.textContent = 'Půdorys shora';
    get('orbit-status').textContent = 'Vstup do podlaží…';
    if (liveState === 'static-plan') openPanorama();
    else if (liveState === 'ready') requestEntry(reduceMotion());
    else mountModel();
  }
  enterButton.addEventListener('click', enterFromPlan);
  get('flat-stage').addEventListener('click', () => {
    if (intention === 'orbit' && !mount.querySelector('.ready')) enterFromPlan();
  });
  function openPanorama() {
    if (!selection) return;
    stopOrbit();
    stopFlight();
    flatStage.hidden = false;
    intention = 'inside';
    const embed = document.createElement('iframe');
    embed.title = 'Prohlídka 360° · Byt ' + selection.flat;
    embed.src = 'prostor/panorama/?byt=' + selection.flat + '&podlazi=' + selection.floor;
    embed.classList.add('ready');
    mount.append(embed);
    liveState = 'panorama-loading';
    get('orbit-status').textContent = 'Načítání panoramatické prohlídky…';
  }
  function orbitError() {
    if (intention === 'orbit') {
      stopOrbit();
      liveState = 'static-plan';
      orbitButton.hidden = true;
      enterButton.hidden = false;
      get('orbit-status').textContent = 'Z půdorysu můžete vstoupit do prohlídky 360°.';
    } else openPanorama();
  }
  window.addEventListener('message', event => {
    const embed = mount.firstElementChild;
    if (!embed || event.source !== embed.contentWindow || event.origin !== location.origin ||
        event.data?.type !== 'na-vinici-plan') return;
    const state = event.data.state;
    if (state === 'panorama' && (liveState === 'panorama-loading' || liveState === 'panorama')) {
      liveState = 'panorama';
      get('flat-plan-name').textContent = 'Byt ' + selection.flat + ' · ' + (selection.floor === 'pp' ? 'zahradní podlaží' : 'vstupní podlaží');
      get('orbit-status').textContent = 'Prohlídka 360°. Tažením se rozhlédnete, šipkami vedle názvu změníte místnost.';
      return;
    }
    if (state === 'error') { orbitError(); return; }
    if (!['ready','inside','flying'].includes(state)) return;
    clearTimeout(orbitTimeout);
    liveState = state;
    if (state === 'ready') {
      if (intention === 'inside') requestEntry(hasArrivalFilm || reduceMotion());
      else {
        embed.classList.add('ready');
        get('orbit-status').textContent = 'Tahem otočíte půdorys. Kliknutím do místnosti vstoupíte dovnitř.';
      }
    } else if (state === 'flying') {
      intention = 'inside';
      enterButton.hidden = true;
      orbitButton.hidden = false;
      get('orbit-status').textContent = 'Vstup do podlaží…';
    } else revealInterior();
  });
  function returnToHouse(exterior) {
    pendingFlat = null;
    restoreHouse(!exterior);
    if (exterior) playHouse(false);
    const url = new URL(location.href);
    url.hash = dialog.open ? 'otevrit-dum' : 'byty';
    history.replaceState({viniceHouse:{open:!exterior, modal:dialog.open}}, '', url);
  }
  back.addEventListener('click', () => returnToHouse(false));
  exteriorBack.addEventListener('click', () => returnToHouse(true));
  flatControls.querySelectorAll('[data-plan-level]').forEach(button => button.addEventListener('click', () => {
    if (selection && selection.floor !== button.dataset.planLevel)
      pickFlat(selection.flat, button.dataset.planLevel, button);
  }));
  document.addEventListener('na-vinici-vyber', event => {
    const next = event.detail;
    if (next.source?.matches('[data-flat]') && state !== 'open') {
      pendingFlat = next;
      if (state === 'closed') playHouse(true);
    } else {
      pendingFlat = null;
      showFlat(next);
    }
  });
  document.addEventListener('na-vinici-zmena-pudorysu', () => { pendingFlat = null; restoreHouse(); });

  function openTheatre(openHouse) {
    if (dialog.open) return;
    pendingFlat = null;
    if (state === 'playing' || state === 'loading') settleHouse(motionOpens);
    if (openHouse) restoreHouse();
    const reopen = !openHouse && selection;
    if (reopen) stopOrbit();
    get('house-stage').append(layout);
    dialog.showModal();
    dialog.scrollTop = 0;
    if (reopen) {
      if (intention === 'orbit') showOrbit();
      else mountModel();
    }
    if (openHouse) playHouse(true);
  }
  function restoreInline() {
    if (dialog.open) return;
    pendingFlat = null;
    if (state === 'playing' || state === 'loading') settleHouse(false);
    restoreHouse();
    inlineHost.append(layout);
    if (history.state?.viniceRoom || history.state?.viniceHouse?.modal) {
      history.replaceState({viniceHouse:{open:state === 'open', modal:false}}, '');
    }
    if (location.hash === '#otevrit-dum') history.replaceState(null, '', location.pathname + location.search + '#byty');
  }
  window.addEventListener('popstate', event => {
    const room = event.state?.viniceRoom;
    const house = event.state?.viniceHouse;
    if (!room && !house) return;
    pendingFlat = null;
    restoreHouse();
    const view = room || house;
    if (view.modal && !dialog.open) openTheatre(false);
    else if (!view.modal && dialog.open) dialog.close();
    if (room) {
      pickFlat(room.flat, room.floor, null, true);
    } else {
      settleHouse(house.open);
      const params = new URLSearchParams(location.search);
      flat = ['1','2','3'].includes(params.get('byt')) ? Number(params.get('byt')) : 1;
      floor = params.get('podlazi') === 'pp' ? 'pp' : 'np';
      drawFlat();
      (house.open ? insideZones.querySelector('[data-pick]') : trigger).focus({preventScroll:true});
    }
  });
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
  function enterFromDrawing(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openTheatre(false);
    const currentFlat = layout.querySelector('[data-flat][aria-pressed=true]').dataset.flat;
    const currentFloor = get('detail').querySelector('[data-floor][aria-pressed=true]').dataset.floor;
    get('flat-preview').src = get('floor-img').src;
    flatStage.hidden = false;
    pickFlat(currentFlat,currentFloor,event.currentTarget);
  }
  get('sheet-enter').addEventListener('click', enterFromDrawing);
  get('tour-choice').addEventListener('click', enterFromDrawing);
  if (location.hash === '#pudorys-3d') {
    const params = new URLSearchParams(location.search);
    const unit = ['1','2','3'].includes(params.get('byt')) ? params.get('byt') : '1';
    const level = params.get('podlazi') === 'pp' ? 'pp' : 'np';
    openTheatre(false);
    const hit = insideZones.querySelector('[data-pick="' + unit + '"][data-level="' + level + '"]');
    pickFlat(unit, level, hit);
  } else {
    draw();
    if (location.hash === '#otevrit-dum') openTheatre(false);
  }
})();
