import { cross, distance, fullFrame, projection, validCrop } from './geometry.js';

function grayscale(frame) {
  const {data, width, height} = frame;
  const gray = new Uint8Array(width*height);
  for (let i=0; i<gray.length; i++) {
    gray[i] = (77*data[4*i] + 150*data[4*i+1] + 29*data[4*i+2]) >> 8;
  }
  return gray;
}

// Zwei kleine Boxfilter überbrücken die dünnen dunklen Textzeilen im Papier.
function smooth(gray, w) {
  const temp = new Uint8Array(gray.length);
  const out = gray.slice();
  for (let pass=0; pass<2; pass++) {
    for (let row=0; row<gray.length; row+=w) {
      temp[row] = out[row];
      temp[row+w-1] = out[row+w-1];
      for (let i=row+1; i<row+w-1; i++) temp[i] = (out[i-1]+out[i]*2+out[i+1]) >> 2;
    }
    for (let i=w; i<gray.length-w; i++) out[i] = (temp[i-w]+temp[i]*2+temp[i+w]) >> 2;
  }
  return out;
}

// Maximale Varianz zwischen zwei Helligkeitsklassen (Otsu).
function threshold(values) {
  const histogram = new Uint32Array(256);
  let total = 0;
  for (let i=0; i<values.length; i++) {
    histogram[values[i]]++;
    total += values[i];
  }
  let sum = 0, count = 0, maximum = 0, best = 255;
  for (let i=0; i<255; i++) {
    sum += histogram[i]*i;
    count += histogram[i];
    const rest = values.length - count;
    if (!count || !rest) continue;
    const dark = sum/count, light = (total-sum)/rest;
    const score = count*rest*(light-dark)**2;
    if (score > maximum) {
      maximum = score;
      best = (light+dark)/2;
    }
  }
  return best;
}

// Die äußersten Pixel jeder Zeile reichen für die konvexe Hülle aus.
function quadrilateral(left, right, w, h) {
  function chain(xs, direction) {
    const result = [];
    for (let y=0; y<h; y++) {
      if (right[y] < 0) continue;
      const p = {x:(xs[y]+0.5)/w, y:(y+0.5)/h};
      while (result.length >= 2 && direction*cross(result.at(-2),result.at(-1),p) <= 0) result.pop();
      result.push(p);
    }
    return result;
  }
  const boundary = [...chain(right, 1), ...chain(left, -1).reverse()];
  // Für jede Diagonale bilden die beiden entferntesten Punkte je Seite
  // das größte Viereck. So beeinflussen Rundungen der Ecken lange Kanten kaum.
  let hull = [], bestArea = 0;
  for (let i=0; i<boundary.length-3; i++) {
    for (let j=i+2; j<boundary.length-1; j++) {
      const a = boundary[i], c = boundary[j];
      let negative = 0, positive = 0, b, d;
      for (let k=i+1; k<boundary.length; k++) {
        const p = boundary[k], area = cross(a,c,p);
        if (k < j && area < negative) { negative = area; b = p; }
        if (k > j && area > positive) { positive = area; d = p; }
      }
      if (b && d && positive-negative > bestArea) {
        hull = [a,b,c,d];
        bestArea = positive-negative;
      }
    }
  }
  if (!validCrop(hull)) return null;
  const start = hull.reduce((best,p,i) => p.x+p.y < hull[best].x+hull[best].y ? i : best, 0);
  return hull.slice(start).concat(hull.slice(0,start));
}

