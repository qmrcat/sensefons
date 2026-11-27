import { createEditor } from './editor.js';
const $ = id => document.getElementById(id);
const ui = Object.fromEntries(['file','dropzone','upload-prompt','original','result-stage','result-placeholder','file-info','remove','download','replace','cancel','status','status-title','status-detail','progress','theme','theme-label','loading-dialog','loading-title','loading-detail','loading-progress','loading-cancel'].map(id => [id, $(id)]));
const state = { file: null, input: null, originalURL: '', resultURL: '', busy: false, loading: false, worker: null, engineReady: false, timer: null, version: 0, exporting: false, operation: 0 };
const editor = createEditor(() => status('Canvis aplicats', 'La descàrrega PNG inclourà els retocs i el retall que veus a la imatge.'));
const MAX_SIDE = 2560, MAX_BYTES = 30 * 1024 ** 2;
const outputName = name => `${name.replace(/\.[^.]+$/, '') || 'imatge'}_sense_fons.png`;
const formatBytes = bytes => `${(bytes / 1024 ** 2).toLocaleString('ca', { maximumFractionDigits: 1 })} MB`;

function status(title, detail, error = false) {
  ui['status-title'].textContent = title;
  ui['status-detail'].textContent = detail;
  ui.status.classList.toggle('error', error);
}
function downloadPopup(title, detail, percent) {
  if (!title) { if (ui['loading-dialog'].open) ui['loading-dialog'].close(); return; }
  ui['loading-title'].textContent = title;
  ui['loading-detail'].textContent = detail;
  if (percent == null) ui['loading-progress'].removeAttribute('value');
  else ui['loading-progress'].value = percent;
  if (!ui['loading-dialog'].open) ui['loading-dialog'].showModal();
}
function cancelProcess() {
  stopWorker();
  status('Procés cancel·lat', 'La imatge continua preparada. Pots tornar-ho a provar.');
}
function controls() {
  ui.remove.disabled = !state.input || state.busy || state.loading || state.exporting;
  ui.download.disabled = !state.resultURL || state.busy || state.loading || state.exporting;
  ui.replace.disabled = ui.dropzone.disabled = state.busy || state.loading || state.exporting;
  ui.cancel.hidden = !state.busy;
  ui.progress.hidden = !state.busy;
  ui['result-stage'].setAttribute('aria-busy', String(state.busy));
}
function releaseURL(key) {
  if (state[key]) URL.revokeObjectURL(state[key]);
  state[key] = '';
}
function clearResult() {
  releaseURL('resultURL');
  editor.clear();
  ui['result-placeholder'].hidden = false;
}
function finish() {
  downloadPopup();
  clearTimeout(state.timer);
  state.busy = false;
  controls();
}
function stopWorker() {
  state.operation++;
  if (state.busy && !state.resultURL) editor.clear();
  state.worker?.terminate();
  state.worker = null;
  state.engineReady = false;
  finish();
}
function fail(message) {
  stopWorker();
  status('No s’ha pogut treure el fons', message, true);
}

async function selectFile(file) {
  if (!file || state.busy || state.loading || state.exporting) return;
  const version = ++state.version;
  state.loading = true;
  state.file = state.input = null;
  clearResult(); releaseURL('originalURL');
  ui.original.hidden = true;
  ui.original.removeAttribute('src');
  ui['upload-prompt'].hidden = false;
  ui.replace.hidden = true;
  ui.dropzone.classList.remove('has-image');
  ui['file-info'].textContent = 'Comprovant la imatge…';
  controls();
  let tempURL = '';
  try {
    if (!/\.(jpe?g|png|webp|avif)$/i.test(file.name) && !/^image\/(jpeg|png|webp|avif)$/.test(file.type)) throw new Error('Tria una imatge JPG, PNG, WebP o AVIF.');
    if (!file.size || file.size > MAX_BYTES) throw new Error('El fitxer ha de tenir contingut i no pot superar els 30 MB.');
    status('Preparant la imatge', 'Comprovant el format i les dimensions.');
    tempURL = URL.createObjectURL(file);
    const image = new Image();
    image.src = tempURL;
    await image.decode();
    if (image.naturalWidth * image.naturalHeight > 60_000_000) throw new Error('La imatge supera els 60 megapíxels. Redueix-la abans de carregar-la.');
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('No hi ha prou memòria per preparar la imatge. Prova un fitxer més petit.');
    if (version !== state.version) return;
    state.file = file; state.input = blob;
    state.originalURL = URL.createObjectURL(blob);
    ui.original.src = state.originalURL;
    ui.original.hidden = false;
    ui['upload-prompt'].hidden = true;
    ui.replace.hidden = false;
    ui.dropzone.classList.add('has-image');
    ui['file-info'].textContent = `${file.name} · ${formatBytes(file.size)} · Sortida: ${canvas.width} × ${canvas.height} px${scale < 1 ? ' (reduïda)' : ''}`;
    status('Imatge preparada', 'Prem «Treu el fons» per començar.');
  } catch (error) {
    ui['file-info'].textContent = 'Tria una altra imatge per tornar-ho a provar.';
    status('No hem pogut obrir la imatge', error.name === 'EncodingError' ? 'El navegador no pot llegir aquest fitxer. Converteix-lo a JPG o PNG.' : error.message, true);
  } finally {
    if (tempURL) URL.revokeObjectURL(tempURL);
    state.loading = false;
    controls();
    ui.file.value = '';
  }
}

