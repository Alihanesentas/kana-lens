import { describe, expect, test, vi } from "vitest";
import { savedWords, type SavedWord, type Store } from "../src/saved";

const word = (surface: string): SavedWord => ({ surface, reading: surface, romaji: surface, meaning: surface });
const [cat, dog, bird] = [word("猫"), word("犬"), word("鳥")];

function memory(): Store & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
}
const names = (list: SavedWord[]) => list.map((w) => w.surface);

describe("the app open in two tabs", () => {
  // Both opened with 猫 saved, then 犬 was saved in the other one.
  function twoTabs() {
    const store = memory();
    savedWords(store).toggle(cat);
    const [here, other] = [savedWords(store), savedWords(store)];
    other.toggle(dog);
    return { here, kept: () => names(savedWords(store).list()) };
  }

  test("saving a word keeps the one saved in the other tab", () => {
    const { here, kept } = twoTabs();
    here.toggle(bird);
    expect(kept()).toEqual(["鳥", "犬", "猫"]);
  });

  test("so do saving several, removing, restoring and answering", () => {
    const changes: ((here: ReturnType<typeof savedWords>) => void)[] = [
      (here) => here.addAll([bird]),
      (here) => here.remove("猫"),
      (here) => here.restore([bird]),
      (here) => here.answer("猫", true),
    ];
    for (const change of changes) {
      const { here, kept } = twoTabs();
      change(here);
      expect(kept()).toContain("犬");
    }
  });

  test("so does taking back a removal", () => {
    const store = memory();
    savedWords(store).toggle(cat);
    const [here, other] = [savedWords(store), savedWords(store)];
    const removed = here.remove("猫")!;
    other.reload();
    other.toggle(dog);
    here.putBack(removed);
    expect(names(savedWords(store).list())).toEqual(["猫", "犬"]);
  });

  test("saving a word the other tab saved already does not remove it", () => {
    const { here, kept } = twoTabs();
    here.toggle(dog);
    expect(kept()).toEqual(["犬", "猫"]);
  });
});

test("a store that refuses to write leaves the list working", () => {
  const silent = vi.spyOn(console, "error").mockImplementation(() => {});
  const saved = savedWords({
    getItem: () => JSON.stringify([cat]),
    setItem: () => {
      throw new Error("full");
    },
  });
  saved.toggle(dog);
  saved.toggle(bird);
  expect(names(saved.list())).toEqual(["鳥", "犬", "猫"]);
  silent.mockRestore();
});