function paper(gray, w, h) {
  const blurred = smooth(gray, w);
  const cut = threshold(blurred);
  const queue = new Int32Array(w*h);
  const visited = new Uint8Array(w*h);
  const left = new Int32Array(h), right = new Int32Array(h);
  let best = null, bestScore = 0;
  function enqueue(i, tail) {
    if (!visited[i] && blurred[i] > cut) {
      queue[tail++] = i;
      visited[i] = 1;
    }
    return tail;
  }
  for (let start=0; start<w*h; start++) {
    if (visited[start] || blurred[start] <= cut) continue;
    let tail = enqueue(start, 0);
    for (let head=0; head<tail; head++) {
      const i = queue[head], x = i%w;
      if (x > 0) tail = enqueue(i-1, tail);
      if (x < w-1) tail = enqueue(i+1, tail);
      if (i >= w) tail = enqueue(i-w, tail);
      if (i < w*(h-1)) tail = enqueue(i+w, tail);
    }
    if (tail < w*h*0.055) continue;
    left.fill(w);
    right.fill(-1);
    for (let j=0; j<tail; j++) {
      const i = queue[j], y = Math.floor(i/w), x = i%w;
      left[y] = Math.min(left[y], x);
      right[y] = Math.max(right[y], x);
    }
    const corners = quadrilateral(left, right, w, h);
    if (!corners) continue;
    const [a,b,c,d] = corners;
    const area = (cross(a,b,c)+cross(a,c,d))/2;
    const fill = tail/(area*w*h);
    if (fill < 0.55 || fill > 1.16 || area > 0.94) continue;
    // Ein helles Objekt muss auf allen vier Seiten einen Rand zur Unterlage haben.
    let edgeScore = 0;
    const sample = (x,y) => {
      const col = Math.min(w-1,Math.max(0,Math.round(x)));
      const row = Math.min(h-1,Math.max(0,Math.round(y)));
      return gray[row*w+col];
    };
    for (let j=0; j<4; j++) {
      const p = corners[j], q = corners[(j+1)%4];
      const dx = (q.x-p.x)*w, dy = (q.y-p.y)*h, len = Math.hypot(dx,dy);
      const nx = -dy*3/len, ny = dx*3/len;
      let hits = 0;
      for (let step=1; step<=16; step++) {
        const x = p.x*w-0.5+dx*step/17, y = p.y*h-0.5+dy*step/17;
        if (x<3 || x>w-4 || y<3 || y>h-4) continue;
        const inside = Math.max(sample(x+nx,y+ny), sample(x+nx*2,y+ny*2));
        if (inside-sample(x-nx,y-ny) > 16) hits++;
      }
      if (hits < 6) { edgeScore = 0; break; }
      edgeScore += hits;
    }
    const score = area*edgeScore;
    if (score > bestScore) { best = {corners, area, edgeScore}; bestScore = score; }
  }
  return best;
}

// Helligkeitsprofil in Papierkoordinaten, damit kleine Kamerabewegungen das
// Warnsignal für ähnliche Belege nicht sofort aufheben. Keine Rohbilder behalten.
function inspect(gray, w, h, points) {
  const [xx,xy,xc,yx,yy,yc,g,k] = projection(points);
  const bins = new Float32Array(12*20);
  let brightness=0, edges=0, strong=0, energy=0, detail=0;
  const count = 96*160;
  for (let y=0; y<160; y++) {
    const v = 0.04+0.92*(y+0.5)/160;
    for (let x=0; x<96; x++) {
      const u = 0.04+0.92*(x+0.5)/96, z = g*u+k*v+1;
      const px = Math.min(w-2, Math.max(1, Math.floor(w*(xx*u+xy*v+xc)/z)));
      const py = Math.min(h-2, Math.max(1, Math.floor(h*(yx*u+yy*v+yc)/z)));
      const i = py*w + px, value = gray[i];
      bins[(y>>3)*12+(x>>3)] += value/64;
      brightness += value;
      const gradient = Math.max(Math.abs(gray[i+1]-value), Math.abs(gray[i+w]-value));
      if (gradient > 12) {
        edges++;
        if (gradient > 35) strong++;
        energy += gradient;
        detail += Math.abs(4*value-gray[i-1]-gray[i+1]-gray[i-w]-gray[i+w]);
      }
    }
  }
  const mean = brightness/count;
  for (let i=0; i<bins.length; i++) bins[i] -= mean;
  let quality = 'steady';
  if (mean < 108) quality = 'darkImage';
  else if (edges < count*0.009 || strong < count*0.002 || detail < energy*0.55) quality = 'blurred';
  return {quality, fingerprint:bins};
}

export function detect(frame) {
  const {width:w, height:h} = frame;
  const gray = grayscale(frame);
  const found = paper(gray,w,h);
  const corners = found?.corners || null;
  const info = inspect(gray, w, h, corners || fullFrame());
  if (!found) info.quality = 'findPaper';
  else if (found.area < 0.16 || corners.some((p,i) => distance(p,corners[(i+1)%4]) < 0.14)) info.quality = 'closer';
  else if (found.edgeScore < 44 || corners.some(p => Math.min(p.x,p.y,1-p.x,1-p.y) < 0.025)) info.quality = 'showEdges';
  return {corners, ...info};
}

function difference(a,b) {
  let total = 0;
  for (let i=0; i<a.length; i++) total += Math.abs(a[i]-b[i]);
  return total/a.length;
}

export const similar = (a,b) => difference(a,b) < 5;

// Stabile Zeit und Bildanzahl sind beide nötig. Gegen die erste Aufnahme der
// Serie prüfen, damit langsame Bewegungen nicht als Stillstand gelten.
export class Stability {
  reset() {
    this.first = null;
  }
  update(info, time) {
    if (info.quality !== 'steady' || !info.corners) { this.reset(); return 0; }
    if (!this.first || time-this.lastTime > 650 ||
        info.corners.some((p,i) => distance(p,this.first.corners[i]) > 0.018) ||
        difference(info.fingerprint,this.first.fingerprint) > 9) {
      this.first = info;
      this.since = time;
      this.count = 0;
    }
    this.lastTime = time;
    this.count++;
    return Math.min(1, (time-this.since)/1000, this.count/5);
  }
}
