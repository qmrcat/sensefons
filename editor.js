import { dab, readAlpha, writeAlpha } from './brush-core.js';

export function createEditor(onChange) {
  const $ = id => document.getElementById(id);
  const viewport = $('edit-viewport'), canvas = $('edit-canvas'), cursor = $('brush-cursor');
  const context = canvas.getContext('2d'), tools = $('retouch-tools'), selectionBox = $('crop-selection');
  let pixels, original, baseline, crop, selection, mode = 'view', lastBrush = 'erase', zoom = 1, offset = { x: 0, y: 0 };
  let stroke = null, past = [], future = [], limit = 10, frame = 0, revision = 0, dirty = false, space = false, hovered = false;
  const touches = new Map(); let multiTouch = false;
  const size = () => Number($('brush-size').value);
  const brushMode = () => mode === 'erase' || mode === 'restore';
  const fullRect = () => ({ x: 0, y: 0, width: pixels.width, height: pixels.height });
  const sameRect = (a, b) => a && b && ['x','y','width','height'].every(key => a[key] === b[key]);
  const snapshot = () => ({ alpha: readAlpha(pixels.data), crop: { ...crop } });
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function draw() { if (pixels) context.putImageData(pixels, -crop.x, -crop.y); }
  function paint() { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); }
  function cropOverlay() {
    selectionBox.hidden = mode !== 'crop' || !selection;
    if (selectionBox.hidden) return;
    const image = canvas.getBoundingClientRect(), view = viewport.getBoundingClientRect(), scale = image.width / crop.width;
    Object.assign(selectionBox.style, { left: `${image.left - view.left + (selection.x - crop.x) * scale}px`, top: `${image.top - view.top + (selection.y - crop.y) * scale}px`, width: `${selection.width * scale}px`, height: `${selection.height * scale}px` });
  }
  function update() {
    $('brush-undo').disabled = !past.length;
    $('brush-redo').disabled = !future.length;
    $('brush-reset').disabled = !dirty;
    $('brush-toggle').setAttribute('aria-pressed', String(brushMode()));
    $('brush-toggle').textContent = brushMode() ? 'Acaba el pinzell' : 'Retoca les vores';
    $('brush-controls').hidden = !brushMode();
    $('pan-toggle').setAttribute('aria-pressed', String(mode === 'pan'));
    $('crop-toggle').setAttribute('aria-pressed', String(mode === 'crop'));
    $('crop-controls').hidden = mode !== 'crop';
    $('crop-apply').disabled = !selection || !selection.width || !selection.height || sameRect(selection, crop);
    viewport.classList.toggle('editing', mode !== 'view' || zoom > 1);
    viewport.dataset.mode = space || (mode === 'view' && zoom > 1) ? 'pan' : mode;
    cursor.hidden = true;
    $('zoom-out').disabled = zoom <= 1;
    $('zoom-in').disabled = zoom >= 8;
    $('zoom-value').textContent = `${zoom}×`;
    $('brush-size-value').textContent = `${size()} px`;
    $('brush-softness-value').textContent = `${$('brush-softness').value}%`;
    document.querySelectorAll('[data-brush-mode]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.brushMode === mode)));
    if (crop) $('result-dimensions').textContent = `${crop.width} × ${crop.height} px`;
    if (selection && mode === 'crop') {
      for (const key of ['x','y','width','height']) {
        const input = $(`crop-${key}`);
        input.max = key === 'x' ? crop.width - 1 : key === 'y' ? crop.height - 1 : crop[key];
        if (document.activeElement !== input) input.value = selection[key] - (key === 'x' || key === 'y' ? crop[key] : 0);
      }
    }
    cropOverlay();
  }
  function layout() {
    if (!pixels) return;
    const scale = Math.min(viewport.clientWidth / crop.width, viewport.clientHeight / crop.height) * zoom;
    const width = crop.width * scale, height = crop.height * scale;
    // Marge de desplaçament: les vores poden entrar dins de la vista per poder-hi pintar.
    const boundX = zoom > 1 ? Math.max(0, (width - viewport.clientWidth) / 2) + viewport.clientWidth * .45 : 0;
    const boundY = zoom > 1 ? Math.max(0, (height - viewport.clientHeight) / 2) + viewport.clientHeight * .45 : 0;
    offset.x = clamp(offset.x, -boundX, boundX); offset.y = clamp(offset.y, -boundY, boundY);
    Object.assign(canvas.style, { width: `${width}px`, height: `${height}px`, left: `calc(50% + ${offset.x}px)`, top: `calc(50% + ${offset.y}px)` });
    update();
  }
  function fit() { zoom = 1; offset = { x: 0, y: 0 }; layout(); }
  function resizeCanvas() { canvas.width = crop.width; canvas.height = crop.height; draw(); fit(); }
  function point(event, bounded = false) {
    const box = canvas.getBoundingClientRect();
    const p = { x: crop.x + (event.clientX - box.left) * crop.width / box.width, y: crop.y + (event.clientY - box.top) * crop.height / box.height };
    if (bounded) { p.x = clamp(p.x, crop.x, crop.x + crop.width); p.y = clamp(p.y, crop.y, crop.y + crop.height); }
    return p;
  }
  function showCursor(event) {
    if (!brushMode() || space || multiTouch || stroke?.action === 'pan' || event.pointerType === 'touch') { cursor.hidden = true; return; }
    const box = viewport.getBoundingClientRect(), diameter = size() * canvas.getBoundingClientRect().width / crop.width;
    Object.assign(cursor.style, { width: `${diameter}px`, height: `${diameter}px`, left: `${event.clientX - box.left}px`, top: `${event.clientY - box.top}px` });
    cursor.hidden = false;
  }
  function segment(from, to) {
    const radius = size() / 2, steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / Math.max(.5, radius / 4)));
    for (let i = 1; i <= steps; i++) {
      const changed = dab(pixels.data, original, pixels.width, pixels.height, from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps, radius, Number($('brush-softness').value) / 100, stroke.action === 'restore', crop);
      stroke.changed ||= changed;
    }
    paint();
  }
  function remember(before) { past.push(before); if (past.length > limit) past.shift(); future = []; }
  function changed() { dirty = true; update(); onChange(); }
  function restore(saved) {
    const resized = !sameRect(crop, saved.crop);
    writeAlpha(pixels.data, saved.alpha); crop = { ...saved.crop }; selection = null;
    if (resized) resizeCanvas(); else { draw(); layout(); }
  }
  function end(event, cancel = false) {
    if (!stroke || (event && event.pointerId !== stroke.id)) return;
    const previous = stroke; stroke = null;
    if (viewport.hasPointerCapture(previous.id)) viewport.releasePointerCapture(previous.id);
    if (previous.action === 'crop' && cancel) { selection = previous.selection; update(); }
    if (previous.before && previous.changed) {
      if (cancel) { writeAlpha(pixels.data, previous.before.alpha); paint(); }
      else { remember(previous.before); changed(); }
    }
  }
  function pan(dx, dy) { offset.x += dx; offset.y += dy; layout(); }
  const center = () => {
    const points = [...touches.values()];
    return { x: points.reduce((sum, p) => sum + p.x, 0) / points.length, y: points.reduce((sum, p) => sum + p.y, 0) / points.length };
  };
  function cropTo(to) {
    const from = stroke.start;
    selection = { x: Math.floor(Math.min(from.x, to.x)), y: Math.floor(Math.min(from.y, to.y)), width: 0, height: 0 };
    selection.width = Math.ceil(Math.max(from.x, to.x)) - selection.x;
    selection.height = Math.ceil(Math.max(from.y, to.y)) - selection.y;
    update();
  }
  viewport.addEventListener('pointerdown', event => {
    if (!pixels || ![0,1].includes(event.button)) return;
    const action = event.button === 1 || space || (mode === 'view' && zoom > 1) ? 'pan' : mode;
    if (action === 'view') return;
    event.preventDefault(); viewport.focus({ preventScroll: true });
    if (event.pointerType === 'touch') {
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (touches.size > 1 || multiTouch) {
        end(null, true); multiTouch = true;
        for (const id of touches.keys()) viewport.setPointerCapture(id);
        cursor.hidden = true; return;
      }
    }
    if (stroke) return;
    const p = point(event);
    if (action !== 'pan' && (p.x < crop.x || p.y < crop.y || p.x >= crop.x + crop.width || p.y >= crop.y + crop.height)) return;
    stroke = { id: event.pointerId, action, start: p, last: p, client: { x: event.clientX, y: event.clientY }, before: ['erase','restore'].includes(action) ? snapshot() : null, selection, changed: false };
    viewport.setPointerCapture(event.pointerId);
    if (action === 'crop') cropTo(p);
    else if (action !== 'pan') segment(p, p);
    showCursor(event);
  });
  viewport.addEventListener('pointermove', event => {
    if (!pixels) return;
    hovered = true;
    if (touches.has(event.pointerId)) {
      const before = center(); touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (multiTouch) { const after = center(); if (touches.size >= 2) pan(after.x - before.x, after.y - before.y); return; }
    }
    showCursor(event);
    if (!stroke || stroke.id !== event.pointerId) return;
    if (stroke.action === 'pan') {
      pan(event.clientX - stroke.client.x, event.clientY - stroke.client.y);
      stroke.client = { x: event.clientX, y: event.clientY };
    } else if (stroke.action === 'crop') cropTo(point(event, true));
    else { const p = point(event); segment(stroke.last, p); stroke.last = p; }
  });
  function pointerEnd(event, cancel = false) {
    if (stroke?.action === 'crop' && stroke.id === event.pointerId && !cancel) cropTo(point(event, true));
    end(event, cancel); touches.delete(event.pointerId);
    if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
    if (!touches.size) multiTouch = false;
  }
  viewport.addEventListener('pointerup', event => pointerEnd(event));
  viewport.addEventListener('pointercancel', event => pointerEnd(event, true));
  viewport.addEventListener('lostpointercapture', event => { if (!multiTouch) end(event); });
  viewport.addEventListener('pointerleave', () => { hovered = false; cursor.hidden = true; });
  viewport.addEventListener('auxclick', event => { if (event.button === 1) event.preventDefault(); });
  function setMode(next) { end(); mode = next; if (brushMode()) lastBrush = mode; if (mode !== 'crop') selection = null; update(); }
  function history(redo = false) {
    end(); const from = redo ? future : past, to = redo ? past : future;
    if (!from.length) return;
    to.push(snapshot()); if (mode === 'crop') mode = 'view'; restore(from.pop()); changed();
  }
  $('brush-undo').addEventListener('click', () => history());
  $('brush-redo').addEventListener('click', () => history(true));
  $('brush-reset').addEventListener('click', () => {
    end(); remember(snapshot()); mode = 'view'; restore({ alpha: baseline, crop: fullRect() }); fit(); dirty = false; update(); onChange();
  });
  $('brush-toggle').addEventListener('click', () => setMode(brushMode() ? 'view' : lastBrush));
  $('pan-toggle').addEventListener('click', () => setMode(mode === 'pan' ? 'view' : 'pan'));
  document.querySelectorAll('[data-brush-mode]').forEach(button => button.addEventListener('click', () => setMode(button.dataset.brushMode)));
  $('crop-toggle').addEventListener('click', () => {
    if (mode === 'crop') return setMode('view');
    setMode('crop'); selection = { ...crop }; fit();
  });
  $('crop-cancel').addEventListener('click', () => setMode('view'));
  $('crop-apply').addEventListener('click', () => {
    end(); if (!selection?.width || !selection.height || sameRect(selection, crop)) return;
    remember(snapshot()); crop = { ...selection }; selection = null; mode = 'view'; resizeCanvas(); changed();
  });
  for (const key of ['x','y','width','height']) $(`crop-${key}`).addEventListener('input', event => {
    if (!selection || event.target.value === '') return;
    const value = Number(event.target.value); if (!Number.isFinite(value)) return;
    selection[key] = key === 'x' || key === 'y' ? crop[key] + clamp(Math.round(value), 0, crop[key === 'x' ? 'width' : 'height'] - 1) : Math.max(1, Math.round(value));
    selection.width = clamp(selection.width, 1, crop.x + crop.width - selection.x);
    selection.height = clamp(selection.height, 1, crop.y + crop.height - selection.y); update();
  });
  for (const id of ['brush-size', 'brush-softness']) $(id).addEventListener('input', update);
  for (const [id, factor] of [['zoom-in', 2], ['zoom-out', .5], ['zoom-fit', 0]]) $(id).addEventListener('click', () => {
    end(); if (!factor) return fit();
    const next = clamp(zoom * factor, 1, 8); offset.x *= next / zoom; offset.y *= next / zoom; zoom = next; layout();
  });
  viewport.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); history(event.shiftKey); }
    const delta = { ArrowLeft: [40,0], ArrowRight: [-40,0], ArrowUp: [0,40], ArrowDown: [0,-40] }[event.key];
    if (delta && zoom > 1) { event.preventDefault(); pan(...delta); }
    if (event.key === 'Escape' && mode === 'crop') { event.preventDefault(); setMode('view'); }
  });
  window.addEventListener('keydown', event => {
    if (event.code === 'Space' && pixels && (hovered || document.activeElement === viewport) && !['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)) {
      event.preventDefault(); space = true; update();
    }
  });
  window.addEventListener('keyup', event => { if (event.code === 'Space' && space) { event.preventDefault(); space = false; update(); } });
  window.addEventListener('blur', () => { space = false; hovered = false; end(null, true); touches.clear(); multiTouch = false; update(); });
  new ResizeObserver(layout).observe(viewport);
  function clear() {
    revision++; end(null, true); cancelAnimationFrame(frame); frame = 0;
    pixels = original = baseline = crop = selection = null; past = []; future = []; mode = 'view'; dirty = space = hovered = multiTouch = false; touches.clear();
    viewport.hidden = tools.hidden = true; canvas.width = canvas.height = 1;
  }
  async function load(source, result) {
    clear(); const current = revision;
    const images = await Promise.allSettled([createImageBitmap(source), createImageBitmap(result)]);
    if (current !== revision || images.some(item => item.status === 'rejected')) {
      images.forEach(item => { if (item.status === 'fulfilled') item.value.close(); });
      if (current === revision) throw new Error('No s’ha pogut preparar el retoc.');
      return false;
    }
    const [input, cutout] = images.map(item => item.value);
    canvas.width = input.width; canvas.height = input.height;
    context.drawImage(input, 0, 0); pixels = context.getImageData(0, 0, canvas.width, canvas.height); original = pixels.data.slice();
    context.clearRect(0, 0, canvas.width, canvas.height); context.drawImage(cutout, 0, 0);
    baseline = readAlpha(context.getImageData(0, 0, canvas.width, canvas.height).data); writeAlpha(pixels.data, baseline);
    crop = fullRect(); input.close(); cutout.close(); limit = Math.max(2, Math.min(10, Math.floor(32 * 1024 ** 2 / baseline.length)));
    viewport.hidden = tools.hidden = false; resizeCanvas();
    $('brush-note').textContent = `Pots desfer fins a ${limit} accions, inclosos els retalls. Amb zoom, arrossega en mode «Mou la imatge» o mantén espai mentre arrossegues amb el pinzell.`;
    return true;
  }
  function toBlob() {
    end(); if (!pixels) return Promise.reject(new Error('No hi ha cap resultat per descarregar.'));
    if (mode === 'crop' && selection && !sameRect(selection, crop)) return Promise.reject(new Error('Aplica o cancel·la el retall abans de descarregar.'));
    draw(); return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No s’ha pogut generar el PNG.')), 'image/png'));
  }
  return { clear, load, toBlob };
}
