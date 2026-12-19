// Arma los PNG para instalar la app a partir del dibujo de app/icon.svg.
// Se corre a mano una vez (o si cambia el ícono): node scripts/iconos.mjs
// Los PNG que salen se guardan en el repo.
import sharp from "sharp";

const FONDO = "#063a44";
// El dibujo de app/icon.svg sin su fondo redondeado (cuadro de 32).
const DIBUJO = `<rect x="4" y="9" width="24" height="14" rx="2.5" fill="#fbfcfd"/><path d="M4 11.5A2.5 2.5 0 0 1 6.5 9h19A2.5 2.5 0 0 1 28 11.5V13H4z" fill="#1f48a0"/><path d="m11 18 3.5 3 6.5-5.5" fill="none" stroke="#063a44" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Fondo lleno hasta el borde y el dibujo a `escala` del centro (el sistema le pone la forma). */
const svg = (radio, escala) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="${radio}" fill="${FONDO}"/><g transform="translate(16 16) scale(${escala}) translate(-16 -16)">${DIBUJO}</g></svg>`;

const ICONOS = [
  ["public/icono-192.png", 192, svg(7, 1)],
  ["public/icono-512.png", 512, svg(7, 1)],
  // Enmascarable: Android lo recorta en círculo; el dibujo entra en la zona segura (80 % del centro).
  ["public/icono-maskable-512.png", 512, svg(0, 0.8)],
  // iPad/iPhone redondean solos: sin esquinas transparentes.
  ["app/apple-icon.png", 180, svg(0, 0.9)],
];

for (const [archivo, lado, dibujo] of ICONOS) {
  await sharp(Buffer.from(dibujo), { density: (72 * lado) / 32 }).resize(lado, lado).png().toFile(archivo);
  console.log(archivo, `${lado}x${lado}`);
}
