import { distance, fitSize, projection, validCrop } from './geometry.js';

// Lokale Helligkeit des Papiers aus einem Integralbild. Helle Schatten ausgleichen,
// aber auch in größeren schwarzen Textflächen den dunklen Kern erhalten.
function enhance(data, width, height) {
  const stride = width + 1;
  const sums = new Uint32Array(stride * (height + 1));
  for (let y=0, i=0; y<height; y++) {
    let line = 0;
    for (let x=0; x<width; x++, i+=4) {
      const luma = (77*data[i] + 150*data[i+1] + 29*data[i+2]) >> 8;
      data[i] = luma;
      line += luma;
      sums[(y+1)*stride+x+1] = sums[y*stride+x+1] + line;
    }
  }
  const r = Math.max(12, Math.round(Math.min(width, height)/30));
  for (let y=0, i=0; y<height; y++) {
    const top = Math.max(0,y-r), bottom = Math.min(height,y+r+1);
    for (let x=0; x<width; x++, i+=4) {
      const left = Math.max(0,x-r), right = Math.min(width,x+r+1);
      const sum = sums[bottom*stride+right] - sums[top*stride+right]
                - sums[bottom*stride+left] + sums[top*stride+left];
      const paper = Math.max(140, sum/((right-left)*(bottom-top)));
      const value = 250 + (data[i]-paper)*1.75;
      data[i] = data[i+1] = data[i+2] = value;
    }
  }
}

export function rectify(frame, corners, contrast) {
  if (!validCrop(corners)) throw new RangeError('crop');
  const {width:w, height:h, data:src} = frame;
  const [a,b,c,d] = corners.map(p => ({x:p.x*w, y:p.y*h}));
  const size = fitSize(Math.max(distance(a,b), distance(c,d)), Math.max(distance(a,d), distance(b,c)));
  const {width, height} = size;
  const [xx,xy,xc,yx,yy,yc,g,k] = projection(corners);
  const data = new Uint8ClampedArray(width*height*4);
  // Rückwärtsabbildung der Pixelzentren mit bilinearer Interpolation.
  for (let y=0, i=0; y<height; y++) {
    const v = (y+0.5)/height;
    for (let x=0; x<width; x++, i+=4) {
      const u = (x+0.5)/width, z = g*u+k*v+1;
      const sx = Math.min(w-1, Math.max(0, (xx*u+xy*v+xc)*w/z-0.5));
      const sy = Math.min(h-1, Math.max(0, (yx*u+yy*v+yc)*h/z-0.5));
      const x0 = Math.floor(sx), y0 = Math.floor(sy);
      const fx = sx-x0, fy = sy-y0;
      const left = (y0*w + x0)*4, right = left + (x0 < w-1 ? 4 : 0);
      const down = y0 < h-1 ? w*4 : 0;
      for (let j=0; j<3; j++) {
        const top = src[left+j]*(1-fx) + src[right+j]*fx;
        const bottom = src[left+down+j]*(1-fx) + src[right+down+j]*fx;
        data[i+j] = top*(1-fy) + bottom*fy;
      }
      data[i+3] = 255;
    }
  }
  if (contrast) enhance(data, width, height);
  return {...size, data};
}
