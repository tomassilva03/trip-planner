import { ns } from "../ns";

const s = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Days & map, the map itself, saving it offline, and the budget. */
export const days = ns(
  {
    // Stops
    offMap: "Off the map: too far to draw",
    noLocationYet: "No fixed location yet",
    start: "Start",
    longLeg: (km: string) => `${km} from the previous stop, subway likely`,
    walk: (km: string, min: number) => `${km} walk, about ${min} min`,
    fromPrevious: (km: string) => `${km} from the previous stop`,
    priceNotChecked: "price not checked",
    free: "free",
    pp: (price: string) => `${price} pp`,
    drag: (name: string) => `Drag ${name} to reorder`,
    earlier: (name: string) => `Move ${name} earlier`,
    later: (name: string) => `Move ${name} later`,
    removeFromDay: (name: string) => `Remove ${name} from the day`,
    // Map label for screen readers
    mapOf: (day: string) => `Map of ${day}: `,
    hotelWord: "hotel",
    then: ", then ",
    // Day tabs and summary
    days: "Days",
    stops: (n: number) => `${n} ${s(n, "stop", "stops")}`,
    stopWord: (n: number) => ` ${s(n, "stop", "stops")}`,
    about: "About ",
    walking: "walking",
    straight: "in straight lines",
    bySubway: (km: string) => ` + ${km} by subway`,
    perPerson: " per person",
    unpriced: (n: number) => ` + ${n} unpriced`,
    clash: "Clash: ",
    clashText: (event: string, trip: string, other: string | null) =>
      `${event} is on the same day as ${trip}, which is far from the city. Getting back in time may be tight.${other ? ` Move ${trip} to another day, such as ${other}.` : ""}`,
    hotel: "Hotel",
    caption:
      "Positions are approximate. Lines go from the hotel through the stops in order: solid lines are walking routes, dashed lines are long legs where the subway is likely, dotted lines go to and from the airport. Use two fingers (or Ctrl + scroll) to move the map.",
    nothingPlanned:
      "Nothing planned for this day yet. Add places with the day buttons on each card.",
    stopsOn: (day: string) => `Stops on ${day}`,
    startOfDay: "Start of the day",
    noHotelLocation: "No hotel location set",
    openInGoogle: "Open this day in Google Maps for real directions",
    // Map
    mapFailed: "The map could not load. The list below still has every stop.",
    fitDay: "Fit the day",
    subwayLikely: "subway likely",
    // Offline map
    offlineNeedsApp:
      "Offline maps need the app version of the site (it is on once the site is deployed).",
    mapSaved: (saved: number, total: number) =>
      `Map saved for offline use (${saved} of ${total} files).`,
    mapSaveFailed: "Could not save the map. Try again with a better connection.",
    savingMap: (done: number, total: string) => `Saving map… ${done} / ${total}`,
    saveMap: "Save the map for offline use",
    // Budget
    budget: "Budget",
    budgetFor: (people: number) =>
      `Budget for ${people === 2 ? "both of you" : people === 1 ? "you" : `all ${people} of you`}`,
    budgetIntro: (people: number) =>
      `Estimates in euros. Items marked “quoted” are real prices; the rest are estimates. Activities follow what is on the plan, at the price on each card, for ${people} ${s(people, "person", "people")}.`,
    ratesTitle: "Rates and daily costs",
    quoted: "✓ quoted",
    estimate: "estimate",
    noPriceFor: "No price yet for:",
    noPriceText: ". They are not in the total. Type a price on the card to include them.",
    ratesFootnote:
      "USD and GBP are converted at the rates above, which are assumptions. Check them before booking.",
    item: "Item",
    priceQty: "Price × qty",
    eur: "EUR",
    activities: "Activities on the plan",
    noActivities: "No priced activities on the plan yet.",
    subtotal: "Subtotal",
    buffer: (pct: number) => `Buffer (${pct}%)`,
    total: "Total",
    each: "Each",
  },
  {
    offMap: "Fora do mapa: demasiado longe",
    noLocationYet: "Ainda sem local fixo",
    start: "Início",
    longLeg: (km: string) => `${km} desde a paragem anterior, provavelmente de metro`,
    walk: (km: string, min: number) => `${km} a pé, cerca de ${min} min`,
    fromPrevious: (km: string) => `${km} desde a paragem anterior`,
    priceNotChecked: "preço por confirmar",
    free: "grátis",
    pp: (price: string) => `${price} p/ pessoa`,
    drag: (name: string) => `Arrastar ${name} para mudar a ordem`,
    earlier: (name: string) => `Passar ${name} para antes`,
    later: (name: string) => `Passar ${name} para depois`,
    removeFromDay: (name: string) => `Tirar ${name} do dia`,
    mapOf: (day: string) => `Mapa de ${day}: `,
    hotelWord: "hotel",
    then: ", depois ",
    days: "Dias",
    stops: (n: number) => `${n} ${s(n, "paragem", "paragens")}`,
    stopWord: (n: number) => ` ${s(n, "paragem", "paragens")}`,
    about: "Cerca de ",
    walking: "a pé",
    straight: "em linha reta",
    bySubway: (km: string) => ` + ${km} de metro`,
    perPerson: " por pessoa",
    unpriced: (n: number) => ` + ${n} sem preço`,
    clash: "Conflito: ",
    clashText: (event: string, trip: string, other: string | null) =>
      `${event} é no mesmo dia que ${trip}, que fica longe da cidade. Pode ser difícil voltar a tempo.${other ? ` Passa ${trip} para outro dia, por exemplo ${other}.` : ""}`,
    hotel: "Hotel",
    caption:
      "As posições são aproximadas. As linhas vão do hotel pelas paragens por ordem: as contínuas são percursos a pé, as tracejadas são troços longos onde o metro é provável, as pontilhadas vão e vêm do aeroporto. Usa dois dedos (ou Ctrl + roda) para mover o mapa.",
    nothingPlanned:
      "Ainda não há nada planeado para este dia. Acrescenta lugares com os botões dos dias em cada cartão.",
    stopsOn: (day: string) => `Paragens de ${day}`,
    startOfDay: "Início do dia",
    noHotelLocation: "Sem localização do hotel",
    openInGoogle: "Abrir este dia no Google Maps para ver o caminho",
    mapFailed: "Não foi possível carregar o mapa. A lista abaixo tem todas as paragens.",
    fitDay: "Ver o dia todo",
    subwayLikely: "provavelmente metro",
    offlineNeedsApp: "Os mapas sem ligação precisam da versão publicada do site.",
    mapSaved: (saved: number, total: number) =>
      `Mapa guardado para usar sem ligação (${saved} de ${total} ficheiros).`,
    mapSaveFailed: "Não foi possível guardar o mapa. Tenta de novo com melhor ligação.",
    savingMap: (done: number, total: string) => `A guardar o mapa… ${done} / ${total}`,
    saveMap: "Guardar o mapa para usar sem ligação",
    budget: "Orçamento",
    budgetFor: (people: number) =>
      `Orçamento ${people === 2 ? "para os dois" : people === 1 ? "para ti" : `para os ${people}`}`,
    budgetIntro: (people: number) =>
      `Estimativas em euros. Os itens “confirmados” têm preços reais; os outros são estimativas. As atividades seguem o plano, ao preço de cada cartão, para ${people} ${s(people, "pessoa", "pessoas")}.`,
    ratesTitle: "Taxas e custos diários",
    quoted: "✓ confirmado",
    estimate: "estimativa",
    noPriceFor: "Ainda sem preço:",
    noPriceText: ". Não entram no total. Escreve um preço no cartão para os incluir.",
    ratesFootnote:
      "Os dólares e libras são convertidos às taxas acima, que são suposições. Confirma-as antes de reservar.",
    item: "Item",
    priceQty: "Preço × qtd.",
    eur: "EUR",
    activities: "Atividades no plano",
    noActivities: "Ainda não há atividades com preço no plano.",
    subtotal: "Subtotal",
    buffer: (pct: number) => `Margem (${pct}%)`,
    total: "Total",
    each: "Cada um",
  },
);
