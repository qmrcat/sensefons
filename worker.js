// Worker propi: la inferència no bloqueja els botons ni el desplaçament.
import { preload, removeBackground } from './vendor/background-removal.mjs';

let ready = false;
self.onmessage = async ({ data: file }) => {
  try {
    const config = {
      model: 'small', device: 'cpu', proxyToWorker: false,
      output: { format: 'image/png' },
      progress: (key, current, total) => self.postMessage({ type: 'progress', key, current, total })
    };
    if (!ready) {
      self.postMessage({ type: 'loading' });
      await preload(config);
      ready = true;
    }
    // Tots els recursos i la sessió estan preparats; ara comença el retall.
    self.postMessage({ type: 'ready' });
    const cutout = await removeBackground(file, config);
    // Respecta també la transparència que ja tenia la imatge original.
    const [original, mask] = await Promise.all([createImageBitmap(file), createImageBitmap(cutout)]);
    const canvas = new OffscreenCanvas(original.width, original.height);
    const context = canvas.getContext('2d');
    context.drawImage(original, 0, 0);
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(mask, 0, 0);
    original.close(); mask.close();
    self.postMessage({ type: 'done', blob: await canvas.convertToBlob({ type: 'image/png' }) });
  } catch (error) {
    self.postMessage({ type: 'error', message: error.message || String(error) });
  }
};
