import type { Locale } from "./locale";

/**
 * The server's validation messages are written in English; this shows them in Portuguese
 * where they appear. A message that is not listed (from the database, say) stays as it is.
 */
const PT: Record<string, string> = {
  "Invalid plan change": "Alteração ao plano inválida",
  "A place can only be on one day": "Um lugar só pode estar num dia",
  "Place not in this trip": "O lugar não é desta viagem",
  "Invalid vote": "Voto inválido",
  "Unknown traveller": "Viajante desconhecido",
  "Enter a price from 0 to 100,000": "Escreve um preço de 0 a 100 000",
  "Check the numbers: rates above 0, buffer 0 to 100":
    "Confirma os números: taxas acima de 0, margem de 0 a 100",
  "Give the place a name": "Dá um nome ao lugar",
  "Location needs both coordinates": "A localização precisa das duas coordenadas",
  "Invalid trip": "Viagem inválida",
  "Invalid place": "Lugar inválido",
  "Place not found": "Lugar não encontrado",
  "Choose a date": "Escolhe uma data",
  "Write times as 08:30": "Escreve as horas como 08:30",
  "Airport codes have three letters, like OPO or EWR":
    "Os códigos de aeroporto têm três letras, como OPO ou EWR",
  "Invalid flight": "Voo inválido",
  "Write the item": "Escreve o item",
  "Invalid item": "Item inválido",
  "Invalid photo": "Foto inválida",
  "Use a valid date": "Usa uma data válida",
  "Give the trip a name": "Dá um nome à viagem",
  "Add at least one traveller": "Acrescenta pelo menos um viajante",
  "Up to 8 travellers": "No máximo 8 viajantes",
  "Rates must be above 0": "As taxas têm de ser acima de 0",
  "The trip must end on or after its first day": "A viagem tem de acabar no primeiro dia ou depois",
  "Hotel location is incomplete": "A localização do hotel está incompleta",
  "Invalid trip to copy from": "Viagem a copiar inválida",
  "Trip not found": "Viagem não encontrada",
  "Paste a Spotify playlist or album link": "Cola um link de uma playlist ou álbum do Spotify",
  "Give the item a name": "Dá um nome ao item",
  "No photo chosen": "Nenhuma foto escolhida",
  "Photos must be under 5 MB": "As fotos têm de ter menos de 5 MB",
  "Use a JPEG, PNG or WebP photo": "Usa uma foto JPEG, PNG ou WebP",
  "Check the form": "Confirma o formulário",
  "This account can only view trips": "Esta conta só pode ver as viagens",
};

export function serverError(message: string, locale: Locale): string {
  return locale === "pt" ? (PT[message] ?? message) : message;
}
