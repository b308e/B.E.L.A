// Alle Eckpunkte sind auf das Bild normiert. Reihenfolge ab links oben im Uhrzeigersinn.
export const fullFrame = () => [{x:0,y:0}, {x:1,y:0}, {x:1,y:1}, {x:0,y:1}];
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const cross = (a, b, c) => (b.x-a.x)*(c.y-a.y) - (b.y-a.y)*(c.x-a.x);

export function validCrop(points) {
  return points.length === 4 && points.every((p, i) => {
    const next = points[(i+1)%4];
    return p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 &&
      distance(p, next) >= 0.035 && cross(p, next, points[(i+2)%4]) > 0.003;
  });
}

export function quarterTurn(points) {
  const rotated = points.map(({x,y}) => ({x:1-y, y:x}));
  rotated.unshift(rotated.pop());
  return rotated;
}

export function fitSize(width, height, side = 2560, area = 4000000) {
  const factor = Math.min(1, side / Math.max(width, height), Math.sqrt(area / (width * height)));
  const w = Math.max(1,Math.round(width*factor));
  const h = Math.max(1,Math.round(height*factor));
  return {width:w, height:Math.min(h,Math.floor(area/w))};
}

// Homographie vom Einheitsquadrat in das gewählte Viereck, ohne Näherung durch zwei Dreiecke.
export function projection([a,b,c,d]) {
  const dx1 = b.x-c.x, dx2 = d.x-c.x, dx3 = a.x-b.x+c.x-d.x;
  const dy1 = b.y-c.y, dy2 = d.y-c.y, dy3 = a.y-b.y+c.y-d.y;
  const det = dx1*dy2 - dx2*dy1;
  if (Math.abs(det) < 1e-8) throw new RangeError('crop');
  const g = (dx3*dy2-dx2*dy3)/det;
  const h = (dx1*dy3-dx3*dy1)/det;
  return [b.x-a.x+g*b.x, d.x-a.x+h*d.x, a.x,
          b.y-a.y+g*b.y, d.y-a.y+h*d.y, a.y, g, h];
}
