import type { IconTabEntry } from '../../Shared/icon-tabs/web/iconTabs';
// The data that the page script reads: the fields of the Cooking page, and the data of setData.

// One entry of the prediction list of the Cooking page (State.lastPredictionEntries), with the fields
// that the mod adds (PreviewLogic.AddPreviews in C#).
export interface PredictionEntry {
  RecipeId: number;
  Level: number;
  Name: string;
  Icon: string;
  // The preview lines: one line for each quality level, '|'-split cells, the quality level first.
  Preview?: string;
  // The lines of the dish card tooltip.
  PreviewTip?: string;
  // The preview lines of one portion, for the portion switch.
  PreviewPortion?: string;
  // 1: the dish has no codex entry, so the card shows the codex mark.
  Codex?: number;
}

// An item that showItemTip shows.
export interface TipItem {
  name?: string;
  configId: number;
  canCook?: boolean;
}

// A bag item as the backpack and pot grids give it to onItemRendered and getItems (mapItem of webui-bag.js).
export interface BagItemData {
  id?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  useTimes?: number;
  useTimesMax?: number;
  // The item of the game message; category 1 is food.
  // burnable: the item is fuel for a stove.
  _raw?: { configId: number; category?: number; canCook?: boolean; needCut?: boolean; burnable?: boolean };
}

// One cell of a grid, as getOccupiedSlots of webui-bag.js gives it.
export interface Slot {
  r: number;
  c: number;
}

export interface GridConfig {
  cols: number;
  rows: number;
  onItemRendered?: (el: HTMLElement, itemData: BagItemData) => void;
}

// The backpack and pot grids of webui-bag.js (createGridBag).
export interface BagGrid {
  getConfig(): GridConfig;
  renderItems(): void;
  refresh(backendItems: unknown[]): void;
  getItems(): BagItemData[];
  getOwnerId(): number | string;
  // The end of a drag: applies a refresh that came during the drag; true when there was one.
  _flushPendingRefresh(): boolean;
  updateItemPosition(itemId: string, containerId: string, col: number, row: number): void;
  // Whether the item of the drag can be dropped on these cells; the drag calls it through the grid object.
  checkValidity(slots: Slot[], draggedId: string): boolean;
  getOccupiedSlots(row: number, col: number, w: number, h: number): Slot[];
}

// A frame that the script visits: the errors of its wrappers, and the ones already reported to C#.
export type ModWindow = Window & typeof globalThis & {
  __cookingErrors?: Record<string, boolean>;
  __cookingErrorsReported?: Record<string, boolean>;
};

// The storage window frame (BackpackUI.html), and the mark of the script.
export type StorageWindow = ModWindow & {
  __projectCookStorage?: boolean;
};

// A window of the food sort of webui-bag.js grids: the container grid (backpack), and the second grid that shows the
// numbers in place: the cooking station (pot) of the cooking window, or the Food Storage grid (foodBag) of the Rat
// Cage window. sorted: the items show the packed places now (not Default, and they fit).
export type GridSortWindow = ModWindow & {
  backpack: BagGrid;
  pot?: BagGrid;
  foodBag?: BagGrid;
  // The stove of the cooking window (the page global cookingConfig): cookType 2 is electric.
  cookingConfig?: { cookType?: number; fuelSlotCount?: number };
  // The state of the food sort of the container grid.
  __projectCookCookSort?: { items: BagItemData[] | null; real: Map<string, [number, number]>; dim: Set<number | string>; drawn: string; sorted: boolean; sortSeen: unknown };
};

// The Rat Cage frame (RatCage.html).
export type RatCageWindow = GridSortWindow & { foodBag: BagGrid };

// The Cooking frame: the page functions that the script wraps or calls, and the marks of the script.
export type CookingWindow = GridSortWindow & {
  renderPredictionList(entries: PredictionEntry[]): void;
  // The rows of the Recipe Book, and the count "Unlocked A / B" in its title.
  renderRecipeListFromData(recipes: RecipeRow[]): void;
  updateRecipeCount(): void;
  // The game's tooltip of the Recipe Book rows: the text of buildTip in #recipeTooltip while the pointer is on el.
  bindRecipeTooltip?(el: HTMLElement, buildTip: () => string): void;
  // The wrapper of the Recipe Book: the game's render and count, the last rows that the game gave (unfiltered), and
  // the data version of the last draw.
  // unknownOff: a draw found no "?" icon on an unknown recipe row, so the frame shows no unknown row.
  // order: the groups of the rows of the last draw; hold: the held order of the game (fillHold) at the last draw.
  __projectCookBook?: { render: (recipes: RecipeRow[]) => void; count: () => void; rows: RecipeRow[]; drawn: number; unknownOff?: boolean;
    order: number[]; hold?: { groups: number[] } | null };
  showItemTip(item: TipItem): void;
  moveTooltip(e: MouseEvent): void;
  pot: BagGrid;
  // The wrappers are installed.
  __cookingPreview?: boolean;
  __cookingTierMark?: boolean;
  // The data version of the last draw of the bag items.
  __projectCookDrawn?: number;
  // The last call of drawPortionSwitch, which its title observer draws again after a write of the title, with the
  // data version of that call.
  __projectCookPortion?: { show: boolean; redraw: () => void; version: number };
};

