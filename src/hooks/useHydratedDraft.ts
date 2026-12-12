import { draftStoreAtom, useDraft } from "~/draftStore";
import {
  Player,
  Draft,
  DraftSelection,
  hasPlayerId,
  DraftSettings,
  HydratedPlayer,
  DiscordPlayer,
  PlayerId,
  FactionReferenceCardPack,
  FactionId,
  HomeTile,
} from "~/types";
import {
  hydrateMap,
  hydratePresetMap,
  usesLegendaryMecatol,
  withLegendaryMecatol,
} from "~/utils/map";
import { getTileList } from "~/utils/tileList";
import { atom } from "jotai/vanilla";
import { useAtom } from "jotai";
import { draftConfig } from "~/draft";
import { factionSystems } from "~/data/systemData";
import { priorityOf } from "~/components/referenceCards";
import { useDraftUiSettings } from "~/draftUiSettings";
import {
  encodeAsyncMapString,
  encodeTtpgMapString,
} from "~/mapgen/utils/externalMapStringCodec";

// check if the player name is either empty or Player N where 'n' is a number
const isDefaultName = (name: string) => {
  return name === "" || name.startsWith("Player ");
};

type FactionPick = { playerId: PlayerId; factionId: FactionId };

function patchPlayer(
  players: HydratedPlayer[],
  playerId: PlayerId,
  patch: (player: HydratedPlayer) => Partial<HydratedPlayer>,
) {
  const idx = players.findIndex((p) => p.id === playerId);
  if (idx === -1) return;
  players[idx] = { ...players[idx], ...patch(players[idx]) };
}

function applyPriorityOrder(
  players: HydratedPlayer[],
  picks: FactionPick[],
  preserveSeatAssignment: boolean,
) {
  picks.forEach(({ playerId, factionId }) =>
    patchPlayer(players, playerId, () => ({
      priorityValueFactionId: factionId,
    })),
  );

  const sortedByPriority = [...picks].sort(
    (a, b) => priorityOf(a.factionId) - priorityOf(b.factionId),
  );

  sortedByPriority.forEach(({ playerId }, speakerOrder) =>
    patchPlayer(players, playerId, (player) =>
      // A preserved seat assignment only gets a speaker order, not a seat.
      preserveSeatAssignment && player.seatIdx !== undefined
        ? { speakerOrder }
        : { seatIdx: speakerOrder, speakerOrder },
    ),
  );
}

function applyHomeSystems(
  players: HydratedPlayer[],
  picks: FactionPick[],
  availableReferenceCardPacks?: FactionReferenceCardPack[],
) {
  picks.forEach(({ playerId, factionId }) =>
    patchPlayer(players, playerId, (player) => {
      const packIdx = player.referenceCardPackIdx;
      if (packIdx === undefined || !availableReferenceCardPacks) {
        return { homeSystemFactionId: factionId };
      }

      const startingUnitsCard = availableReferenceCardPacks[packIdx]!.find(
        (cardId) =>
          cardId !== player.priorityValueFactionId && cardId !== factionId,
      );
      return startingUnitsCard
        ? {
            homeSystemFactionId: factionId,
            startingUnitsFactionId: startingUnitsCard,
          }
        : { homeSystemFactionId: factionId };
    }),
  );
}

