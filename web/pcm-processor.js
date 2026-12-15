class LivePcmCaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.targetRate = (options && options.processorOptions && options.processorOptions.targetRate) || 16000;
    this.chunkSamples = (options && options.processorOptions && options.processorOptions.chunkSamples) || 1600;
    this._acc = [];
    this._srcPos = 0;
    this._prevSample = 0;
  }

  process(inputs) {
    const input = inputs && inputs[0] && inputs[0][0];
    if (!input || !input.length) return true;

    const inRate = sampleRate;
    if (inRate === this.targetRate) {
      for (let i = 0; i < input.length; i++) {
        this._acc.push(input[i]);
      }
    } else {
      const ratio = inRate / this.targetRate;
      let pos = this._srcPos;
      while (pos < input.length) {
        const idx = Math.floor(pos);
        const frac = pos - idx;
        const s0 = idx === 0 && pos < 1 ? this._prevSample : input[idx];
        const s1 = idx + 1 < input.length ? input[idx + 1] : input[idx];
        this._acc.push(s0 + (s1 - s0) * frac);
        pos += ratio;
      }
      this._srcPos = pos - input.length;
      this._prevSample = input[input.length - 1];
    }

    while (this._acc.length >= this.chunkSamples) {
      const slice = this._acc.splice(0, this.chunkSamples);
      const pcm = new Int16Array(slice.length);
      let sumSq = 0;
      for (let i = 0; i < slice.length; i++) {
        const cl = Math.max(-1, Math.min(1, slice[i]));
        sumSq += cl * cl;
        pcm[i] = cl < 0 ? Math.round(cl * 0x8000) : Math.round(cl * 0x7fff);
      }
      const rms = Math.sqrt(sumSq / slice.length);
      this.port.postMessage({ buffer: pcm.buffer, rms }, [pcm.buffer]);
    }
    return true;
  }
}

registerProcessor("live-pcm-capture", LivePcmCaptureProcessor);
