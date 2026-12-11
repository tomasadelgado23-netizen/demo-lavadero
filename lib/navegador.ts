"use client";

let audio: AudioContext | null = null;

/** Dos notas cortas y una vibración: llegó un mensaje. */
export function sonar() {
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    [880, 1320].forEach((frecuencia, i) => {
      const inicio = ctx.currentTime + i * 0.11;
      const nota = ctx.createOscillator();
      const volumen = ctx.createGain();
      nota.frequency.value = frecuencia;
      volumen.gain.setValueAtTime(0.12, inicio);
      volumen.gain.exponentialRampToValueAtTime(0.001, inicio + 0.22);
      nota.connect(volumen).connect(ctx.destination);
      nota.start(inicio);
      nota.stop(inicio + 0.24);
    });
    navigator.vibrate?.(120);
  } catch {
    // Sin sonido la demo funciona igual.
  }
}
