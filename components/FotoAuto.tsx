/** Foto de ejemplo: un auto recién lavado con la patente del cliente. */
export function FotoAuto({ patente }: { patente: string }) {
  return (
    <svg viewBox="0 0 320 200" role="img" aria-label={`Foto de ejemplo del auto ${patente}`} className="block w-full rounded-md">
      <rect width="320" height="200" fill="var(--petroleo-claro)" />
      <path d="M0 0h320v128H0z" fill="var(--petroleo)" />
      <path d="M28 0h34L40 128H0zM140 0h40l6 128h-52zM258 0h34l28 100v28h-40z" fill="var(--petroleo-claro)" opacity=".55" />
      <ellipse cx="160" cy="176" rx="126" ry="10" fill="var(--tinta)" opacity=".55" />
      <path d="M52 148h38v26a5 5 0 0 1-5 5H57a5 5 0 0 1-5-5zM230 148h38v26a5 5 0 0 1-5 5h-28a5 5 0 0 1-5-5z" fill="var(--chapa-negra)" />
      <path d="M98 42q62-12 124 0 12 3 18 18l14 32H66l14-32q6-15 18-18z" fill="var(--carroceria)" />
      <path d="M102 51q58-10 116 0 7 2 11 11l11 27H80l11-27q4-9 11-11z" fill="var(--sobre-petroleo)" />
      <path d="M118 49l28-3-22 43H92zM158 46h12l-20 43h-12z" fill="var(--superficie)" opacity=".75" />
      <path d="M50 74h16l6 14H54q-8 0-8-7t4-7zM270 74h-16l-6 14h18q8 0 8-7t-4-7z" fill="var(--carroceria)" />
      <path d="M62 90h196q18 8 20 28v34q0 10-10 10H52q-10 0-10-10v-34q2-20 20-28z" fill="var(--carroceria)" />
      <path d="M70 94h180q10 4 14 12-104-12-208 0 4-8 14-12z" fill="var(--carroceria-luz)" />
      <path d="M50 114l46 6q4 14-6 16l-34-2q-8-6-6-20zM270 114l-46 6q-4 14 6 16l34-2q8-6 6-20z" fill="var(--superficie)" />
      <circle cx="72" cy="126" r="6" fill="var(--gamuza)" />
      <circle cx="248" cy="126" r="6" fill="var(--gamuza)" />
      <path d="M112 118h96l-6 14h-84z" fill="var(--chapa-negra)" />
      <rect x="112" y="138" width="96" height="22" rx="3" fill="var(--chapa)" stroke="var(--chapa-negra)" />
      <path d="M112 141q0-3 3-3h90q3 0 3 3v1h-96z" fill="var(--chapa-banda)" />
      <text x="160" y="156" textAnchor="middle" fontSize="15" fontWeight="700" letterSpacing="1" fill="var(--chapa-negra)" style={{ fontFamily: "var(--font-cartel)" }}>
        {patente.slice(0, 9)}
      </text>
    </svg>
  );
}