function start() {
  if (!state.input || state.busy || state.loading || state.exporting) return;
  if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) {
    status('Cal un navegador més recent', 'Aquesta eina necessita Workers i OffscreenCanvas. Actualitza Firefox, Chrome, Edge o Safari.', true);
    return;
  }
  clearResult(); state.busy = true; controls();
  const operation = ++state.operation;
  ui.progress.removeAttribute('value');
  status('Preparant l’eliminació del fons', 'La primera descàrrega del model pot trigar uns minuts.');
  try {
    if (!state.engineReady) downloadPopup('Carregant la biblioteca…', 'Carregant la biblioteca JavaScript. Després es prepararan el motor i el model d’IA.');
    state.worker ??= new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    state.worker.onerror = event => { event.preventDefault(); fail('No s’ha pogut carregar el motor. Comprova la connexió i obre la web amb HTTP o HTTPS (no amb file://).'); };
    state.worker.onmessage = async ({ data }) => {
      if (!state.busy || operation !== state.operation) return;
      if (data.type === 'loading') {
        downloadPopup('Preparant el motor i el model…', 'Biblioteca carregada. Comprovant i descarregant els recursos necessaris.');
      } else if (data.type === 'ready') {
        state.engineReady = true;
        downloadPopup();
        ui.cancel.focus({ preventScroll: true });
      } else if (data.type === 'progress') {
        const downloading = data.key.startsWith('fetch:');
        const percent = data.total ? Math.round(data.current / data.total * 100) : 0;
        if (downloading) {
          ui.progress.value = percent;
          const resource = data.key.includes('/models/') ? 'Model d’IA' : data.key.endsWith('.wasm') ? 'Motor WebAssembly' : 'Biblioteca del motor';
          const detail = `${resource}: ${percent}% · ${formatBytes(data.current)} de ${formatBytes(data.total)}. Cada recurs té el seu progrés.`;
          status('Descarregant el motor d’IA', detail);
          downloadPopup(percent === 100 ? 'Preparant els recursos…' : 'Descarregant els recursos…', detail, percent);
        } else {
          ui.progress.removeAttribute('value');
          status('Traient el fons…', 'La imatge es processa al teu dispositiu. Pots cancel·lar quan vulguis.');
        }
      } else if (data.type === 'done') {
        try {
          const ready = await editor.load(state.input, data.blob);
          if (!ready || !state.busy || operation !== state.operation) return;
          state.resultURL = URL.createObjectURL(data.blob);
          ui['result-placeholder'].hidden = true;
          finish();
          status('Ja la tens, sense fons!', 'Pots retocar les vores o descarregar el PNG.');
          ui.download.focus({ preventScroll: true });
        } catch (error) { editor.clear(); fail(error.message); }
      } else if (data.type === 'error') {
        console.error('Error del motor:', data.message);
        fail('Comprova la connexió i torna-ho a provar. Si persisteix, prova una imatge més petita o un altre navegador.');
      }
    };
    state.worker.postMessage(state.input);
    state.timer = setTimeout(() => fail('El procés ha superat els 5 minuts. Comprova la connexió o prova una imatge més petita.'), 300_000);
  } catch (error) { fail(error.message); }
}

function updateTheme() {
  const light = document.documentElement.dataset.theme === 'light';
  ui['theme-label'].textContent = light ? 'Tema fosc' : 'Tema clar';
  ui.theme.setAttribute('aria-label', `Activa el tema ${light ? 'fosc' : 'clar'}`);
}
ui.theme.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('sense-fons-theme', theme); } catch {}
  updateTheme();
});
updateTheme();
for (const button of [ui.dropzone, ui.replace]) button.addEventListener('click', () => ui.file.click());
ui.file.addEventListener('change', () => selectFile(ui.file.files[0]));
// Evita que un fitxer arrossegat fora del requadre substitueixi la pàgina.
for (const eventName of ['dragover', 'drop']) window.addEventListener(eventName, event => event.preventDefault());
ui.dropzone.addEventListener('dragover', () => { if (!state.busy) ui.dropzone.classList.add('dragover'); });
ui.dropzone.addEventListener('dragleave', () => ui.dropzone.classList.remove('dragover'));
ui.dropzone.addEventListener('drop', event => {
  ui.dropzone.classList.remove('dragover');
  if (event.dataTransfer.files.length > 1) return status('Una imatge cada vegada', 'Arrossega només el fitxer que vols processar.', true);
  selectFile(event.dataTransfer.files[0]);
});
ui.remove.addEventListener('click', start);
for (const button of [ui.cancel, ui['loading-cancel']]) button.addEventListener('click', cancelProcess);
ui['loading-dialog'].addEventListener('cancel', event => { event.preventDefault(); cancelProcess(); });
ui.download.addEventListener('click', async () => {
  if (!state.resultURL || state.exporting) return;
  state.exporting = true; controls();
  const filename = outputName(state.file.name);
  try {
    const blob = await editor.toBlob(), url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = filename;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    status('PNG preparat per descarregar', `${filename} · ${formatBytes(blob.size)}`);
  } catch (error) { status('No s’ha pogut descarregar', error.message, true); }
  finally { state.exporting = false; controls(); }
});
document.querySelectorAll('[data-bg]').forEach(button => button.addEventListener('click', () => {
  const bg = button.dataset.bg;
  ui['result-stage'].classList.toggle('checker', bg === 'transparent');
  ui['result-stage'].style.backgroundColor = bg === 'transparent' ? '' : bg === 'white' ? '#fff' : '#171b19';
  document.querySelectorAll('[data-bg]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
}));
window.addEventListener('pagehide', () => { stopWorker(); });

// Els accessos de l’editor i del peu obren la mateixa ajuda.
function openControlsHelp() {
  const help = document.getElementById('controls-help');
  help.open = true;
  help.querySelector('summary').focus({ preventScroll: true });
}
document.querySelectorAll('[data-controls-help]').forEach(link => link.addEventListener('click', openControlsHelp));
