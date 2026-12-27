/** Íconos de línea (trazos de lucide), todos a 18 px y trazo 1,5. Toman el color del texto. */
const Base = ({ children }: { children: React.ReactNode }) => (
  <svg
    aria-hidden
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="shrink-0"
  >
    {children}
  </svg>
);

export const IconoAuto = () => (
  <Base>
    <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
    <circle cx="7" cy="17" r="2" />
    <path d="M9 17h6" />
    <circle cx="17" cy="17" r="2" />
  </Base>
);

/** Detailing: una gota. */
export const IconoDetailing = () => (
  <Base>
    <path d="M12 3c3.2 4 6 7 6 10.5a6 6 0 0 1-12 0C6 10 8.8 7 12 3z" />
  </Base>
);

export const IconoClientes = () => (
  <Base>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </Base>
);

export const IconoCaja = () => (
  <Base>
    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
    <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
  </Base>
);

export const IconoCargar = () => (
  <Base>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v8" />
    <path d="M8 12h8" />
  </Base>
);

export const IconoAvisos = () => (
  <Base>
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    <path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33" />
  </Base>
);

/** Hacia el detalle: toda la fila se toca. */
export const IconoFlecha = () => (
  <span className="text-tinta-tenue">
    <Base>
      <path d="m9 6 6 6-6 6" />
    </Base>
  </span>
);

export const IconoCerrar = () => (
  <Base>
    <path d="M18 6 6 18M6 6l12 12" />
  </Base>
);

/** «Más opciones», en el celular. */
export const IconoMas = () => (
  <Base>
    <circle cx="5" cy="12" r="1" />
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
  </Base>
);

/** Cambiar de local. */
export const IconoCambiar = () => (
  <Base>
    <path d="m8 10 4-4 4 4M8 14l4 4 4-4" />
  </Base>
);

export const IconoWhatsApp = () => (
  <Base>
    <path d="M4 20l1.3-4A8 8 0 1 1 8.3 18.8z" />
    <path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l.5-1.8-2-1-1 1c-1-.4-1.9-1.3-2.3-2.3l1-1-1-2z" />
  </Base>
);

export const IconoCopiar = () => (
  <Base>
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </Base>
);

export const IconoBillete = () => (
  <Base>
    <rect width="20" height="12" x="2" y="6" rx="2" />
    <circle cx="12" cy="12" r="2" />
    <path d="M6 12h.01M18 12h.01" />
  </Base>
);

export const IconoHecho = () => (
  <Base>
    <path d="M20 6 9 17l-5-5" />
  </Base>
);
