function end(stream) {
  stream?.getTracks().forEach(track => track.stop());
}

export class Camera {
  #request = 0;
  #stream;
  constructor(video) { this.video = video; }

  stop() {
    this.#request++;
    end(this.#stream);
    this.#stream = null;
    this.video.pause();
    this.video.srcObject = null;
  }

  async start(deviceId, onLost) {
    this.stop();
    const id = this.#request;
    const media = navigator.mediaDevices;
    if (!window.isSecureContext || !media?.getUserMedia) throw new Error('noCamera');
    const preferred = deviceId ? {deviceId:{exact:deviceId}} : {facingMode:{ideal:'environment'}};
    let stream;
    try {
      stream = await media.getUserMedia({audio:false, video:{
        ...preferred, width:{ideal:1920}, height:{ideal:1440}
      }});
      // Eine Berechtigungsabfrage kann auch nach dem Schließen noch zurückkehren.
      if (id !== this.#request) { end(stream); return; }
      this.#stream = stream;
      const [track] = stream.getVideoTracks();
      track.addEventListener('ended', () => { if (id === this.#request) onLost(); }, {once:true});
      this.video.muted = true;
      this.video.srcObject = stream;
      // Erst nach Freigabe auf das erste Bild warten. Eine hängende Kamera
      // darf den Stream nicht auf Dauer offen halten.
      let timer;
      try {
        await Promise.race([
          this.video.play(),
          new Promise((_,reject) => {
            timer = setTimeout(() => reject(new Error('cameraLost')),10000);
          })
        ]);
      } finally { clearTimeout(timer); }
      if (id !== this.#request) return;
      if (track.readyState === 'ended' || !this.video.videoWidth) throw new Error('cameraLost');
      return track.getSettings?.().deviceId;
    } catch (error) {
      end(stream);
      if (id !== this.#request) return;
      this.stop();
      throw new Error(error.name === 'NotAllowedError' ? 'cameraDenied' : 'cameraLost');
    }
  }
}

export async function inputs() {
  try {
    return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId);
  } catch { return []; }
}
