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

  function openTheatre(playFromStart) {
    if (dialog.open) return;
    pause();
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
  if (location.hash === '#otevrit-dum') openTheatre(true);
  draw();
})();
