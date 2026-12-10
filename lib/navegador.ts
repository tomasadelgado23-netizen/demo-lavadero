"use client";

const LADO_MAXIMO = 900;

/** Achica la foto de la cámara para que entre en el chat y en sessionStorage. */
export async function achicarFoto(archivo: File): Promise<string> {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  const pincel = lienzo.getContext("2d");
  if (!pincel) throw new Error("El navegador no puede procesar la foto");
  pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  return lienzo.toDataURL("image/jpeg", 0.75);
}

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

/** En el celular la lista de autos está arriba del formulario: se sube para ver el que se cargó. */
export function subirAlPrincipio() {
  if (window.matchMedia("(min-width: 80rem)").matches) return;
  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelector("main")?.scrollTo({ top: 0, behavior: quieto ? "auto" : "smooth" });
}