export function hydratePlayers(
  players: Player[],
  selections: DraftSelection[],
  draftSpeaker: boolean = false,
  discordPlayers: DiscordPlayer[] = [],
  availableReferenceCardPacks?: FactionReferenceCardPack[],
  texasDraft?: Draft["texasDraft"],
  settings?: DraftSettings,
): HydratedPlayer[] {
  // Derive preserveSeatAssignment from settings
  const preserveSeatAssignment =
    settings?.draftGameMode === "twilightsFall" &&
    settings?.nucleusStyle === true;

  const hydratedPlayers = players.map((p) => {
    const discordPlayer = discordPlayers.find((dp) => dp.playerId === p.id);

    let name = p.name;
    if (
      discordPlayer &&
      discordPlayer.type === "identified" &&
      isDefaultName(name)
    ) {
      name = discordPlayer.nickname ?? discordPlayer.username;
    }
    return {
      ...p,
      name,
      hasDiscord: discordPlayer?.type === "identified",
    } as HydratedPlayer;
  });

  if (texasDraft?.seatAssignments) {
    Object.entries(texasDraft.seatAssignments).forEach(([playerId, seatIdx]) =>
      patchPlayer(hydratedPlayers, Number(playerId), () => ({
        seatIdx,
        speakerOrder: seatIdx,
      })),
    );
  }

  return selections.reduce(
    (acc, selection) => {
      let playerIdx = -1;
      if (hasPlayerId(selection)) {
        playerIdx = acc.findIndex((p) => p.id === selection.playerId);
        if (playerIdx === -1) return acc;
      }

      if (selection.type === "BAN_FACTION") {
        acc[playerIdx] = {
          ...acc[playerIdx],
          bannedFactions: [
            ...(acc[playerIdx].bannedFactions ?? []),
            selection.factionId,
          ],
        };
      }

      if (selection.type === "SELECT_SPEAKER_ORDER") {
        acc[playerIdx] = {
          ...acc[playerIdx],
          speakerOrder: selection.speakerOrder,
        };
      }

      if (selection.type === "SELECT_SLICE") {
        acc[playerIdx] = {
          ...acc[playerIdx],
          sliceIdx: selection.sliceIdx,
        };
      }

      if (selection.type === "SELECT_FACTION") {
        acc[playerIdx] = {
          ...acc[playerIdx],
          faction: selection.factionId,
        };
      }

      if (selection.type === "SELECT_MINOR_FACTION") {
        acc[playerIdx] = {
          ...acc[playerIdx],
          minorFaction: selection.minorFactionId,
        };
      }

      if (selection.type === "SELECT_REFERENCE_CARD_PACK") {
        acc[playerIdx] = {
          ...acc[playerIdx],
          referenceCardPackIdx: selection.packIdx,
        };
      }

      if (selection.type === "COMMIT_PRIORITY_VALUES") {
        applyPriorityOrder(
          acc,
          selection.selections.map(({ playerId, priorityValueFactionId }) => ({
            playerId,
            factionId: priorityValueFactionId,
          })),
          preserveSeatAssignment,
        );
      }

      if (selection.type === "COMMIT_SIMULTANEOUS") {
        const picks = selection.selections.map(({ playerId, value }) => ({
          playerId,
          factionId: value as FactionId,
        }));

        if (selection.phase === "priorityValue") {
          applyPriorityOrder(acc, picks, preserveSeatAssignment);
        }

        if (selection.phase === "homeSystem") {
          applyHomeSystems(acc, picks, availableReferenceCardPacks);
        }

        if (selection.phase === "texasFaction") {
          picks.forEach(({ playerId, factionId }) =>
            patchPlayer(acc, playerId, () => ({ faction: factionId })),
          );
        }
      }

      if (selection.type === "COMMIT_HOME_SYSTEMS") {
        applyHomeSystems(
          acc,
          selection.selections.map(({ playerId, homeSystemFactionId }) => ({
            playerId,
            factionId: homeSystemFactionId,
          })),
          availableReferenceCardPacks,
        );
      }

      if (selection.type === "SELECT_SEAT") {
        const updated = {
          ...acc[playerIdx],
          seatIdx: selection.seatIdx,
        };
        if (!draftSpeaker) {
          updated.speakerOrder = selection.seatIdx;
        }

        acc[playerIdx] = updated;
      }

      if (selection.type === "SELECT_PLAYER_COLOR") {
        acc[playerIdx] = {
          ...acc[playerIdx],
          factionColor: selection.color,
        };
      }

      return acc;
    },
    [...hydratedPlayers],
  );
}

