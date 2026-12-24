// The codex part of the Recipe Book of the cooking window:
// - the trophy coin of the dish cards at the icon of each row whose recipe is in the book data (its dish has no codex
//   entry);
// - the Codex filter, a button "Codex A / B" in the title in place of the game's "Unlocked A / B": a click shows only
//   the marked rows, in the game's order, and a second click all rows.
// - with the page feature unknownCodexRecipes, the unknown recipe rows of the book data in the filtered list: rows of
//   the recipes that the character does not know, which the game's render draws as its own rows with the "?" icon.
// The wrappers keep the game's render and count: the filter gives the game's render only the marked rows, so their
// clicks, their merged rows, and their tooltips work as without the mod. The rows that the game gave stay the source
// of each draw, and State.lastRecipes keeps them, so a draw of the game itself (a merged row that opens, a language
// change) goes through the wrapper with all rows.
import { CODEX_ICON } from './codexIcon';
import { codexMarksOn } from './codexMark';
import { addError, hasFeature, view } from './core';
import type { BookData, BookWords, CookingWindow, RecipeRow, UnknownRow } from './types';

// The book data when the Recipe Book shows its codex part, or null: the feature off, no book data, or a locked codex.
function activeBook(): (BookData & { ids: number[] }) | null {
  const book = view.data.book;
  if (!codexMarksOn() || !book || book.locked || !book.ids) return null;
  return book as BookData & { ids: number[] };
}

export function installCodexBook(w: CookingWindow): void {
  // A second install keeps the game's functions of the first one, so the wrappers do not stack.
  const first = w.__projectCookBook;
  w.__projectCookBook = {
    render: first ? first.render : w.renderRecipeListFromData,
    count: first ? first.count : w.updateRecipeCount,
    rows: first ? first.rows : [],
    drawn: -1,
    order: [],
  };
  w.renderRecipeListFromData = function (recipes: RecipeRow[]) {
    w.__projectCookBook!.rows = recipes || [];
    draw(w);
  };
  w.updateRecipeCount = function () {
    w.__projectCookBook!.count();
    try { drawFilter(w); } catch (e) { addError(w, 'codexBook: filter: ' + e); }
  };
}

// Draws the rows again from the last rows that the game gave, when the data came after the last draw (new book data).
// With the codex marks off a draw is the game's own, so a new data version needs none.
export function redrawBook(w: CookingWindow): void {
  if (w.__projectCookBook && w.__projectCookBook.drawn !== view.version && codexMarksOn()) draw(w);
}

function unknownOn(): boolean {
  return !!view.data.features && view.data.features.indexOf('unknownCodexRecipes') >= 0;
}

// The unknown recipe rows of the book data whose recipe is in the ids, or none: the feature off, the game parts of a row
// missing, a row without a field, or a draw of this frame without the "?" icon.
function unknownRows(w: CookingWindow, book: BookData, ids: Set<number>): UnknownRow[] {
  if (!unknownOn() || !book.unknown || w.__projectCookBook!.unknownOff || !hasFeature(w, w.document, 'unknownBook')) return [];
  for (const u of book.unknown) {
    if (typeof u.recipeId !== 'number' || typeof u.groupId !== 'number' || typeof u.name !== 'string' || typeof u.costText !== 'string' || typeof u.status !== 'number') {
      addError(w, 'codexBook: an unknown recipe row without a field');
      return [];
    }
  }
  return book.unknown.filter((u) => ids.has(u.recipeId));
}

// A row of the game's row message for an unknown recipe: no icon (the game draws its "?"), one recipe, not locked. The
// group is the negative recipe id, so it is never the group of a known dish (data-gid of the row). A ready row with
// canAddMore shows Load with the count of its dishes, as a known row does.
function gameRow(u: UnknownRow): RecipeRow {
  return { recipeId: u.recipeId, groupId: -u.recipeId, potCount: u.potCount, canAddMore: u.canAddMore, name: u.name, costText: u.costText, effectText: u.effectText || '', status: u.status,
    icon: '', craftLocked: false, craftLockText: '', variantCount: 1, variantsJson: '' };
}

// The filtered list with the unknown recipe rows: the Ready rows, the Load rows, then the rest, the marked rows of the
// game first in each part, in the game's order.
function merge(marked: RecipeRow[], unknown: RecipeRow[]): RecipeRow[] {
  const ready = (r: RecipeRow) => !r.craftLocked && r.status === 2;
  const load = (r: RecipeRow) => !r.craftLocked && r.status === 1;
  const rest = (r: RecipeRow) => !ready(r) && !load(r);
  return [...marked.filter(ready), ...unknown.filter(ready), ...marked.filter(load), ...unknown.filter(load),
    ...marked.filter(rest), ...unknown.filter(rest)];
}

// The drawn rows of the Recipe Book by the group of their dish (data-gid). The game draws the rows in another order
// than it gets them while it holds the order of a click on Load, and it leaves out the rows that a search hides.
function drawnRows(w: CookingWindow): Map<number, HTMLElement> {
  const items = w.document.querySelectorAll<HTMLElement>('#recipeList > .book-item');
  return new Map(Array.from(items, (item) => [Number(item.dataset.gid), item]));
}

// True when the game drew its "?" icon on each unknown recipe row that the list shows.
function unknownDrawn(drawn: Map<number, HTMLElement>, unknown: RecipeRow[]): boolean {
  return unknown.every((r) => {
    const item = drawn.get(r.groupId);
    return !item || !!item.querySelector('.ico-ph');
  });
}

