import { detect } from './detect.js';
import { pixels } from './images.js';
import { rectify } from './process.js';

// Nur ein Auftrag gleichzeitig. Beim Wechsel von Livebild zu Aufnahme wird ein
// noch laufender Auftrag verworfen. Ältere Browser nutzen den lokalen Ersatzweg.
export class Processor {
  #worker;
  #cancel;
  #fallback = false;

  stop() {
    this.#cancel?.();
    this.#worker?.terminate();
    this.#worker = null;
  }

  async run(canvas, corners, contrast) {
    if (this.#cancel) throw new Error('busy');
    if (!this.#fallback && !this.#worker) {
      try {
        this.#worker = new Worker(new URL('./worker.js',import.meta.url), {type:'module'});
      } catch { this.#fallback = true; }
    }
    if (!this.#fallback) {
      const worker = this.#worker;
      const result = await new Promise((resolve,reject) => {
        const finish = (value, failed) => {
          clearTimeout(timeout);
          this.#cancel = null;
          worker.onmessage = worker.onerror = worker.onmessageerror = null;
          if (failed) reject(new Error('scanFailed'));
          else resolve(value);
        };
        const timeout = setTimeout(() => this.stop(), 12000);
        this.#cancel = () => finish(null,true);
        worker.onmessage = event => finish(event.data, event.data.error);
        const fallback = event => {
          event?.preventDefault();
          this.#fallback = true;
          worker.terminate();
          this.#worker = null;
          finish(null,false);
        };
        worker.onerror = worker.onmessageerror = fallback;
        // Auch beim großen Zuschnitt nur einen Eingangspuffer halten. Wenn der
        // Worker ausfällt, sind die Pixel weiterhin auf dem Quellcanvas vorhanden.
        try {
          const {width,height,data} = pixels(canvas);
          worker.postMessage({frame:{width,height,data},corners,contrast},[data.buffer]);
        } catch { fallback(); }
      });
      if (result) return result;
    }
    const frame = pixels(canvas);
    return corners ? rectify(frame,corners,contrast) : detect(frame);
  }
}
