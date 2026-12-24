import { detect } from './detect.js';
import { rectify } from './process.js';

self.onmessage = ({data:{frame, corners, contrast}}) => {
  try {
    if (corners) {
      const result = rectify(frame, corners, contrast);
      self.postMessage(result, [result.data.buffer]);
    } else {
      self.postMessage(detect(frame));
    }
  } catch {
    self.postMessage({error:true});
  }
};
