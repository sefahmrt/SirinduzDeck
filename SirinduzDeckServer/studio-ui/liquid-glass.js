(function () {
  function buildLensMap(size, rimRatio, power) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const half = size / 2;

    for (let y = 0; y < size; y++) {
      const ny = (y + 0.5 - half) / half;
      const ay = Math.abs(ny);
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5 - half) / half;
        const ax = Math.abs(nx);
        const edge = Math.max(ax, ay);
        let dx = 0;
        let dy = 0;

        if (edge > 1 - rimRatio) {
          const t = Math.min(1, (edge - (1 - rimRatio)) / rimRatio);
          const curve = Math.pow(t, power) * Math.sin(t * Math.PI * 0.5);
          const len = Math.hypot(nx, ny) || 1;
          dx = -(nx / len) * curve;
          dy = -(ny / len) * curve;
        }

        const idx = (y * size + x) * 4;
        data[idx] = Math.max(0, Math.min(255, Math.round(128 + dx * 127)));
        data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + dy * 127)));
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  const MAP_KEY = 'lg-pill-map-v1';
  const RULES = [
    ['.toolbar, .topbar, .left-pane, .right-pane, .sidebar, .inspector, .tab-bar, .tabs-bar', 'lg-panel'],
    ['.graph-hud, .ctx-menu, .toast, .empty-card, .modal-card, .popover, .lock-card', 'lg-surface'],
    ['.device-pill, .graph-hint, .segmented, .orient-toggle, .pill-group', 'lg-pill'],
    ['.details-group, .card, .settings-card, .section-card, .widget-card', 'lg-card'],
    ['.btn, .hud-btn, .mini-btn', 'lg-btn'],
  ];
  const ANY = RULES.map((rule) => rule[0]).join(', ');

  function getPillMap() {
    try {
      const cached = localStorage.getItem(MAP_KEY);
      if (cached) return cached;
    } catch (e) {}

    const map = buildLensMap(64, 0.36, 1.5);
    try {
      localStorage.setItem(MAP_KEY, map);
    } catch (e) {}
    return map;
  }

  function injectFilters() {
    if (document.getElementById('lg-svg-defs')) return;

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.id = 'lg-svg-defs';
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;opacity:0;';

    svg.innerHTML =
      '<defs>' +
      '<filter id="lg-refract-pill" filterUnits="objectBoundingBox" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">' +
      `<feImage href="${getPillMap()}" preserveAspectRatio="none" x="0" y="0" width="100%" height="100%" result="map"/>` +
      '<feDisplacementMap in="SourceGraphic" in2="map" scale="26" xChannelSelector="R" yChannelSelector="G"/>' +
      '</filter>' +
      '</defs>';

    document.body.appendChild(svg);
  }

  function decorate(el) {
    if (!el.matches(ANY)) return;
    for (const [selector, cls] of RULES) {
      if (!el.classList.contains(cls) && el.matches(selector)) el.classList.add(cls);
    }
  }

  function decorateTree(root) {
    decorate(root);
    root.querySelectorAll(ANY).forEach(decorate);
  }

  function init() {
    injectFilters();
    decorateTree(document.body);

    const added = new Set();
    let scheduled = false;

    function flush() {
      scheduled = false;
      added.forEach((el) => {
        if (el.isConnected) decorateTree(el);
      });
      added.clear();
    }

    const observer = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) added.add(node);
        });
      }
      if (!scheduled && added.size) {
        scheduled = true;
        requestAnimationFrame(flush);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
