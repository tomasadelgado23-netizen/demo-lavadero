import { useEffect, useRef, useState } from "react";
import { nombreRol, puedeEditarUsuario, rolesQueDa } from "@/lib/acceso";
import type { Estado, Rol } from "@/lib/tipos";
import { agregarUsuario, cambiarRol, darDeBaja, restablecerClave, traerUsuarios, type UsuarioDeLaLista } from "@/lib/usuarios-cliente";
import { useOcupado } from "./usarOcupado";

const ROLES: { valor: string; rol: Rol }[] = [
  { valor: "1", rol: 1 },
  { valor: "2", rol: 2 },
  { valor: "dueno", rol: "dueno" },
  { valor: "desarrollador", rol: "desarrollador" },
];
const leerRol = (valor: string): Rol => ROLES.find((r) => r.valor === valor)?.rol ?? 1;
const valorDe = (rol: Rol) => String(rol);

/** Dónde se muestra lo que pasó (QA total, S22): el formulario de alta, la lista o el usuario, por su id. */
const ALTA = "alta";
const LISTA = "lista";
/** La clave temporal recién hecha: se muestra una sola vez, donde se la pidió. */
type Temporal = { donde: string; email: string; clave: string };

/**
 * Los usuarios (onboarding S1), solo del dueño y del desarrollador: quién entra y con qué rol.
 * Las claves nuevas son temporales y se ven una sola vez. No pasa por la cola:
 * sin internet no se puede.
 */
