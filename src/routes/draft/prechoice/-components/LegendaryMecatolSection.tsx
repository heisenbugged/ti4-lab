import { IconPlanet } from "@tabler/icons-react";
import { ListRow, Panel, Rows, Switch } from "~/ui";
import { useDraftSetup } from "../-store";

/** Legendary Mecatol toggle for modes that don't show the full rules panel. */
export function LegendaryMecatolSection() {
  const format = useDraftSetup((state) => state.format);

  return (
    <Panel title="Map" icon={<IconPlanet />} iconTint="var(--legendary)">
      <Rows>
        <ListRow
          label="Legendary Mecatol Rex"
          hint="Use Thunder's Edge tile 112 at the center"
        >
          <Switch
            aria-label="Legendary Mecatol Rex"
            checked={format.legendaryMecatol}
            onChange={format.setLegendaryMecatol}
          />
        </ListRow>
      </Rows>
    </Panel>
  );
}
