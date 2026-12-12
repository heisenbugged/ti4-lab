import { useContext } from "react";
import { Hex } from "../Hex";
import { SystemTile } from "~/types";
import { MecatolPlanet } from "../features/MecatolPlanet";
import { calcScale } from "./calcScale";
import { MapContext } from "~/contexts/MapContext";
import { PlanetName, PlanetStats } from "../Planet";
import { LegendaryPopover } from "../Planet/LegendaryPopover";
import { LegendaryIcon } from "../icons/LegendaryIcon";
import { systemData } from "~/data/systemData";

import classes from "./Tiles.module.css";

type Props = { mapId: string; tile: SystemTile; hideValues?: boolean; disablePopover?: boolean };

/** Center tile: Mecatol Rex (18) or Thunder's Edge legendary Mecatol Rex (112). */
export function MecatolTile({ mapId, tile, hideValues = false, disablePopover = false }: Props) {
  const { radius } = useContext(MapContext);
  const scale = calcScale(radius);
  const planet = systemData[tile.systemId]?.planets[0];
  const legendary = !!planet?.legendary;

  return (
    <Hex
      id={`${mapId}-${tile.systemId}`}
      radius={radius}
      colorClass={classes.system}
      image={<MecatolPlanet radius={radius} />}
    >
      {!hideValues && (
        <div style={{ width: 75, position: "relative", scale: scale.toString(), zIndex: 1 }}>
          <LegendaryPopover
            title={planet?.legendaryTitle}
            description={planet?.legendaryDescription}
            disabled={disablePopover}
          >
            <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <PlanetStats resources={1} influence={6} legendary />
              {legendary && (
                <div style={{ position: "absolute", bottom: -4, left: -14 }}>
                  <LegendaryIcon />
                </div>
              )}
            </div>
          </LegendaryPopover>
          <PlanetName size={68}>Mecatol Rex</PlanetName>
        </div>
      )}
    </Hex>
  );
}
