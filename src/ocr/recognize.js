// Ein Auftrag besitzt einen eigenen Worker. Der Abbruch wirkt auch mitten in WASM.
export function recognize(blob, signal, progress) {
  return new Promise((resolve,reject) => {
    if (signal.aborted) { reject(new Error('ocrCancelled')); return; }
    if (!window.Worker || !window.WebAssembly) { reject(new Error('ocrUnavailable')); return; }
    const worker = new Worker(new URL('./worker.js',import.meta.url));
    const timeout = setTimeout(() => finish('ocrTimeout'),90000);
    function cancel() { finish('ocrCancelled'); }
    function finish(error,lines) {
      clearTimeout(timeout);
      signal.removeEventListener('abort',cancel);
      worker.onmessage = worker.onerror = worker.onmessageerror = null;
      worker.terminate();
      if (error) reject(new Error(error));
      else resolve(lines);
    }
    signal.addEventListener('abort',cancel,{once:true});
    worker.onerror = worker.onmessageerror = event => {
      event.preventDefault();
      finish('ocrFailed');
    };
    worker.onmessage = ({data}) => {
      if (data.stage) progress(data.stage,data.percent);
      else if (data.error) finish(data.error);
      else finish(null,data.lines);
    };
    try { worker.postMessage(blob); }
    catch { finish('ocrFailed'); }
  });
}
