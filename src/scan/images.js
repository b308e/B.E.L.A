import { fitSize } from './geometry.js';

const MAX_FILE = 16*1024*1024;
const MAX_HEADER = 1024*1024;

function checkedSize(type, width, height) {
  if (width > 10000 || height > 10000 || width*height > 24000000) throw new Error('largePhoto');
  if (Math.min(width,height) < 64 || Math.max(width,height) > 16*Math.min(width,height)) {
    throw new Error('smallPhoto');
  }
  return {type, width, height};
}

// Vor dem Decodieren die tatsächlichen Bildmaße lesen, nicht der Dateiendung vertrauen.
export async function inspectFile(file) {
  if (file.size > MAX_FILE) throw new Error('largePhoto');
  const bytes = new Uint8Array(await file.slice(0,MAX_HEADER).arrayBuffer());
  const view = new DataView(bytes.buffer);
  // Manche Decoder zeigen auch abgebrochene Dateien als leeres oder halbes Bild.
  const endsWith = async signature => {
    const tail = new Uint8Array(await file.slice(-signature.length).arrayBuffer());
    return signature.every((v,i) => tail[i] === v);
  };
  if ([137,80,78,71,13,10,26,10].every((v,i) => bytes[i] === v)) {
    if (bytes.length < 33 || view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) {
      throw new Error('invalidPhoto');
    }
    const size = checkedSize('image/png',view.getUint32(16),view.getUint32(20));
    for (let i=33; i+8<=bytes.length;) {
      const tag = view.getUint32(i+4);
      if (tag === 0x6163544c) break; // keine animierten PNGs
      if (tag === 0x49444154) {
        if (i+view.getUint32(i)+24 > file.size) break;
        if (await endsWith([0,0,0,0,73,69,78,68,174,66,96,130])) return size;
        break;
      }
      i += view.getUint32(i)+12;
    }
  } else if (bytes[0] === 255 && bytes[1] === 216) {
    let size;
    for (let i=2; i+4<=bytes.length;) {
      if (bytes[i++] !== 255) break;
      while (bytes[i] === 255) i++;
      const marker = bytes[i++];
      if (marker === 0xda && size) {
        if (await endsWith([255,217])) return size;
        break;
      }
      if (i+2 > bytes.length) break;
      const length = view.getUint16(i);
      if (length < 2 || i+length > bytes.length) break;
      if (marker >= 0xc0 && marker <= 0xc2) {
        if (size || length < 8) break;
        size = checkedSize('image/jpeg',view.getUint16(i+5),view.getUint16(i+3));
      }
      i += length;
    }
  }
  throw new Error('invalidPhoto');
}

export function release(canvas) {
  if (canvas) canvas.width = canvas.height = 0;
}

export function drawImage(source, w, h, canvas = document.createElement('canvas'), limit) {
  const size = fitSize(w,h,limit);
  if (canvas.width !== size.width) canvas.width = size.width;
  if (canvas.height !== size.height) canvas.height = size.height;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,size.width,size.height);
  ctx.drawImage(source,0,0,size.width,size.height);
  return canvas;
}

export async function decodeFile(file) {
  const {type,width,height} = await inspectFile(file);
  const original = file.slice(0,file.size,type);
  const url = URL.createObjectURL(original);
  const img = new Image();
  try {
    img.src = url;
    await img.decode();
    // Die EXIF-Ausrichtung kann Breite und Höhe vertauschen.
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!((w===width && h===height) || (w===height && h===width))) throw new Error('invalidPhoto');
    return {image:drawImage(img,w,h), original};
  } finally {
    URL.revokeObjectURL(url);
    img.removeAttribute('src');
  }
}

export function rotateImage(source) {
  const canvas = document.createElement('canvas');
  canvas.width = source.height;
  canvas.height = source.width;
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width,0);
  ctx.rotate(Math.PI/2);
  ctx.drawImage(source,0,0);
  return canvas;
}

export function pixels(canvas) {
  return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
}

export function png(canvas) {
  return new Promise((resolve,reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(new Error('scanFailed'));
  }, 'image/png'));
}
