import { categoryOf } from "@/lib/categories";
import type { Locale } from "./locale";

/** Category names as shown. The database keeps the English name; this is only the label. */
const PT: Record<string, string> = {
  view: "Vistas e monumentos",
  walk: "Parques e passeios",
  museum: "Museus",
  food: "Comida",
  shop: "Compras",
  night: "Vida noturna",
  show: "Jogos e espetáculos",
  do: "Atividades",
};

export function categoryName(name: string, locale: Locale): string {
  if (locale === "en") return name;
  return PT[categoryOf(name).key] ?? name;
}