export function AjustesUsuarios({ estado, cambiarClave }: { estado: Estado; cambiarClave: () => void }) {
  // «Cambiar mi clave» también acá: en el celular, el dueño no la tiene arriba (no entra al lado de Ajustes).
  // Abre la hoja de la app: una sola en la página, sin ids repetidos.
  const [lista, setLista] = useState<{ usuarios: UsuarioDeLaLista[]; yo: string } | null>(null);
  const [error, setError] = useState<{ donde: string; texto: string } | null>(null);
  const [temporal, setTemporal] = useState<Temporal | null>(null);
  const [editando, setEditando] = useState<{ id: string; valor: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [alta, setAlta] = useState({ nombre: "", email: "", rol: "1" });
  // Con un pedido en camino también: la respuesta puede traer la clave que se ve una sola vez.
  useOcupado("usuario", ocupado || editando !== null || alta.nombre.trim() !== "" || alta.email.trim() !== "" || alta.rol !== "1");
  useOcupado("claveTemporal", temporal !== null);

  const miRol = lista?.usuarios.find((u) => u.id === lista.yo)?.rol ?? "dueno";
  const roles = ROLES.filter((r) => rolesQueDa(miRol).includes(r.rol));

  const mostrar = (r: Awaited<ReturnType<typeof traerUsuarios>>) => (r.ok ? setLista(r.datos) : setError({ donde: LISTA, texto: r.error }));
  useEffect(() => {
    // La lista llega del servidor: al entrar a la pestaña, una vez.
    let activo = true;
    void traerUsuarios().then((r) => activo && mostrar(r));
    return () => {
      activo = false;
    };
  }, []);

  /** Hace el pedido; si sale bien, sigue con `luego` y vuelve a traer la lista. El error queda en `donde`. */
  const correr = <T,>(donde: string, pedido: Promise<{ ok: true; datos: T } | { ok: false; error: string }>, luego: (datos: T) => void) => {
    setOcupado(true);
    void pedido.then((r) => {
      setOcupado(false);
      if (!r.ok) return setError({ donde, texto: r.error });
      setError(null);
      luego(r.datos);
      return traerUsuarios().then(mostrar);
    });
  };

  const agregar = (evento: React.FormEvent) => {
    evento.preventDefault();
    correr(ALTA, agregarUsuario({ nombre: alta.nombre, email: alta.email, rol: leerRol(alta.rol) }), ({ usuario, clave }) => {
      setTemporal({ donde: ALTA, email: usuario.email, clave });
      setAlta({ nombre: "", email: "", rol: "1" });
    });
  };
  const guardarRol = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!editando) return;
    correr(editando.id, cambiarRol(editando.id, leerRol(editando.valor)), () => setEditando(null));
  };
  const restablecer = (u: UsuarioDeLaLista) => {
    if (!window.confirm(`¿Restablecer la clave de ${u.nombre}? Su clave de ahora deja de andar y se le cierra la sesión en todos los equipos.`)) return;
    correr(u.id, restablecerClave(u.id), ({ clave }) => setTemporal({ donde: u.id, email: u.email, clave }));
  };
  const bajar = (u: UsuarioDeLaLista) => {
    if (!window.confirm(`¿Dar de baja a ${u.nombre}? No va a poder entrar más. Lo que hizo queda guardado, y con «Agregar usuario» y su mail se lo vuelve a habilitar.`)) return;
    correr(u.id, darDeBaja(u.id), () => setTemporal((t) => (t?.email === u.email ? null : t)));
  };
  const escribirAlta = (cambio: Partial<typeof alta>) => {
    setAlta({ ...alta, ...cambio });
    setError((x) => (x?.donde === ALTA ? null : x));
  };

  /** El error o la clave de ese lugar, a la vista y con el foco. */
  const resultadoEn = (donde: string) => (
    <>
      {error?.donde === donde ? (
        <ALaVista de={error} lista={lista}>
          <p role="alert" className="font-medium text-error">
            {error.texto}
          </p>
        </ALaVista>
      ) : null}
      {temporal?.donde === donde ? (
        <ALaVista de={temporal} lista={lista}>
          <div className="grid gap-2 rounded-xl bg-superficie px-4 py-3">
            <p>
              Clave temporal de <span className="font-medium wrap-anywhere">{temporal.email}</span>:
            </p>
            <p className="flex flex-wrap items-center gap-3">
              <code className="font-mono text-lg tracking-wide select-all">{temporal.clave}</code>
              <Copiar texto={temporal.clave} />
            </p>
            <p className="text-tinta-suave">Pasásela en privado: se muestra una sola vez.</p>
            <button type="button" onClick={() => setTemporal(null)} className="boton justify-self-start text-tinta-suave hover:text-tinta">
              Listo, ya la pasé
            </button>
          </div>
        </ALaVista>
      ) : null}
    </>
  );

  return (
    <section aria-label="Usuarios">
      {error?.donde === LISTA ? (
        <p role="alert" className="mb-4 font-medium text-error">
          {error.texto}
        </p>
      ) : null}

      <ul className="divide-y divide-borde">
        {lista === null && !error ? <li className="py-3 text-tinta-suave">Cargando…</li> : null}
        {lista?.usuarios.map((u) => {
          const soyYo = u.id === lista.yo;
          return (
            <li key={u.id} className="py-2.5">
              {editando?.id === u.id ? (
                <form onSubmit={guardarRol} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-0 flex-1 basis-60">
                    <label htmlFor="rol-editado" className="mb-1.5 block">Rol de {u.nombre}</label>
                    <select id="rol-editado" value={editando.valor} onChange={(e) => setEditando({ ...editando, valor: e.target.value })} autoFocus className="campo w-full">
                      {roles.map((r) => (
                        <option key={r.valor} value={r.valor}>{nombreRol(r.rol, estado)}</option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" disabled={ocupado} className="boton boton-secundario">Guardar cambios</button>
                  <button type="button" onClick={() => setEditando(null)} className="boton text-tinta-suave hover:text-tinta">Cancelar</button>
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <div className="min-w-0">
                    <p className="font-medium wrap-anywhere">
                      {u.nombre}
                      {soyYo ? <span className="font-normal text-tinta-tenue"> (vos)</span> : null}
                    </p>
                    <p className="flex flex-wrap gap-x-4 text-tinta-suave wrap-anywhere" title={`Desde el ${new Date(u.alta).toLocaleDateString("es-AR")}`}>
                      <span>{u.email}</span>
                      <span>{nombreRol(u.rol, estado)}</span>
                    </p>
                  </div>
                  {/* El propio rol y la propia baja no se tocan; a un desarrollador, el dueño solo lo da de baja. */}
                  {soyYo ? null : (
                    <span className="flex flex-wrap gap-1">
                      {puedeEditarUsuario(miRol, u.rol) ? (
                        <>
                          <button type="button" disabled={ocupado} onClick={() => setEditando({ id: u.id, valor: valorDe(u.rol) })} className="boton text-tinta-suave hover:text-tinta" aria-label={`Cambiar rol de ${u.nombre}`}>
                            Cambiar rol
                          </button>
                          <button type="button" disabled={ocupado} onClick={() => restablecer(u)} className="boton text-tinta-suave hover:text-tinta" aria-label={`Restablecer clave de ${u.nombre}`}>
                            Restablecer clave
                          </button>
                        </>
                      ) : null}
                      <button type="button" disabled={ocupado} onClick={() => bajar(u)} className="boton text-tinta-suave hover:text-tinta" aria-label={`Dar de baja a ${u.nombre}`}>
                        Dar de baja
                      </button>
                    </span>
                  )}
                </div>
              )}
              {resultadoEn(u.id)}
            </li>
          );
        })}
      </ul>
      <form onSubmit={agregar} noValidate className="mt-6 grid gap-3 sm:grid-cols-2 sm:items-end @4xl:grid-cols-[1fr_1fr_1fr_auto]">
        <div className="min-w-0">
          <label htmlFor="usuario-nombre" className="mb-1.5 block">Nombre</label>
          <input id="usuario-nombre" value={alta.nombre} onChange={(e) => escribirAlta({ nombre: e.target.value })} autoComplete="off" className="campo w-full" />
        </div>
        <div className="min-w-0">
          <label htmlFor="usuario-email" className="mb-1.5 block">Mail</label>
          <input id="usuario-email" type="email" value={alta.email} onChange={(e) => escribirAlta({ email: e.target.value })} autoComplete="off" className="campo w-full" />
        </div>
        <div className="min-w-0">
          <label htmlFor="usuario-rol" className="mb-1.5 block">Rol</label>
          <select id="usuario-rol" value={alta.rol} onChange={(e) => escribirAlta({ rol: e.target.value })} className="campo w-full">
            {roles.map((r) => (
              <option key={r.valor} value={r.valor}>{nombreRol(r.rol, estado)}</option>
            ))}
          </select>
        </div>
        <button type="submit" disabled={ocupado} className="boton boton-fuerte" title="Se le arma una clave temporal, que después puede cambiar">Agregar usuario</button>
        <div className="col-span-full empty:hidden">{resultadoEn(ALTA)}</div>
      </form>
      <button type="button" onClick={cambiarClave} className="boton mt-3 -ml-4.5 text-tinta-suave hover:text-tinta">
        Cambiar mi clave
      </button>
    </section>
  );
}

/** Lo que acaba de pasar: baja hasta ahí y toma el foco, también en el celular. `de`: uno nuevo, aunque diga lo mismo, vuelve a hacerlo. */
function ALaVista({ de, lista, children }: { de: object; lista: object | null; children: React.ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    caja.current?.focus({ preventScroll: true });
    caja.current?.scrollIntoView({ block: "nearest" });
    // La lista nueva llega después y es más larga: sin volver a bajar, la clave quedaba tapada.
  }, [de, lista]);
  return (
    <div ref={caja} tabIndex={-1} className="mt-3 scroll-my-24">
      {children}
    </div>
  );
}

/** «Copiar»: la clave al portapapeles, avisando si se pudo. */
function Copiar({ texto }: { texto: string }) {
  const [aviso, setAviso] = useState<string | null>(null);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setAviso("Copiada.");
    } catch {
      setAviso("No se pudo copiar: seleccionala y copiala a mano.");
    }
  };
  return (
    <>
      <button type="button" onClick={copiar} className="boton boton-secundario">Copiar</button>
      <span role="status" aria-live="polite" className="text-tinta-suave">{aviso}</span>
    </>
  );
}
