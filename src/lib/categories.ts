/** Place categories: names as stored in the database, with icon and colour from the prototype. */
export const CATEGORIES = [
  {
    key: "view",
    name: "Views & landmarks",
    icon: "M9 21V5l3-3 3 3v16M6 21h12M9 9h6M9 13h6M9 17h6",
  },
  {
    key: "walk",
    name: "Parks & walks",
    icon: "M12 3a5 5 0 0 0-4 8 5 5 0 0 0 8 0 5 5 0 0 0-4-8zM12 14v7M9 21h6",
  },
  { key: "museum", name: "Museums", icon: "M3 9l9-5 9 5M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18" },
  {
    key: "food",
    name: "Food",
    icon: "M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10",
  },
  { key: "shop", name: "Shopping", icon: "M6 8h12l1 13H5L6 8zM9 8a3 3 0 0 1 6 0" },
  { key: "night", name: "Nightlife", icon: "M6 3h12l-6 9-6-9zM12 12v8M8 21h8" },
  {
    key: "show",
    name: "Games & shows",
    icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  },
  { key: "do", name: "Activities", icon: "M12 2v20M4 7l16 10M20 7L4 17" },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]["key"];
export type CategoryName = (typeof CATEGORIES)[number]["name"];
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_NAMES = CATEGORIES.map((c) => c.name) as CategoryName[];

const byName = new Map<string, Category>(CATEGORIES.map((c) => [c.name, c]));

/** Category for a stored name; unknown names fall back to Activities. */
export function categoryOf(name: string): Category {
  return byName.get(name) ?? CATEGORIES[CATEGORIES.length - 1];
}

export function categoryIndex(name: string): number {
  const i = CATEGORIES.findIndex((c) => c.name === name);
  return i < 0 ? CATEGORIES.length : i;
}

/** CSS colour for a category, e.g. var(--c-view). */
export const categoryColor = (name: string) => `var(--c-${categoryOf(name).key})`;
