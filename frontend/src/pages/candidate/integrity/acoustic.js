// Adapted from Harshit's AudioMonitor. Reuse the consented stream and never record samples.
export class AcousticMonitor {
  constructor(analyser, onLevelUpdate, eventClient) {
    Object.assign(this, {
      active: true,
      analyser,
      onLevelUpdate,
      eventClient,
      checkIntervalMs: 500,
      rmsSpeechThreshold: 0.035,
      spectralVarianceThreshold: 0.42,
      sustainedSeconds: 4,
      _centroidHistory: [],
    });
  }
  sample() {
    if (!this.active || !this.analyser) return;

    const timeData = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(timeData);

    let sumSq = 0;
    for (let i = 0; i < timeData.length; i++) {
      sumSq += timeData[i] * timeData[i];
    }
    const rms = Math.sqrt(sumSq / timeData.length);
    if (this.onLevelUpdate) {
      this.onLevelUpdate(Math.min(1, rms * 5));
    }

    // Advisory multi-voice acoustic variance heuristic (only when speech-level energy is present)
    if (rms < this.rmsSpeechThreshold) this._centroidHistory.length = 0;
    if (rms >= this.rmsSpeechThreshold) {
      const freqData = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.getByteFrequencyData(freqData);
      let weightedSum = 0;
      let totalMag = 0;
      for (let i = 0; i < freqData.length; i++) {
        weightedSum += i * freqData[i];
        totalMag += freqData[i];
      }
      if (totalMag > 0) {
        const normalizedCentroid = weightedSum / totalMag / freqData.length;
        this._centroidHistory.push(normalizedCentroid);
        const maxSamples = Math.max(
          5,
          Math.round((this.sustainedSeconds * 1000) / this.checkIntervalMs),
        );
        if (this._centroidHistory.length > maxSamples) {
          this._centroidHistory.shift();
        }
        if (this._centroidHistory.length === maxSamples) {
          const mean = this._centroidHistory.reduce((a, b) => a + b, 0) / maxSamples;
          const stdDev = Math.sqrt(
            this._centroidHistory.reduce((a, b) => a + (b - mean) ** 2, 0) / maxSamples,
          );
          const coeffVar = mean > 0 ? stdDev / mean : 0;
          if (coeffVar >= this.spectralVarianceThreshold) {
            this.eventClient.emitEvent({
              eventType: 'MULTIPLE_VOICES_SUSPECTED',
              description:
                'Unusual acoustic spectral shifts detected (advisory only; could be ambient noise or another speaker).',
              severity: 'Low',
              cooldownMs: 15000,
              metadata: { spectral_coeff_var: Number(coeffVar.toFixed(3)) },
            });
          }
        }
      }
    }
  }
}
