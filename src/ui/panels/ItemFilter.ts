import { STAT_IDS, type StatId } from "@/game/character/stats";
import { categoryOf, ITEMS, type ItemId } from "@/game/items/catalog";
import { RARITIES, RARITY_LABELS, type Rarity } from "@/game/items/resources";
import { el } from "../dom";
import { STAT_LABELS, weaponElement } from "../statTexts";

/** How the listed entries are ordered (and grouped, where the panel groups them). */
export type SortKey = "type" | "rarity" | "element";

/** What a filtered entry is: its rarity, its type (a value of the panel's own types) and its elements. */
export interface Filterable {
  /** None for what has no rarity (the spells): only listed with every rarity. */
  readonly rarity: Rarity | null;
  readonly type: string;
  /** The characteristics it is tied to: a weapon's element, the points an outfit item adds; none for the others. */
  readonly elements: readonly StatId[];
}

/** The choices of the filter: "all" lets everything through. */
export interface FilterState {
  readonly rarity: Rarity | "all";
  readonly type: string;
  readonly element: StatId | "all";
  readonly sort: SortKey;
}

export interface FilterType {
  readonly value: string;
  readonly label: string;
}

/** The elements of an item: a weapon's own, the characteristics an outfit item adds points to; none for the others. */
export function elementsOf(id: ItemId): StatId[] {
  const item = ITEMS[id];
  if (item.kind === "cosmetic") return STAT_IDS.filter((stat) => (item.stats[stat] ?? 0) > 0);
  const element = weaponElement(id);
  return element ? [element] : [];
}

/** An item as the filters see it: its rarity, its category as type, its elements. */
export function filterableItem(id: ItemId): Filterable {
  return { rarity: ITEMS[id].rarity, type: categoryOf(id), elements: elementsOf(id) };
}

export const SORT_LABELS: Readonly<Record<SortKey, string>> = { type: "Type", rarity: "Rareté", element: "Élément" };

/** Rank of an entry along `sort`, from the panel's own type order: entries are listed by growing rank. */
export function rankOf(entry: Filterable, sort: SortKey, types: readonly FilterType[]): number {
  if (sort === "rarity") return entry.rarity ? RARITIES.indexOf(entry.rarity) : RARITIES.length;
  if (sort === "element") return entry.elements.length ? STAT_IDS.indexOf(entry.elements[0]) : STAT_IDS.length;
  return types.findIndex((type) => type.value === entry.type);
}

/** Heading of the group of an entry, along `sort`. */
export function groupOf(entry: Filterable, sort: SortKey, types: readonly FilterType[]): string {
  if (sort === "rarity") return entry.rarity ? RARITY_LABELS[entry.rarity] : "Sans rareté";
  if (sort === "element") return entry.elements.length ? STAT_LABELS[entry.elements[0]] : "Sans élément";
  return types.find((type) => type.value === entry.type)?.label ?? "";
}

/**
 * A bar of drop-down lists over the panels' lists: filter by rarity, by type and by element, and sort along one of
 * them. Every change calls `onChange` with the new state; `matches` tells whether an entry passes the filters.
 */
export class ItemFilter {
  readonly root = el("div", "filter");
  private current: FilterState = { rarity: "all", type: "all", element: "all", sort: "type" };
  private readonly reset = el("button", "filter__reset", "Réinitialiser");
  private readonly selects: HTMLSelectElement[] = [];

  constructor(
    private readonly types: readonly FilterType[],
    private readonly onChange: (state: FilterState) => void,
  ) {
    this.root.append(
      this.select("Rareté", "rarity", [["all", "Toutes"], ...RARITIES.map((rarity): [string, string] => [rarity, RARITY_LABELS[rarity]])]),
      this.select("Type", "type", [["all", "Tous"], ...types.map(({ value, label }): [string, string] => [value, label])]),
      this.select("Élément", "element", [["all", "Tous"], ...STAT_IDS.map((stat): [string, string] => [stat, STAT_LABELS[stat]])]),
      this.select("Trier par", "sort", Object.entries(SORT_LABELS)),
    );
    this.reset.type = "button";
    this.reset.addEventListener("click", () => {
      this.current = { rarity: "all", type: "all", element: "all", sort: "type" };
      for (const select of this.selects) select.selectedIndex = 0;
      this.changed();
    });
    this.root.append(this.reset);
    this.reset.hidden = true;
  }

  get state(): FilterState {
    return this.current;
  }

  matches(entry: Filterable): boolean {
    const { rarity, type, element } = this.current;
    return (
      (rarity === "all" || entry.rarity === rarity) &&
      (type === "all" || entry.type === type) &&
      (element === "all" || entry.elements.includes(element))
    );
  }

  /** Orders `ids` along the sort, keeping their order within a rank. */
  sort<T>(ids: readonly T[], entryOf: (id: T) => Filterable): T[] {
    const { sort } = this.current;
    return [...ids].sort((a, b) => rankOf(entryOf(a), sort, this.types) - rankOf(entryOf(b), sort, this.types));
  }

  /** The group heading of an entry, along the sort. */
  groupOf(entry: Filterable): string {
    return groupOf(entry, this.current.sort, this.types);
  }

  private select(label: string, key: keyof FilterState, options: readonly [string, string][]): HTMLElement {
    const field = el("label", "filter__field");
    const select = el("select", "filter__select");
    for (const [value, text] of options) {
      const option = el("option", undefined, text);
      option.value = value;
      select.append(option);
    }
    select.addEventListener("change", () => {
      this.current = { ...this.current, [key]: select.value };
      // Gives the keys back to the game's shortcuts (a focused list keeps them).
      select.blur();
      this.changed();
    });
    this.selects.push(select);
    field.append(el("span", "filter__label", label), select);
    return field;
  }

  private changed(): void {
    const { rarity, type, element, sort } = this.current;
    this.reset.hidden = rarity === "all" && type === "all" && element === "all" && sort === "type";
    this.onChange(this.current);
  }
}
