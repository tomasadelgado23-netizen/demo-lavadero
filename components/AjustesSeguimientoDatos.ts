import type { DatosSeguimiento } from "@/lib/seguimiento";
import type { AjustesSeguimiento as Ajustes, Cliente } from "@/lib/tipos";

export const JUAN: Cliente = {
  id: "ejemplo", autos: ["AB123CD"], telefono: "", nombre: "Juan", habitual: false, sinPromos: false, descuento: null, promoEn: null, nota: null,
};

export const PLAZOS: { campo: keyof DatosSeguimiento & `dias${string}`; rotulo: string; ayuda: string }[] = [
  { campo: "diasPrimeraVez", rotulo: "Vino una sola vez", ayuda: "Su ritmo, hasta que vuelva y se pueda calcular." },
  { campo: "diasRecontactar", rotulo: "Para recontactar", ayuda: "Días después de pasarse de su ritmo: te avisa en Notificaciones." },
  { campo: "diasPerdido", rotulo: "Perdido", ayuda: "Días sin venir: sale de los avisos." },
  { campo: "diasEntreMensajes", rotulo: "Entre mensajes", ayuda: "Lo automático espera si le llegó otro mensaje hace menos." },
];

export const ENVIO = [
  { valor: "solo", texto: "Sale solo" },
  { valor: "apruebo", texto: "Lo apruebo yo" },
] as const;

export const datosDe = (s: Ajustes): DatosSeguimiento => {
  return {
    diasPrimeraVez: String(s.diasPrimeraVez),
    diasRecontactar: String(s.diasRecontactar),
    diasPerdido: String(s.diasPerdido),
    diasEntreMensajes: String(s.diasEntreMensajes),
    automatico: s.automatico,
    textoRecordatorio: s.textoRecordatorio,
    textoPromo: s.textoPromo,
  };
};