export const computePlayerSelections = (hydratedPlayers: HydratedPlayer[]) =>
  hydratedPlayers.map((p) => ({
    playerId: p.id,
    sliceIdx: p.sliceIdx,
    seatIdx: p.seatIdx,
    minorFaction: p.minorFaction,
  }));

export const hydratedPlayersAtom = atom((get) => {
  const draft = get(draftStoreAtom).draft;
  return hydratePlayers(
    draft.players,
    draft.selections,
    draft.settings.draftSpeaker,
    draft.integrations.discord?.players,
    draft.availableReferenceCardPacks,
    draft.texasDraft,
    draft.settings,
  );
});

export const hydratedMapAtom = atom((get) => {
  const store = get(draftStoreAtom);
  const hydratedPlayers = get(hydratedPlayersAtom);
  const selections = computePlayerSelections(hydratedPlayers);

  const { settings } = store.draft;

  const map =
    settings.draftGameMode === "presetMap"
      ? hydratePresetMap(store.draft.presetMap, selections)
      : hydrateMap(
          draftConfig[settings.type],
          store.draft.presetMap,
          store.draft.slices,
          selections,
        );

  return usesLegendaryMecatol(settings) ? withLegendaryMecatol(map) : map;
});

const homeSystemIdResolverAtom = atom((get) => {
  const hydratedPlayers = get(hydratedPlayersAtom);
  return (tile: HomeTile) => {
    const player = hydratedPlayers.find((p) => p.id === tile.playerId);
    const faction = player?.homeSystemFactionId ?? player?.faction;
    return faction ? factionSystems[faction]?.id : "0";
  };
});

export const hydratedMapStringsAtom = atom((get) => {
  const hydratedMap = get(hydratedMapAtom);
  const options = { homeSystemId: get(homeSystemIdResolverAtom) } as const;

  return {
    ttpg: encodeTtpgMapString(hydratedMap, options),
    async: encodeAsyncMapString(hydratedMap, options),
  };
});

/** Muaat supernova; any player can place it via a paradigm in Twilight's Fall. */
const MUAAT_SUPERNOVA_ID = "81";

export const hydratedTileListAtom = atom((get) => {
  const map = get(hydratedMapAtom);
  const homeSystemId = get(homeSystemIdResolverAtom);
  const { settings } = get(draftStoreAtom).draft;
  const extraTiles =
    settings.draftGameMode === "twilightsFall" ? [MUAAT_SUPERNOVA_ID] : [];
  const options = { homeSystemId, extraTiles };
  return {
    all: getTileList(map, options),
    withoutHyperlanes: getTileList(map, { ...options, hideHyperlanes: true }),
  };
});

export function useHydratedDraft() {
  const { pickForAnyone } = useDraftUiSettings();
  const selectedPlayer = useDraft((state) => state.selectedPlayer);
  const pickOrder = useDraft((state) => state.draft.pickOrder);
  const selections = useDraft((state) => state.draft.selections);
  const hydrated = useDraft((state) => state.hydrated);

  const [hydratedPlayers] = useAtom(hydratedPlayersAtom);
  const [hydratedMap] = useAtom(hydratedMapAtom);

  const currentPick = selections.length;
  const currentPickEntry = pickOrder[currentPick];
  const activePlayerId =
    typeof currentPickEntry === "number" ? currentPickEntry : undefined;
  const activePlayer =
    activePlayerId !== undefined
      ? hydratedPlayers.find((p) => p.id === activePlayerId)
      : undefined;
  const draftFinished = hydrated && currentPick >= pickOrder.length;

  return {
    hydratedMap,
    hydratedPlayers,
    activePlayer,
    currentPick,
    lastEvent: "",
    currentlyPicking:
      activePlayerId !== undefined &&
      (activePlayerId === selectedPlayer || pickForAnyone),
    draftFinished,
  };
}
