import { Satellite, Square } from "lucide-react";
import { Icon, MenuLabel, MenuRadioGroup, MenuRadioItem } from "@rensaar/ui";
import type { MapGround } from "./types";
import type { MapGroundWords } from "./words";

/** Imagery on or off, as a part of a map's own menu. */
export function MapGroundChoice({
  ground,
  onChange,
  available,
  words,
}: {
  ground: MapGround;
  onChange: (ground: MapGround) => void;
  /** The workspace has imagery. */
  available: boolean;
  words: MapGroundWords;
}) {
  return (
    <>
      <MenuLabel>{words.ground}</MenuLabel>
      <MenuRadioGroup
        value={available ? ground : "plain"}
        onValueChange={(next) => {
          onChange(next as MapGround);
        }}
      >
        <MenuRadioItem value="imagery" checkAt="end" disabled={!available}>
          <Icon icon={Satellite} />
          {available ? (
            words.imagery
          ) : (
            <span className="grid">
              {words.imagery}
              <span className="text-xs">{words.noImagery}</span>
            </span>
          )}
        </MenuRadioItem>
        <MenuRadioItem value="plain" checkAt="end">
          <Icon icon={Square} />
          {words.plain}
        </MenuRadioItem>
      </MenuRadioGroup>
    </>
  );
}
