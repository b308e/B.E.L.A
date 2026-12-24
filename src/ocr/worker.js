// Klassischer Worker für die lokale Emscripten-Ausgabe. Ein Scan je Worker.
// Der Worker akzeptiert nur den bereits von der App neu erzeugten PNG-Blob.
const assets = new URL('../../vendor/ocr/',self.location.href);
async function resource(name) {
  const response = await fetch(new URL(name,assets),{mode:'same-origin',redirect:'error'});
  if (!response.ok) throw new Error('ocrResource');
  return new Uint8Array(await response.arrayBuffer());
}

function readLines(tsv) {
  const lines = [];
  let previous;
  for (const row of tsv.split('\n')) {
    if (!row.startsWith('5\t')) continue;
    const columns = row.split('\t');
    const word = columns[11]?.trim();
    if (!word) continue;
    const key = columns.slice(1,5).join('.');
    if (key !== previous) {
      if (lines.length >= 400) throw new Error('ocrLimit');
      lines.push({text:'',confidence:100});
      previous = key;
    }
    const line = lines.at(-1);
    line.text += (line.text ? ' ' : '') + word;
    if (line.text.length > 512) throw new Error('ocrLimit');
    // Schon ein unsicheres Wort soll eine Kontrolle der Zeile auslösen.
    line.confidence = Math.min(line.confidence,Math.max(0,Number(columns[10]) || 0));
  }
  return lines;
}

self.onmessage = async ({data}) => {
  let core, api;
  try {
    if (!(data instanceof Blob) || data.type !== 'image/png' || data.size > 20*1024*1024) {
      throw new Error('ocrLimit');
    }
    self.postMessage({stage:'ocrLoading'});
    importScripts(new URL('tesseract-core-lstm.js',assets).href);
    const [wasmBinary,language] = await Promise.all([
      resource('tesseract-core-lstm.wasm'), resource('deu.traineddata')
    ]);
    self.postMessage({stage:'ocrStarting'});
    let reported = -1;
    core = await TesseractCore({
      wasmBinary, print() {}, printErr() {},
      TesseractProgress(value) {
        const percent = Math.max(0,Math.min(99,Math.floor((value-30)*100/70)));
        if (percent > reported) {
          reported = percent;
          self.postMessage({stage:'ocrReading',percent});
        }
      }
    });
    core.FS.writeFile('/deu.traineddata',language);
    core.FS.writeFile('/receipt.config','tessedit_pageseg_mode 6\nuser_defined_dpi 300\n');
    api = new core.TessBaseAPI();
    if (api.Init(null,'deu',1,'/receipt.config') !== 0) throw new Error('ocrInit');
    core.FS.unlink('/deu.traineddata');
    core.FS.writeFile('/input',new Uint8Array(await data.arrayBuffer()));
    if (api.SetImageFile(1,0) !== 0) throw new Error('ocrImage');
    core.FS.unlink('/input');
    self.postMessage({stage:'ocrReading',percent:0});
    if (api.Recognize(null) !== 0) throw new Error('ocrFailed');
    const lines = readLines(api.GetTSVText());
    self.postMessage({lines});
  } catch (error) {
    self.postMessage({error:error.message === 'ocrLimit' ? 'ocrLimit' : 'ocrFailed'});
  } finally {
    if (api) { api.End(); core.destroy(api); }
    self.close();
  }
};
