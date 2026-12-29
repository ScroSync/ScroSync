/* oxlint-disable no-unused-vars -- a plain script: the compositions use these names */
/* Shared phone parts and timeline helpers. Every composition loads GSAP, icons.js and this file. */
const icon = (name, size = 24, stroke = 2, fill = 'none') =>
  `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
const at = (html, style) => html.replace('class="i"', `class="i" style="${style}"`);

/* ---- parts: each returns HTML ---- */
const ui = {
  status: () =>
    `<div class="status"><b>9:41</b>${at(icon('signal', 17, 2.2), 'left:290px;top:17px')}${at(icon('wifi', 17, 2.2), 'left:312px;top:17px')}${at(icon('battery-full', 22, 1.8), 'left:335px;top:15px')}</div>`,
  tabs: (active) =>
    `<div class="floor" data-layout-allow-occlusion></div><div class="tabbar" data-layout-allow-occlusion>${[['Home', 'house'], ['Search', 'search'], ['Library', 'library'], ['You', 'circle-user']]
      .map(([label, i]) => `<div class="tab${label === active ? ' on' : ''}" data-tab="${label}">${icon(i, 24, label === active ? 2.4 : 2)}<span>${label}</span></div>`)
      .join('')}</div>`,
  back: (label, id = 'back') => `<div class="back" id="${id}">${icon('chevron-left', 28)}<span>${label}</span></div>`,
  btn: (label, { kind = '', size = '', ic, full = false, id = '' } = {}) =>
    `<div class="btn ${kind} ${size} ${full ? 'full' : ''}"${id ? ` id="${id}"` : ''}>${ic ? icon(ic, size === 'sm' ? 18 : 20, 2, ic === 'play' ? 'currentColor' : 'none') : ''}<span>${label}</span></div>`,
  round: (ic, d = 36, { id = '', kind = '', size = d < 40 ? 18 : 20 } = {}) =>
    `<div class="round ${kind}" ${id ? `id="${id}"` : ''} style="width:${d}px;height:${d}px">${icon(ic, size, 2, ic === 'play' ? 'currentColor' : 'none')}</div>`,
  poster: (slug, w, radius = w < 64 ? 10 : 14) =>
    `<div class="poster" style="width:${w}px;height:${w * 1.5}px;border-radius:${radius}px">${slug ? `<img src="shared/art/${slug}-poster.png" alt="">` : icon('film', Math.min(28, w / 2.5))}</div>`,
  /* Artwork crop: fx and fy pick the part (0 to 1), zoom crops in further. */
  still: (slug, w, h, { fx = 0.5, fy = 0.5, zoom = 1, radius = 12, extra = '' } = {}) => {
    const iw = Math.max(w, (h * 2) / 3) * zoom;
    return `<div class="poster" style="width:${w}px;height:${h}px;border-radius:${radius}px"><img src="shared/art/${slug}.png" alt="" style="width:${iw}px;height:${iw * 1.5}px;left:${(w - iw) * fx}px;top:${(h - iw * 1.5) * fy}px">${extra}</div>`;
  },
  item: ({ ic, color, title, sub, right = icon('chevron-right', 18), id = '' }) =>
    `<div class="li ${sub ? 'two' : ''}" ${id ? `id="${id}"` : ''}><div class="tile" style="background:${color}33;color:${color}">${icon(ic, 18, 2.2)}</div><div class="grow"><div class="one">${title}</div>${sub ? `<div class="sub muted">${sub}</div>` : ''}</div><div class="muted">${right}</div></div>`,
  eps: (watched, aired) => `<div class="eps">${Array.from({ length: aired }, (_, i) => `<i class="${i < watched ? 'on' : ''}"></i>`).join('')}</div>`,
  toast: (id, text) => `<div class="toast" id="${id}"><span class="grow">${text}</span><span class="amber" style="font-weight:800" id="${id}-undo">Undo</span></div>`,
};

const BARS = [3, 3, 3, 3, 3, 3, 3, 23, 21, 17, 15, 40];

/** The You tab. `stats` are the three numbers, `later` the same after a sync or an import. `plays`: whether the bars show plays from the start. */
const youScreen = ({ stats, later, plays = false }) => `
  <div class="warmlight"></div>${ui.status()}
  <div class="pad between" style="top:64px"><div class="h1">You</div>${ui.round('settings', 40, { size: 19 })}</div>
  <div class="pad row" style="top:120px;gap:12px;padding:0 4px"><div class="avatar" style="width:48px;height:48px;font-size:19px">S</div>
    <div><div style="font-size:18px;line-height:22px;font-weight:700">sam@example.com</div><div class="sub muted row" style="gap:6px;margin-top:2px"><i style="width:8px;height:8px;border-radius:4px;background:var(--good)"></i>Synced just now</div></div></div>
  <div class="pad between" style="top:192px"><div class="h2">Your stats</div><div class="amber" style="font-size:15px;font-weight:600">See all</div></div>
  <div class="pad card p" style="top:234px;height:140px"><div class="row" style="gap:12px;align-items:flex-start">${['watched', 'episodes', 'streak'].map((l, i) => `<div class="grow"><div style="position:relative;font-size:24px;line-height:30px;font-weight:800"><span class="stat-old">${stats[i]}</span>${later ? `<span class="stat-new" style="position:absolute;left:0;top:0;visibility:hidden">${later[i]}</span>` : ''}</div><div class="sub muted" style="margin-top:2px">${l}</div></div>`).join('')}</div>
    ${[['stat-old', plays], ['stat-new', true]].map(([cls, on]) => `<div class="${cls}" style="position:absolute;left:17px;right:17px;bottom:17px;height:40px;display:flex;align-items:flex-end;gap:6px${cls === 'stat-new' ? ';visibility:hidden' : ''}">${BARS.map((h, i) => `<i style="flex:1;height:${on ? h : 3}px;border-radius:6px;background:${i === 11 ? 'var(--amber)' : '#f5b84159'}"></i>`).join('')}</div>`).join('')}</div>
  <div class="pad card" style="top:390px">
    ${ui.item({ id: 'go-services', ic: 'tv', color: '#E5484D', title: 'Streaming services' })}
    ${ui.item({ ic: 'plug', color: '#3B82F6', title: 'Integrations', sub: 'Stremio, media servers, trackers' })}
    ${ui.item({ id: 'go-import', ic: 'download', color: '#10B981', title: 'Import / export', sub: 'Trakt, Letterboxd, IMDb, MyDramaList' })}
    ${ui.item({ id: 'go-review', ic: 'inbox', color: '#F59E0B', title: 'Match review' })}
    ${ui.item({ ic: 'settings', color: '#6B7280', title: 'Settings', sub: 'Privacy, passphrase, account' })}
    ${ui.item({ ic: 'info', color: '#8B5CF6', title: 'Diagnostics' })}
  </div>${ui.tabs('You')}`;

/* ---- timeline ---- */

/** Puts the screens into the phone. `screens` maps an id to its HTML; the first one is visible at the start. */
function mountPhone(screens) {
  document.getElementById('view').innerHTML =
    Object.entries(screens).map(([id, html]) => `<section class="screen" id="${id}">${html}</section>`).join('') + '<div class="homebar"></div><div id="touch"><i class="ring"></i><i class="dot"></i></div>';
}

function film() {
  // Tap positions are measured from the page. HyperFrames waits for the fonts named in .assets before it runs scripts.
  if (!document.fonts.check('800 20px Manrope')) console.error('Manrope is not loaded yet: tap positions can be wrong.');
  gsap.config({ force3D: false }); // text is drawn again at every zoom level, so it stays sharp
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
  const $ = (s) => (typeof s === 'string' ? document.querySelector(s) : s);
  const touch = $('#touch');
  const screens = [...document.querySelectorAll('.screen')];
  if (screens.length > 1) gsap.set(screens.slice(1), { autoAlpha: 0 });

  // Step lines and their ticks come from the .step elements in the page.
  const steps = [...document.querySelectorAll('.step')];
  $('.ticks').innerHTML = steps.map(() => '<i><b></b></i>').join('');
  steps.forEach((el, i) => {
    const from = Number(el.dataset.start);
    const end = from + Number(el.dataset.duration);
    const tick = document.querySelectorAll('.ticks b')[i];
    if (i) {
      tl.fromTo(el, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' }, from);
      tl.fromTo(tick, { scaleX: 0 }, { scaleX: 1, duration: 0.5 }, from);
    }
    if (i < steps.length - 1) tl.to(el, { opacity: 0, duration: 0.18, ease: 'none' }, end - 0.18);
  });

  /** Centre of an element at time t, in the coordinates of `frame`. */
  const centre = (t, sel, frame) => {
    tl.time(t);
    const a = $(sel).getBoundingClientRect();
    const b = frame.getBoundingClientRect();
    const k = b.width / frame.offsetWidth;
    return { x: (a.left + a.width / 2 - b.left) / k, y: (a.top + a.height / 2 - b.top) / k };
  };

  const api = {
    tl,
    $,
    /** Camera: zoom s, centred on an element or on a y position of the phone. Never shows more than the phone's edge. */
    cam(t, s, focus = 422, duration = 0.9) {
      const half = 540 / s;
      let y = typeof focus === 'number' ? focus : centre(t, focus, $('#phone')).y;
      y = half > 440 ? 422 : Math.min(Math.max(y, half - 18), 844 - half + 18);
      const to = { scale: s, x: 1330 - 195 * s, y: 540 - y * s };
      if (t < 0) gsap.set('#cam', to);
      else tl.to('#cam', { ...to, duration }, t);
      return api;
    },
    /** Pointer moves to the element and presses it at time t. */
    tap(t, sel, { dx = 0, dy = 0, lead = 0.75 } = {}) {
      const p = centre(t - 0.02, sel, touch.parentElement);
      const x = p.x + dx;
      const y = p.y + dy;
      const go = { immediateRender: false };
      tl.fromTo(touch, { x: x + 46, y: y + 84, opacity: 0, scale: 1 }, { x, y, opacity: 1, duration: lead - 0.15, ease: 'power3.out', ...go }, t - lead);
      tl.to(touch, { scale: 0.8, duration: 0.1 }, t - 0.1).to(touch, { scale: 1, duration: 0.2 }, t);
      tl.fromTo('#touch .ring', { scale: 0.7, opacity: 0.9 }, { scale: 1.9, opacity: 0, duration: 0.5, ease: 'power2.out', ...go }, t);
      tl.to(sel, { opacity: 0.65, duration: 0.1 }, t - 0.1).to(sel, { opacity: 1, duration: 0.2 }, t);
      tl.to(touch, { opacity: 0, duration: 0.25 }, t + 0.45);
      return api;
    },
    /** New screen slides in from the right, as on iOS. */
    push(t, from, to, duration = 0.5) {
      tl.set(to, { autoAlpha: 1, zIndex: 2 }, t);
      tl.fromTo(to, { x: 390 }, { x: 0, duration, ease: 'power3.out', immediateRender: false }, t);
      tl.to(from, { x: -110, opacity: 0.5, duration, ease: 'power3.out' }, t);
      tl.set(from, { autoAlpha: 0 }, t + duration);
      return api;
    },
    pop(t, from, to, duration = 0.5) {
      tl.set(from, { zIndex: 2 }, t).set(to, { zIndex: 1 }, t);
      tl.fromTo(to, { x: -110, autoAlpha: 0.5 }, { x: 0, autoAlpha: 1, duration, ease: 'power3.out', immediateRender: false }, t);
      tl.to(from, { x: 390, duration, ease: 'power3.out' }, t);
      tl.set(from, { autoAlpha: 0, x: 0 }, t + duration);
      return api;
    },
    /** Swaps one state of a part for another. Either side may be null. */
    swap(t, hide, show, duration = 0.2) {
      if (hide) tl.to(hide, { autoAlpha: 0, duration, ease: 'none' }, t);
      if (show) tl.to(show, { autoAlpha: 1, duration, ease: 'none' }, t);
      return api;
    },
    /** Replaces a whole page of text: out, then in, so two texts never lie on top of each other. */
    turn(t, hide, show) {
      return api.swap(t, hide, null, 0.14).swap(t + 0.14, null, show, 0.2);
    },
    /** Bottom sheet and its dark backdrop. */
    sheetIn(t, sheet, scrim) {
      tl.set(sheet, { autoAlpha: 1 }, t).to(scrim, { autoAlpha: 1, duration: 0.3, ease: 'none' }, t);
      tl.fromTo(sheet, { yPercent: 100 }, { yPercent: 0, duration: 0.45, ease: 'power3.out', immediateRender: false }, t);
      return api;
    },
    sheetOut(t, sheet, scrim) {
      tl.to(sheet, { yPercent: 100, duration: 0.3, ease: 'power2.in' }, t).to(scrim, { autoAlpha: 0, duration: 0.3, ease: 'none' }, t);
      tl.set(sheet, { autoAlpha: 0 }, t + 0.3);
      return api;
    },
    toastIn(t, id) {
      tl.fromTo(id, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, t);
      return api;
    },
    /** Registers the finished timeline under the composition id. */
    done(id) {
      tl.time(0);
      window.__timelines = window.__timelines || {};
      window.__timelines[id] = tl;
    },
  };
  return api;
}
