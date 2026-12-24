import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detect, similar, Stability } from '../src/scan/detect.js';
import { distance, fitSize, fullFrame, projection, quarterTurn, validCrop } from '../src/scan/geometry.js';
import { inspectFile } from '../src/scan/images.js';
import { rectify } from '../src/scan/process.js';

function picture(width, height, color) {
  const data = new Uint8ClampedArray(width*height*4);
  for (let y=0; y<height; y++) {
    for (let x=0; x<width; x++) data.set([...color(x,y),255], (y*width+x)*4);
  }
  return {data,width,height};
}

// Trapez mit leichtem Rauschen, synthetischen Textlinien und dunkler Unterlage.
function paper({level=228,blank=false,scale=1,shift=0}={}) {
  return picture(240,320,(x,y) => {
    const v = (y-160)/scale+160;
    const u = (x-shift-120)/scale+120;
    const inside = v>=30 && v<=290 && u>=60-v/10 && u<=180+v/10;
    const ink = !blank && v>48 && v<270 && v%14<3 && u>70 && u<170;
    const lum = (inside && !ink ? level : 25) + ((7*x+13*y)%9);
    return [lum,lum,lum];
  });
}
const trapezoid = [{x:57/240,y:30/320},{x:183/240,y:30/320},
                   {x:209/240,y:290/320},{x:31/240,y:290/320}];

test('Die Erkennung trifft alle vier schrägen Papierkanten trotz Text und Bildrauschen', () => {
  const info = detect(paper());
  assert.equal(info.quality,'steady');
  trapezoid.forEach((p,i) => assert.ok(distance(p,info.corners[i]) < 0.02));
  assert.equal(similar(info.fingerprint,detect(paper({shift:5})).fingerprint),true);
  assert.equal(similar(info.fingerprint,detect(paper({blank:true})).fingerprint),false);
});

test('Leere, dunkle, kleine und randlose Motive lösen nicht automatisch aus', () => {
  assert.equal(detect(paper({blank:true})).quality,'blurred');
  assert.equal(detect(paper({level:90})).quality,'darkImage');
  assert.equal(detect(paper({scale:0.5})).quality,'closer');
  assert.equal(detect(picture(80,90,() => [255,255,255])).quality,'findPaper');
});

test('Automatik verlangt fünf ruhige Bilder und mindestens eine Sekunde ohne Lücke', () => {
  const info = detect(paper());
  const s = new Stability();
  for (const time of [0,400,800,1200]) assert.ok(s.update(info,time) < 1);
  assert.equal(s.update(info,1300),1);
  assert.equal(s.update(info,2100),0);
  assert.ok(s.update(info,2300) > 0);
  assert.equal(s.update(detect(paper({shift:8})),2500),0);
  assert.equal(s.update({...info,quality:'blurred'},2600),0);
  assert.equal(s.update(info,2700),0);
  for (const time of [2900,3100,3300,3500]) assert.ok(s.update(info,time) < 1);
  assert.equal(s.update(info,3700),1);
});

test('Viereckprüfung blockiert überkreuzte, winzige und ungültige Ausschnitte', () => {
  const [a,b,c,d] = fullFrame();
  for (const points of [[b,a,c,d], [a,b,b,d], [{x:NaN,y:0},b,c,d], [a,b,{x:1.1,y:1},d],
                        [a,{x:0.01,y:0},c,d], [a,b,c]]) {
    assert.equal(validCrop(points),false);
    assert.throws(() => rectify({},points,false),RangeError);
  }
  let points = trapezoid;
  for (let i=0; i<4; i++) {
    points = quarterTurn(points);
    assert.ok(validCrop(points));
  }
  points.forEach((p,i) => assert.ok(distance(p,trapezoid[i]) < 1e-10));
});

test('Die perspektivische Abbildung trifft die Ecken und hält Geraden gerade', () => {
  const [a,b,c,d,e,f,g,h] = projection(trapezoid);
  function map({x,y}) {
    const z = 1+g*x+h*y;
    return {x:(a*x+b*y+c)/z, y:(d*x+e*y+f)/z};
  }
  fullFrame().forEach((p,i) => assert.ok(distance(map(p),trapezoid[i]) < 1e-10));
  const mid = map({x:0.5,y:0.5});
  const [p,,q] = trapezoid;
  assert.ok(Math.abs(distance(mid,p)+distance(mid,q)-distance(p,q)) < 1e-10);
  assert.ok(mid.y < 0.5);
});

test('Farbmodus erhält Pixel, Graustufen verstärken Text und große Formate werden begrenzt', () => {
  const image = picture(100,50,x => x===50 ? [85,90,100] : [220,210,210]);
  assert.deepEqual(rectify(image,fullFrame(),false),image);
  const out = rectify(image,fullFrame(),true);
  const [red,green,blue,alpha] = out.data.slice(200,204);
  assert.equal(red,green);
  assert.equal(green,blue);
  assert.equal(alpha,255);
  assert.ok(red < image.data[200]);
  assert.ok(out.data[0]-red > image.data[0]-image.data[200]);
  assert.ok(out.data[0] > image.data[0]);
  assert.deepEqual(fitSize(6000,6000),{width:2000,height:2000});
  assert.deepEqual(fitSize(10000,1000),{width:2560,height:256});
  assert.deepEqual(fitSize(80,70),{width:80,height:70});
});

test('Import prüft Inhalt, Dateilänge, Animation, Bildgröße und JPEG-Ende vor der Decodierung', async () => {
  const header = new Uint8Array(33);
  header.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);
  const view = new DataView(header.buffer);
  const png = (w,h,chunk='IDAT') => {
    view.setUint32(16,w); view.setUint32(20,h);
    return new Blob([header,new Uint8Array(4),chunk,new Uint8Array(4),
      Uint8Array.from([0,0,0,0,73,69,78,68,174,66,96,130])]);
  };
  await assert.rejects(inspectFile({size:16*1024*1024+1}),/largePhoto/);
  await assert.rejects(inspectFile(png(6000,4001)),/largePhoto/);
  await assert.rejects(inspectFile(png(10001,1200)),/largePhoto/);
  await assert.rejects(inspectFile(png(63,80)),/smallPhoto/);
  await assert.rejects(inspectFile(png(100,1800)),/smallPhoto/);
  await assert.rejects(inspectFile(png(256,512,'acTL')),/invalidPhoto/);
  await assert.rejects(inspectFile(new Blob(['<svg/>'],{type:'image/png'})),/invalidPhoto/);
  const jpeg = new Blob([new Uint8Array([255,216,255,225,0,4,0,0,255,194,0,8,8,2,0,1,0,1,
    255,218,0,2,0,0,255,217])]);
  assert.deepEqual(await inspectFile(jpeg),{width:256,height:512,type:'image/jpeg'});
  await assert.rejects(inspectFile(jpeg.slice(0,-2)),/invalidPhoto/);
});
