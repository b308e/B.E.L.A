// Rein synthetischer Papierbeleg für Import und emulierte Kamera.
window.receipt = function (mode='receipt') {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#374555';
  ctx.fillRect(0,0,720,1080);
  if (mode === 'empty') return canvas;
  ctx.save();
  ctx.translate(360,540);
  ctx.rotate(-0.09);
  ctx.transform(1,0,0.07,1,0,0);
  const gradient = ctx.createLinearGradient(-230,0,230,0);
  gradient.addColorStop(0,'#e0dbd4');
  gradient.addColorStop(1,'#fffcf5');
  ctx.fillStyle = gradient;
  ctx.fillRect(-226,-438,452,876);
  if (mode !== 'blank') {
    ctx.fillStyle = '#29272b';
    ctx.textAlign = 'center';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText('TESTMARKT',0,-361);
    ctx.font = '21px monospace';
    ctx.fillText('Musterstraße 1 · Teststadt',0,-323);
    ctx.fillText('14.12.2026    10:30    #072',0,-248);
    const line = y => {
      ctx.setLineDash([6,5]);
      ctx.beginPath(); ctx.moveTo(-190,y); ctx.lineTo(190,y); ctx.stroke();
    };
    line(-212);
    ctx.font = '24px monospace';
    for (const [i,text] of ['Brot                 2,80','Apfel                1,70','Mineralwasser        0,95','Pfand                0,25'].entries()) {
      ctx.fillText(text,0,-155+i*48);
    }
    line(38);
    ctx.font = 'bold 27px monospace';
    ctx.fillText('SUMME          5,70 EUR',0,98);
    line(142);
    ctx.font = '19px monospace';
    ctx.fillText('Vielen Dank!',0,220);
    for (let x=-145; x<145; x+=7) ctx.fillRect(x,263,1+(x+146)%5,64);
    ctx.fillText('MUSTER · KEIN ECHTBELEG',0,380);
  }
  ctx.restore();
  return canvas;
};

// Echte Videoframes ohne Gerätezugriff. Auch verweigerte und verspätete
// Freigaben lassen sich so im isolierten Browserkontext nachstellen.
window.testCamera = {mode:'receipt', requests:[], tracks:[]};
Object.defineProperty(navigator,'mediaDevices',{configurable:true, value:{
  async enumerateDevices() {
    return ['back','front'].map(deviceId => ({deviceId, kind:'videoinput', label:deviceId}));
  },
  async getUserMedia(constraints) {
    const cam = window.testCamera;
    cam.requests.push(constraints);
    if (cam.mode === 'deny') throw new DOMException('Denied','NotAllowedError');
    if (cam.mode === 'wait') await new Promise(resolve => { cam.allow = resolve; });
    const canvas = receipt(cam.mode);
    const stream = canvas.captureStream(15);
    const [track] = stream.getVideoTracks();
    cam.tracks.push(track);
    track.getSettings = () => ({deviceId:constraints.video.deviceId?.exact || 'back'});
    const timer = setInterval(() => {
      if (track.readyState !== 'live') { clearInterval(timer); return; }
      canvas.getContext('2d').fillRect(0,0,1,1);
      track.requestFrame?.();
    },70);
    return stream;
  }
}});
