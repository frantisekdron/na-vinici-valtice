(() => {
  const atlas = document.querySelector('[data-atlas]');
  if (!atlas) return;
  const base = 'assets/atlas/';
  const places = {
    vinice: {
      title: 'Na Vinici', type: 'Valtice · letecká fotografie', mode: 'foto',
      text: 'Pozemek v ulici Na Vinici při pohledu z dronu. Odtud začínají všechny trasy.',
      photo: base + 'ulice.webp', alt: 'Ulice Na Vinici s pozemkem mezi okolními rodinnými domy',
      label: 'Prohlédnout pozemek', url: '#pozemek'
    },
    valtice: {
      title: 'Zámek Valtice', type: 'Valtice · letecká fotografie', mode: 'foto',
      text: 'Letecký pohled na zámek a jeho nádvoří.',
      photo: base + 'valtice.webp', alt: 'Zámek Valtice s nádvořím na vlastní fotografii z dronu'
    },
    kostel: {
      title: 'Kostel Nanebevzetí Panny Marie', type: 'Valtice · letecká fotografie', mode: 'foto',
      text: 'Na snímku z dronu poznáte kostel podle dvou věží nad náměstím.',
      photo: base + 'kostel.webp', alt: 'Kostel Nanebevzetí Panny Marie a valtické náměstí z dronu'
    },
    rajstna: {
      title: 'Kolonáda na Rajstně', type: 'Okolí Valtic · letecká fotografie', mode: 'mapa',
      text: 'Kolonáda stojí západně od města, nad vinicemi.',
      photo: 'assets/kolonada.webp', alt: 'Letecký pohled na kolonádu na Rajstně v krajině nad Valticemi'
    },
    lednice: {
      title: 'Lednice', type: 'Okolí Valtic · letecká fotografie', mode: 'mapa',
      text: 'Za rybníky leží Lednice. Na fotografii je zdejší zámek.',
      photo: base + 'lednice.webp', alt: 'Zámek Lednice s věžičkami a parkem na vlastní letecké fotografii'
    },
    rybniky: {
      title: 'Lednické rybníky', type: 'Okolí Hlohovce · letecká fotografie', mode: 'mapa',
      text: 'Mezi Valticemi a Lednicí se táhne pás rybníků. Záběr vodní hladiny pochází z okolí Hlohovce.',
      photo: base + 'rybniky.webp', alt: 'Stromy na břehu a jejich odrazy na hladině u Hlohovce',
      label: 'Otevřít na mapě', url: 'https://www.openstreetmap.org/?mlat=48.780498&mlon=16.787551#map=15/48.78050/16.78755'
    },
    brno: {
      title: 'Brno', type: 'Směr mimo výřez mapy', mode: 'mapa', bearing: 347,
      text: 'Brno leží severoseverozápadně od Valtic. Šipka ukazuje směr mimo výřez mapy.',
      label: 'Trasa autem', url: 'https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=48.7391914%2C16.7667197%3B49.1951%2C16.6068'
    },
    viden: {
      title: 'Vídeň', type: 'Směr mimo výřez mapy', mode: 'mapa', bearing: 206,
      text: 'Vídeň leží jihojihozápadně od Valtic. Šipka ukazuje směr za rakouskou hranici.',
      label: 'Trasa autem', url: 'https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=48.7391914%2C16.7667197%3B48.2084%2C16.3725'
    }
  };
  const $ = selector => atlas.querySelector(selector);
  const modeButtons = [...atlas.querySelectorAll('[data-atlas-mode]')];
  const layers = [...atlas.querySelectorAll('[data-atlas-layer]')];
  const pickButtons = [...atlas.querySelectorAll('button[data-place]')];
  const order = [...new Set(pickButtons.map(button => button.dataset.place))];
  const counter = $('[data-place-count]');
  const cardImage = $('[data-card-photo]');
  const cardLink = $('[data-card-link]');
  const compass = $('[data-card-compass]');
  const zoom = $('.atlas-enlarge');
  let selected = 'valtice';
  let mode = 'foto';
  const last = { foto: 'valtice', mapa: 'rybniky' };

  function draw(placeId, nextMode) {
    const place = places[placeId];
    selected = placeId;
    mode = nextMode;
    last[mode] = selected;
    counter.textContent = String(order.indexOf(selected) + 1).padStart(2, '0') + ' / ' + String(order.length).padStart(2, '0');
    const region = mode === 'mapa';
    layers.forEach(layer => { layer.hidden = layer.dataset.atlasLayer !== mode; });
    modeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.atlasMode === mode)));
    pickButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.place === selected)));
    $('[data-map-caption]').hidden = region;
    $('[data-map-credit]').hidden = !region;
    const image = layers.find(layer => !layer.hidden).querySelector('.atlas-base');
    zoom.querySelector('img').src = image.src;
    zoom.querySelector('img').alt = image.alt;
    zoom.setAttribute('aria-label', region ? 'Zvětšit ortofoto okolí' : 'Zvětšit celou fotografii Valtic');

    const hasPhoto = Boolean(place.photo);
    cardImage.parentElement.hidden = !hasPhoto;
    compass.hidden = hasPhoto;
    if (hasPhoto) {
      cardImage.src = place.photo;
      cardImage.alt = place.alt;
      cardImage.parentElement.setAttribute('aria-label', 'Zvětšit fotografii · ' + place.title);
    } else {
      compass.style.setProperty('--bearing', place.bearing + 'deg');
    }
    $('[data-card-title]').textContent = place.title;
    $('[data-card-type]').textContent = place.type;
    $('[data-card-text]').textContent = place.text;
    atlas.querySelector('.atlas-routes .is-selected')?.classList.remove('is-selected');
    const row = document.getElementById('trasa-' + placeId);
    row?.classList.add('is-selected');
    cardLink.firstChild.textContent = (place.label || 'Vzdálenost a trasy') + ' ';
    cardLink.lastElementChild.textContent = row ? '↓' : '↗';
    cardLink.href = place.url || (row ? '#' + row.id : '#trasy');
    if (place.url?.startsWith('https:')) {
      cardLink.target = '_blank';
      cardLink.rel = 'noopener';
    } else {
      cardLink.removeAttribute('target');
      cardLink.removeAttribute('rel');
    }
  }
  atlas.addEventListener('click', event => {
    const button = event.target.closest('button, a[data-place]');
    if (!button) return;
    if (button.dataset.step) {
      const next = order[(order.indexOf(selected) + Number(button.dataset.step) + order.length) % order.length];
      draw(next, places[next].mode);
    } else if (button.dataset.atlasMode) {
      const nextMode = button.dataset.atlasMode;
      draw(last[nextMode], nextMode);
    } else if (button.dataset.place) {
      const placeId = button.dataset.place;
      const nextMode = placeId === 'vinice' ? mode : places[placeId].mode;
      draw(placeId, nextMode);
    }
  });
  function showLinkedRoute() {
    const id = location.hash.slice('#trasa-'.length);
    if (location.hash.startsWith('#trasa-') && places[id] && document.getElementById('trasa-' + id))
      draw(id, places[id].mode);
  }
  draw(selected, mode);
  showLinkedRoute();
  window.addEventListener('hashchange', showLinkedRoute);
})();
