// Sonda de iluminação ambiente em tempo real (analisa o feed WebRTC <video>).
// Estima a cor predominante e luminosidade da sala física para integrar os objetos 3D.

export class RoomLightingProbe {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 24;
    this.canvas.height = 18;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.lastSampleAt = 0;
    this.ambient = [0.24, 0.34, 0.48];
    this.luminance = 0.55;
    this.smoothed = [0.24, 0.34, 0.48];
  }

  sample(videoEl, nowMs) {
    if (!videoEl || videoEl.readyState < 2 || videoEl.paused) {
      return null;
    }
    if (nowMs - this.lastSampleAt < 250) {
      return { color: this.smoothed, luminance: this.luminance };
    }
    this.lastSampleAt = nowMs;

    try {
      this.ctx.drawImage(videoEl, 0, 0, this.canvas.width, this.canvas.height);
      const data = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height).data;
      let r = 0, g = 0, b = 0;
      const count = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
      }
      const nr = r / (count * 255);
      const ng = g / (count * 255);
      const nb = b / (count * 255);
      const luma = 0.2126 * nr + 0.7152 * ng + 0.0722 * nb;

      // Garante um mínimo legível mesmo em salas escuras
      const scale = Math.max(0.28, Math.min(0.88, luma * 1.15));
      const maxC = Math.max(nr, ng, nb, 0.01);
      const target = [
        (nr / maxC) * scale * 0.8 + scale * 0.2,
        (ng / maxC) * scale * 0.8 + scale * 0.2,
        (nb / maxC) * scale * 0.8 + scale * 0.2
      ];
      for (let k = 0; k < 3; k += 1) {
        this.smoothed[k] += (target[k] - this.smoothed[k]) * 0.22;
      }
      this.luminance += (luma - this.luminance) * 0.22;
      return { color: this.smoothed, luminance: this.luminance };
    } catch {
      return null;
    }
  }
}
