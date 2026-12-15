/** Los íconos de la agenda (S11), trazos de lucide como los de `Iconos.tsx`. `chico`: 16 px, junto a un texto de 13. */
const Base = ({ children, chico = false }: { children: React.ReactNode; chico?: boolean }) => (
  <svg
    aria-hidden
    width={chico ? 16 : 18}
    height={chico ? 16 : 18}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="shrink-0"
  >
    {children}
  </svg>
);

type P = { chico?: boolean };

export const IconoAgenda = ({ chico }: P) => (
  <Base chico={chico}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </Base>
);

export const IconoIzquierda = ({ chico }: P) => (
  <Base chico={chico}>
    <path d="m15 18-6-6 6-6" />
  </Base>
);

export const IconoDerecha = ({ chico }: P) => (
  <Base chico={chico}>
    <path d="m9 18 6-6-6-6" />
  </Base>
);

export const IconoMas = ({ chico }: P) => (
  <Base chico={chico}>
    <path d="M12 5v14M5 12h14" />
  </Base>
);

export const IconoCheck = ({ chico }: P) => (
  <Base chico={chico}>
    <path d="M20 6 9 17l-5-5" />
  </Base>
);

export const IconoX = ({ chico }: P) => (
  <Base chico={chico}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Base>
);

export const IconoReloj = ({ chico }: P) => (
  <Base chico={chico}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Base>
);

export const IconoAlerta = ({ chico }: P) => (
  <Base chico={chico}>
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
    <path d="M12 9v4M12 17h.01" />
  </Base>
);

/** «No le avisa al cliente»: un globo de chat tachado. */
export const IconoSinMensaje = ({ chico }: P) => (
  <Base chico={chico}>
    <path d="M20 15a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 1-1.7" />
    <path d="M9 3h9a2 2 0 0 1 2 2v6" />
    <path d="m2 2 20 20" />
  </Base>
);
