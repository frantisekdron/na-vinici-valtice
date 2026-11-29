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
  const duration = 5.75;
  const chapters = {dum: 0, strecha: 30, podlazi: 100};
  const stills = Array.from({length: 13}, (_, i) => 'assets/vyber/rez/' + String(i).padStart(2, '0') + '.webp');
  let progress = 0;
  let mode = 'paused';
  let fallback = false;
  let tick = 0;
  let generation = 0;
  let advancedAt = 0;
  let lastTime = 0;
  let stillClock = 0;
  let lastStatus = '';
  let lastPaint = '';
  let lastPoster = poster.getAttribute('src');

  function draw() {
    const outside = progress === 0, inside = progress === 100;
    const moving = mode !== 'paused';
    const percent = outside ? 0 : inside ? 100 : Math.min(99, Math.max(1, Math.round(progress)));
    const paint = [percent, outside, inside, moving, video.hidden].join('/');
    if (paint === lastPaint) return;
    lastPaint = paint;
    const status = outside ? 'Pohled ze zahrad' : inside ? 'Vyberte byt přímo v podlaží' :
      progress < 29 ? 'Střecha se zvedá' : progress < 65 ? 'Patra se oddělují' : 'Pohled do dispozic';
    const frame = outside ? 'assets/vyber/dum.webp' : inside ? 'assets/vyber/podlazi.webp' :
      stills[Math.round(progress * 12 / 100)];
    if (video.hidden && lastPoster !== frame) {
      poster.src = frame;
      lastPoster = frame;
    }
    poster.alt = status;
    range.value = percent;
    range.style.setProperty('--opened', range.value + '%');
    range.setAttribute('aria-valuetext', range.value + ' % · ' + status);
    if (lastStatus !== status) { get('model-key').textContent = status; lastStatus = status; }
    get('outside-zones').style.display = outside && !moving ? '' : 'none';
    get('inside-zones').style.display = inside && !moving ? '' : 'none';
    layout.querySelector('.plate-labels').hidden = !inside || moving;
    const label = moving ? 'Pozastavit' : inside ? 'Přehrát znovu' : outside ? 'Otevřít dům' : 'Pokračovat';
    get('play-label').textContent = label;
    play.firstElementChild.textContent = moving ? 'Ⅱ' : inside ? '↺' : '▶';
    const active = outside ? 'dum' : inside ? 'podlazi' : progress >= 16 && progress <= 45 ? 'strecha' : '';
    layout.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === active)));
  }
  function pause() {
    ++generation;
    cancelAnimationFrame(tick);
    video.pause();
    mode = 'paused';
    draw();
  }
  function selectPosition(value) {
    pause();
    progress = value;
    video.hidden = true;
    draw();
    if (value <= 0 || value >= 100 || fallback || video.readyState < 1) return;
    // Keep the still visible while the decoder seeks, including on a slow connection.
    video.currentTime = duration * value / 100;
  }
  video.addEventListener('seeked', () => {
    if (!fallback && mode === 'paused' && progress > 0 && progress < 100 &&
        Math.abs(video.currentTime - duration * progress / 100) < .06) video.hidden = false;
  });
  function finish() {
    pause();
    progress = 100;
    video.hidden = true;
    draw();
  }
  function useStills() {
    if (mode !== 'film') return;
    fallback = true;
    mode = 'stills';
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.hidden = true;
    stillClock = performance.now() - duration * 10 * progress;
    stills.forEach(src => { const image = new Image(); image.src = src; });
    draw();
  }
  function advance(now) {
    if (mode === 'paused') return;
    if (mode === 'stills') progress = (now - stillClock) / (duration * 10);
    else if (video.readyState >= 2 && video.currentTime > lastTime + .001) {
      lastTime = video.currentTime;
      advancedAt = now;
      video.hidden = false;
      progress = video.currentTime / duration * 100;
    } else if (now - advancedAt > 2200) useStills();
    if (progress >= 100) { finish(); return; }
    draw();
    tick = requestAnimationFrame(advance);
  }
  function start() {
    pause();
    if (progress >= 99.9) progress = 0;
    const token = generation;
    mode = 'film';
    video.hidden = true;
    advancedAt = performance.now();
    lastTime = duration * progress / 100;
    if (fallback) useStills();
    else {
      if (!video.hasAttribute('src')) {
        video.src = matchMedia('(max-width: 680px)').matches ? 'assets/vyber/dum-v-rezu-mobil.mp4' : 'assets/vyber/dum-v-rezu.mp4';
      }
      video.currentTime = lastTime;
      video.play().catch(() => {
        if (token === generation && mode === 'film') useStills();
      });
    }
    draw();
    tick = requestAnimationFrame(advance);
  }
  video.addEventListener('ended', () => { if (mode === 'film') finish(); });
  video.addEventListener('error', () => { if (mode === 'film') useStills(); });
  play.addEventListener('click', () => mode === 'paused' ? start() : pause());
  range.addEventListener('input', () => selectPosition(Number(range.value)));
  layout.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.view === 'podlazi' && !reduced.matches && progress < 100) start();
    else selectPosition(chapters[button.dataset.view]);
  }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode !== 'paused') pause();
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