// The data of setData (PageJson.DataJson in C#), by config ID: the tooltip lines of each ingredient, and
// the tier of each ingredient that the page marks (1 High, 3 Low).
export interface PageData {
  tips: Record<string, string>;
  tiers: Record<string, number>;
  // The page features that are on in the config (PageJson.DataJson): dimUncookable, portionSwitch,
  // codexMarks.
  features?: string[];
  // The labels of the portion switch: the whole dish, then one portion.
  portion?: string[];
  // The book data of the Recipe Book (PageJson.Book in C#); no book data while the codex cannot be read.
  book?: BookData;
  // The row split toggle (PageJson.RowToggle in C#); no field before the first refresh.
  rowToggle?: RowToggle;
}

// The row split toggle: whether it shows, whether row split is on at the open cooking station, and its label.
export interface RowToggle {
  show: boolean;
  on: boolean;
  label: string;
}

// The codex of the Recipe Book: the dish entries that are unlocked and all dish entries, and the ids of the recipes
// whose dish has no codex entry, and the words of the Codex filter. A locked codex (guide mode, explore mode) has the
// lock alone.
export interface BookData {
  locked: boolean;
  unlocked?: number;
  total?: number;
  ids?: number[];
  words?: BookWords;
  // The unknown recipe rows of the Codex filter (UnknownRecipesWithIngredients, UnknownRecipesWithoutIngredients), in the order of C#; no field while it is off.
  unknown?: UnknownRow[];
}

// One unknown recipe row (PageJson.UnknownRow in C#): the fields of a game row that the game's texts and status give,
// with the dish key as its group.
export interface UnknownRow {
  recipeId: number;
  groupId: number;
  name: string;
  costText: string;
  effectText: string;
  status: number;
  // A ready row: its dishes on the cooking station, and whether one more dish can go in.
  potCount?: number;
  canAddMore?: boolean;
}

// The words of the Codex filter (PageJson.BookWords in C#): the game's word Codex, the first line of the tooltip
// ("Dish Codex {0} / {1}"), the line of the missing dishes ({0}), the click line while it is off and while it is on,
// and the line of an empty filtered list.
export interface BookWords {
  codex: string;
  title: string;
  missing: string;
  showOnly: string;
  showAll: string;
  empty: string;
}

// One row of the Recipe Book as the game's RecipeMsg gives it (renderRecipeListFromData of Cooking.html).
export interface RecipeRow {
  recipeId: number;
  groupId: number;
  variantCount?: number;
  status?: number;
  craftLocked?: boolean;
  potCount?: number;
  canAddMore?: boolean;
  name?: string;
  // The fields that the game's render reads; an unknown recipe row sets them.
  costText?: string;
  effectText?: string;
  icon?: string;
  craftLockText?: string;
  variantsJson?: string;
}

// The icon tab list of the newest open of a food window (PageJson.IconTabsJson in C#): the page id of the window, the
// open id, and each tab in the order of the page reducer.
export interface IconTabList {
  page: string;
  open: number;
  tabs: IconTabEntry[];
}

export interface ProjectCookApi {
  setData(data: PageData, sort?: SortData): string;
  setSortData(sort: SortData): string;
  setIconTabs(list: IconTabList): string;
  // The icon tabs of a frame at its load (the watch of the frames of the root page calls it).
  frameLoaded(w: Window): void;
  apply(): string;
  // The sort data of the last send, for the frames and the tests.
  sortData(): SortData | null;
  // The book data of the last send, for the tests.
  bookData(): BookData | null;
}

declare global {
  interface Window {
    // The interface of the page script in the root page.
    __projectCook?: ProjectCookApi;
    // The channel to C#, in the root page of the game (PageMessages.cs).
    vuplex?: { postMessage(message: string): void };
  }
}

// The numbers of the food sort for the open storage (PageJson.SortDataJson in C#). "n" of an item, by its logic
// id: Satiety, Morale, Stamina, Life, the trade value, and the sort key of the days left (-1 for an expired item);
// null is no number. "d" is the text of the days badge.
export interface SortItem {
  n: (number | null)[];
  d: string | null;
  // The config id: a tie of the numbers groups the same items.
  c?: number;
  // 1: a food of the codex that the player has never tasted, which shows the codex mark with Codex.
  x?: number;
}

export interface SortData {
  owner: string;
  // The owner of the Backpack side of the storage window, whose items are in items too (none in the cooking window).
  bag?: string;
  words: { choices: string[]; expired: string; sort: string };
  items: Record<string, SortItem>;
}
