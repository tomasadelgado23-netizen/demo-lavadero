import { useState } from "react";

export function Compositor({ sugerencias, alEnviar }: { sugerencias: string[]; alEnviar: (texto: string) => void }) {
  const [texto, setTexto] = useState("");

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (texto.trim() === "") return;
    alEnviar(texto);
    setTexto("");
  };

  return (
    <div className="space-y-2 border-t border-borde bg-fondo p-3">
      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 py-0.5 lg:flex-wrap">
        {sugerencias.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => alEnviar(s)}
            className="min-h-11 shrink-0 rounded-full bg-superficie px-4 text-left text-sm font-medium ring-1 ring-borde-fuerte ring-inset hover:bg-hundido"
          >
            {s}
          </button>
        ))}
      </div>
      <form onSubmit={enviar} className="flex gap-2">
        <input
          aria-label="Mensaje"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Escribí un mensaje"
          maxLength={500}
          autoComplete="off"
          className="campo min-w-0 flex-1"
        />
        <button type="submit" className="boton bg-petroleo text-superficie">Enviar</button>
      </form>
    </div>
  );
}
