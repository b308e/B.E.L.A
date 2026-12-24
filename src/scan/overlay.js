import { validCrop } from './geometry.js';

const stage = document.getElementById('scanStage');
const box = document.getElementById('scanBox');
const outline = document.getElementById('scanOutline');
const shade = document.getElementById('scanShade');
const lens = document.getElementById('scanLens');
const handles = document.getElementById('scanHandles');
const buttons = [...handles.querySelectorAll('button')];
let width = 0, height = 0, image = null, points = null, drag = null;

function fit() {
  const pad = image ? 44 : 0;
  if (!width || !height || stage.clientWidth <= pad || stage.clientHeight <= pad) return;
  const scale = Math.min((stage.clientWidth-pad)/width, (stage.clientHeight-pad)/height);
  box.style.width = width*scale + 'px';
  box.style.height = height*scale + 'px';
}
if ('ResizeObserver' in window) new ResizeObserver(fit).observe(stage);
window.addEventListener('resize', fit);

export function drawOutline(corners) {
  points = corners;
  const path = points?.map(p => (p.x*1000)+','+(p.y*1000)).join(' ');
  shade.setAttribute('d', path ? 'M0 0H1000V1000H0Z M'+path+'Z' : '');
  outline.setAttribute('points', path || '');
  if (!handles.hidden && points) {
    points.forEach((p,i) => {
      buttons[i].style.left = p.x*100+'%';
      buttons[i].style.top = p.y*100+'%';
    });
  }
}

export function setFrame(w, h, source = null, corners = null) {
  finishDrag();
  width = w;
  height = h;
  image = source;
  handles.hidden = !image;
  fit();
  drawOutline(corners);
}

export function crop() { return points; }

function magnify(point) {
  const ctx = lens.getContext('2d');
  const radius = Math.max(12, width*15/box.clientWidth);
  lens.hidden = false;
  lens.style.left = point.x < 0.5 ? 'auto' : '8px';
  lens.style.right = point.x < 0.5 ? '8px' : 'auto';
  ctx.clearRect(0,0,180,180);
  ctx.drawImage(image,point.x*width-radius,point.y*height-radius,2*radius,2*radius,0,0,180,180);
  ctx.fillStyle = '#0084bd';
  ctx.fillRect(89,0,2,180);
  ctx.fillRect(0,89,180,2);
}

function adjust(i,x,y) {
  const clamp = n => Math.max(0,Math.min(1,n));
  const next = points.slice();
  next[i] = {x:clamp(x),y:clamp(y)};
  if (validCrop(next)) drawOutline(next);
}

function finishDrag() {
  drag = null;
  lens.hidden = true;
  lens.getContext('2d').clearRect(0,0,180,180);
}

buttons.forEach((button,i) => {
  button.addEventListener('pointerdown', e => {
    if (drag || !image) return;
    button.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,start:points[i]};
    magnify(points[i]);
  });
  button.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId || !image) return;
    adjust(i,drag.start.x+(e.clientX-drag.x)/box.clientWidth,
      drag.start.y+(e.clientY-drag.y)/box.clientHeight);
    magnify(points[i]);
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    button.addEventListener(event, e => { if (drag?.id === e.pointerId) finishDrag(); });
  }
  button.addEventListener('keydown', e => {
    const delta = {ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if (!delta || !image) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.03 : 0.004;
    adjust(i,points[i].x+delta[0]*step,points[i].y+delta[1]*step);
  });
});
