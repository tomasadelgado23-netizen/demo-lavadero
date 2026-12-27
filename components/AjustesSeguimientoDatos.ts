import type { DatosSeguimiento } from "@/lib/seguimiento";
import type { AjustesSeguimiento as Ajustes, Cliente } from "@/lib/tipos";

export const JUAN: Cliente = {
  id: "ejemplo", autos: ["AB123CD"], telefono: "", nombre: "Juan", habitual: false, sinPromos: false, descuento: null, promoEn: null, nota: null,
};

export const PLAZOS: { campo: keyof DatosSeguimiento & `dias${string}`; rotulo: string; ayuda: string }[] = [
  { campo: "diasPrimeraVez", rotulo: "Ritmo del que vino una vez", ayuda: "Hasta que vuelva y se pueda calcular" },
  { campo: "diasRecontactar", rotulo: "Atraso para recontactarlo", ayuda: "Desde que se pasó de su ritmo: te aparece en Avisos" },
  { campo: "diasPerdido", rotulo: "Sin venir para darlo por perdido", ayuda: "Ya no aparece en Avisos" },
  { campo: "diasEntreMensajes", rotulo: "Entre un mensaje y otro", ayuda: "Lo automático espera si le llegó otro hace menos" },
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