// After a click on Load the game holds the order of its own rows (fillHold) until the pointer leaves the list. A new
// hold gets the order of the last draw, so the unknown recipe rows keep their places too.
function holdOrder(w: CookingWindow): void {
  const state = w.__projectCookBook!;
  let hold: { groups: number[] } | null = null;
  try { hold = w.eval('fillHold') as { groups: number[] } | null; } catch { /* a game with no held order */ }
  if (hold && hold !== state.hold) hold.groups = state.order;
  state.hold = hold;
}

function draw(w: CookingWindow): void {
  const state = w.__projectCookBook!;
  const rows = state.rows;
  state.drawn = view.version;
  const book = activeBook();
  const ids = book ? new Set(book.ids) : null;
  let shown = ids && view.codexFilter ? rows.filter((r) => ids.has(r.recipeId)) : rows;
  const unknown = ids && view.codexFilter ? unknownRows(w, book!, ids).map(gameRow) : [];
  if (unknown.length) shown = merge(shown, unknown);
  holdOrder(w);
  state.render(shown);
  state.order = shown.map((r) => r.groupId);
  try { (w.eval('State') as { lastRecipes: RecipeRow[] }).lastRecipes = rows; } catch (e) { addError(w, 'codexBook: no State: ' + e); }
  const drawn = drawnRows(w);
  if (unknown.length && !unknownDrawn(drawn, unknown)) {
    addError(w, 'codexBook: no .ico-ph in an unknown recipe row');
    state.unknownOff = true;
    draw(w);
    return;
  }
  try {
    if (ids) markRows(w, drawn, shown, ids);
    if (ids && view.codexFilter && !shown.length && book!.words) {
      const empty = w.document.createElement('div');
      empty.className = 'projectcook-codex-empty';
      empty.textContent = book!.words.empty;
      w.document.getElementById('recipeList')?.appendChild(empty);
    }
    drawFilter(w);
  } catch (e) { addError(w, 'codexBook: ' + e); }
}

function markRows(w: CookingWindow, drawn: Map<number, HTMLElement>, shown: RecipeRow[], ids: Set<number>): void {
  for (const row of shown) {
    const item = drawn.get(row.groupId);
    if (!item || !ids.has(row.recipeId)) continue;
    const ico = item.querySelector('.book-ico');
    if (!ico) { addError(w, 'codexBook: no .book-ico in a Recipe Book row'); continue; }
    if (item.querySelector('.projectcook-codex')) continue;
    // The same coin as on a dish card, in a wrapper of the icon and the coin.
    const wrap = w.document.createElement('span');
    wrap.className = 'projectcook-codex-wrap';
    ico.parentNode!.insertBefore(wrap, ico);
    wrap.appendChild(ico);
    const mark = w.document.createElement('span');
    mark.className = 'projectcook-codex';
    mark.innerHTML = CODEX_ICON;
    wrap.appendChild(mark);
  }
}

function fmt(text: string, ...args: (string | number)[]): string {
  return text.replace(/\{(\d)\}/g, (all, i) => (args[+i] !== undefined ? String(args[+i]) : all));
}

// The three lines of the tooltip: the counts, the dishes of the marked rows and of the unknown recipe rows (their
// groupId is the dish key, so two recipes of one dish count once), and what a click does.
function tipText(w: CookingWindow, book: BookData, words: BookWords, rows: RecipeRow[]): string {
  const ids = new Set(book.ids);
  const dishes = new Set(rows.filter((r) => ids.has(r.recipeId)).map((r) => r.groupId));
  for (const u of unknownRows(w, book, ids)) dishes.add(u.groupId);
  return [fmt(words.title, book.unlocked ?? 0, book.total ?? 0), fmt(words.missing, dishes.size),
    view.codexFilter ? words.showAll : words.showOnly].join('\n');
}

// The button in the title, or the game's count when the Recipe Book shows no codex part or a part of the title is
// missing.
function drawFilter(w: CookingWindow): void {
  const doc = w.document;
  const title = doc.getElementById('recipePanelTitle');
  const count = doc.getElementById('recipeCountDisplay');
  let button = title?.querySelector<HTMLButtonElement>('.projectcook-codex-filter') ?? null;
  const book = activeBook();
  if (!title || !count || !book || !book.words) {
    button?.remove();
    if (count) count.style.display = '';
    return;
  }
  const words = book.words;
  count.style.display = 'none';
  if (!button) {
    button = doc.createElement('button');
    button.type = 'button';
    button.className = 'projectcook-codex-filter';
    button.innerHTML = CODEX_ICON + '<span></span>';
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      const tip = doc.getElementById('recipeTooltip');
      const open = !!tip && tip.style.display === 'block';
      view.codexFilter = !view.codexFilter;
      draw(w);
      // The game's tooltip shows the text of its last mouseenter, and the game hides it at each draw of the list
      // (renderRecipeListFromData, game 1.2.24613), while the pointer stays on the button: the click line changes
      // here, and the tooltip shows again.
      const current = activeBook();
      if (tip && open && current && current.words) {
        tip.textContent = tipText(w, current, current.words, w.__projectCookBook!.rows);
        tip.style.display = 'block';
      }
    });
    const tipOf = (): string => {
      const current = activeBook();
      return current && current.words ? tipText(w, current, current.words, w.__projectCookBook!.rows) : '';
    };
    if (typeof w.bindRecipeTooltip === 'function') w.bindRecipeTooltip(button, tipOf);
    else button.addEventListener('mouseenter', () => { button!.title = tipOf(); });
  }
  if (button.parentNode !== title || title.lastElementChild !== button) title.appendChild(button);
  button.querySelector('span')!.textContent = words.codex + ' ' + (book.unlocked ?? 0) + ' / ' + (book.total ?? 0);
  button.setAttribute('aria-pressed', String(view.codexFilter));
  button.setAttribute('aria-label', fmt(words.title, book.unlocked ?? 0, book.total ?? 0));
}
