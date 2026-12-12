import { describe, expect, it } from "vitest";
import type { DraftSettings, Map, Tile } from "~/types";
import { getExtraTiles, getTileList } from "./tileList";

const pos = { x: 0, y: 0 };

// Distributes over the Tile union so each variant keeps its own fields.
type TileSpec<T = Tile> = T extends Tile ? Omit<T, "idx" | "position"> : never;

function buildMap(tiles: TileSpec[]): Map {
  return tiles.map((tile, idx) => ({ ...tile, idx, position: pos }) as Tile);
}

const homes: Record<number, string> = { 1: "1", 2: "52" };
const homeSystemId = (tile: { playerId?: number }) =>
  tile.playerId !== undefined ? homes[tile.playerId] : "0";

describe("getTileList", () => {
  it("includes the center tile and sorts numerically", () => {
    const map = buildMap([
      { type: "SYSTEM", systemId: "18" },
      { type: "SYSTEM", systemId: "100" },
      { type: "SYSTEM", systemId: "26" },
      { type: "HOME", playerId: 2 },
      { type: "HOME", playerId: 1 },
    ]);

    expect(getTileList(map, { homeSystemId })).toEqual([
      "1",
      "18",
      "26",
      "52",
      "100",
    ]);
  });

  it("skips closed, open and unresolved home tiles", () => {
    const map = buildMap([
      { type: "SYSTEM", systemId: "18" },
      { type: "CLOSED" },
      { type: "OPEN" },
      { type: "HOME" },
    ]);

    expect(getTileList(map, { homeSystemId })).toEqual(["18"]);
  });

  it("lists hyperlanes by physical tile number regardless of side or rotation", () => {
    const map = buildMap([
      { type: "SYSTEM", systemId: "18" },
      { type: "SYSTEM", systemId: "83B", rotation: 180 },
      { type: "SYSTEM", systemId: "91A" },
      { type: "SYSTEM", systemId: "119", rotation: 60 },
    ]);

    expect(getTileList(map, { homeSystemId })).toEqual([
      "18",
      "83",
      "91",
      "119",
    ]);
  });

  it("can leave hyperlanes out", () => {
    const map = buildMap([
      { type: "SYSTEM", systemId: "18" },
      { type: "SYSTEM", systemId: "83B", rotation: 180 },
      { type: "SYSTEM", systemId: "119" },
      { type: "SYSTEM", systemId: "26" },
    ]);

    expect(getTileList(map, { homeSystemId, hideHyperlanes: true })).toEqual([
      "18",
      "26",
    ]);
  });

  it("includes extra tiles that can enter play later", () => {
    const map = buildMap([
      { type: "SYSTEM", systemId: "18" },
      { type: "SYSTEM", systemId: "100" },
    ]);

    expect(getTileList(map, { homeSystemId, extraTiles: ["81"] })).toEqual([
      "18",
      "81",
      "100",
    ]);
  });

  it("sorts non-numeric tile ids after numbered tiles", () => {
    const map = buildMap([
      { type: "SYSTEM", systemId: "ALBION" },
      { type: "SYSTEM", systemId: "18" },
    ]);

    expect(getTileList(map, { homeSystemId })).toEqual(["18", "ALBION"]);
  });
});

describe("getExtraTiles", () => {
  const settings = (overrides: Partial<DraftSettings>) =>
    ({
      factionGameSets: ["base", "pok"],
      tileGameSets: ["base", "pok"],
      ...overrides,
    }) as DraftSettings;

  it("adds the supernova for every Twilight's Fall draft", () => {
    expect(
      getExtraTiles(settings({ draftGameMode: "twilightsFall" }), ["sol"]),
    ).toEqual(["81"]);
  });

  it("adds the supernova for Thunder's Edge drafts with Muaat", () => {
    const te = settings({ factionGameSets: ["base", "pok", "te"] });
    expect(getExtraTiles(te, ["sol", "muaat"])).toEqual(["81"]);
    expect(getExtraTiles(te, ["sol", undefined])).toEqual([]);
  });

  it("does not add the supernova without Thunder's Edge", () => {
    expect(getExtraTiles(settings({}), ["muaat"])).toEqual([]);
  });
});
