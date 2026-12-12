import { systemData } from "~/data/systemData";
import type {
  DraftSettings,
  FactionId,
  HomeTile,
  Map,
  SystemId,
} from "~/types";
import { usesThundersEdge } from "./map";

const MUAAT_SUPERNOVA_ID = "81";

/**
 * Tiles that aren't on the map at setup but can enter play, so the group
 * needs them on hand.
 */
export function getExtraTiles(
  settings: DraftSettings,
  factions: (FactionId | undefined)[],
): SystemId[] {
  // Twilight's Fall: any player can place the supernova via a paradigm.
  const twilightsFall = settings.draftGameMode === "twilightsFall";
  // Thunder's Edge: Muaat can bring the supernova into play.
  const teMuaat = usesThundersEdge(settings) && factions.includes("muaat");
  return twilightsFall || teMuaat ? [MUAAT_SUPERNOVA_ID] : [];
}

type TileListOptions = {
  /** Resolves a home tile to its system id, or undefined when not yet known. */
  homeSystemId: (tile: HomeTile) => SystemId | "0" | undefined;
  /** Leave hyperlane tiles out of the list. */
  hideHyperlanes?: boolean;
  /** Tiles that aren't on the map at setup but can enter play. */
  extraTiles?: SystemId[];
};

/**
 * Physical tile number for a system id. Hyperlanes are stored per side
 * (e.g. "83A" / "83B"), but both sides are the same cardboard tile.
 */
function physicalTileNumber(systemId: SystemId): string {
  return systemId.replace(/^(\d+)[AB]$/i, "$1");
}

function compareTileNumbers(a: string, b: string): number {
  const na = Number(a);
  const nb = Number(b);
  const aNumeric = !Number.isNaN(na);
  const bNumeric = !Number.isNaN(nb);
  if (aNumeric && bNumeric) return na - nb;
  if (aNumeric !== bNumeric) return aNumeric ? -1 : 1;
  return a.localeCompare(b);
}

/**
 * Sorted list of the physical tile numbers needed to set up a drafted map,
 * including the center tile. Unlike the external map strings, this is meant
 * for people pulling tiles out of the box, not for import into other tools.
 */
export function getTileList(map: Map, options: TileListOptions): string[] {
  const tiles: string[] = [...(options.extraTiles ?? [])];

  for (const tile of map) {
    if (tile.type === "SYSTEM") {
      const isHyperlane = systemData[tile.systemId]?.type === "HYPERLANE";
      if (options.hideHyperlanes && isHyperlane) continue;
      tiles.push(physicalTileNumber(tile.systemId));
    } else if (tile.type === "HOME") {
      const id = options.homeSystemId(tile);
      if (id && id !== "0") tiles.push(id);
    }
  }

  return tiles.sort(compareTileNumbers);
}
