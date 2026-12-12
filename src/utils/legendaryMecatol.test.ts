import { describe, expect, it } from "vitest";
import type { DraftSettings, Map } from "~/types";
import { usesLegendaryMecatol, withLegendaryMecatol } from "./map";

const settings = (overrides: Partial<DraftSettings>) =>
  ({
    factionGameSets: ["base", "pok"],
    tileGameSets: ["base", "pok"],
    ...overrides,
  }) as DraftSettings;

describe("usesLegendaryMecatol", () => {
  it("defaults to on when Thunder's Edge is in use", () => {
    expect(usesLegendaryMecatol(settings({ tileGameSets: ["te"] }))).toBe(true);
    expect(usesLegendaryMecatol(settings({ factionGameSets: ["te"] }))).toBe(
      true,
    );
  });

  it("respects the setting being turned off", () => {
    expect(
      usesLegendaryMecatol(
        settings({ tileGameSets: ["te"], legendaryMecatol: false }),
      ),
    ).toBe(false);
  });

  it("never applies without Thunder's Edge", () => {
    expect(usesLegendaryMecatol(settings({ legendaryMecatol: true }))).toBe(
      false,
    );
  });
});

describe("withLegendaryMecatol", () => {
  it("swaps 18 for 112 and leaves other tiles alone", () => {
    const pos = { x: 0, y: 0 };
    const map: Map = [
      { idx: 0, position: pos, type: "SYSTEM", systemId: "18" },
      { idx: 1, position: pos, type: "SYSTEM", systemId: "26" },
      { idx: 2, position: pos, type: "OPEN" },
    ];

    expect(
      withLegendaryMecatol(map).map((t) => t.type === "SYSTEM" && t.systemId),
    ).toEqual(["112", "26", false]);
  });
});
