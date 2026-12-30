import { Trash2 } from "lucide-react";
import { Button, Icon } from "@rensaar/ui";
import { StepPanel } from "@solarlayout/ui/site/import-wizard";
import {
  NameField,
  ObstacleFacts,
  type ShapeFacts,
} from "@solarlayout/ui/site/shape-details";
import type { SiteShape } from "@solarlayout/ui/site/site-map";
import { fill } from "@/application/projects/view";
import {
  descriptionOf,
  formatArea,
  formatLength,
} from "@/application/site/view";
import { describeShape } from "@/components/site/actions";
import { messages } from "@/lib/messages";
import type { ObstaclesStep } from "./obstacle-parts";
import { nameOf, type Stage, type Wizard } from "./stage";

const words = messages.site;
const { editor } = words.wizard.obstacles;

const sizeIn = ({ length, area }: SiteShape) => {
  if (length !== undefined)
    return fill(editor.length, {
      size: formatLength({ value: length, unit: "m" }),
    });
  if (area !== undefined)
    return fill(editor.area, { size: formatArea({ value: area, unit: "m2" }) });
  return editor.saved;
};

/** The facts of 1 obstacle, each saved as the user changes it. */
export function obstacleDetails(
  w: Wizard,
  { remove }: Pick<ObstaclesStep, "remove">,
  shape: SiteShape,
  /** Goes back to where the details were opened. */
  close: () => void,
): Stage {
  const isByHand = w.facts[shape.id]?.removable === true;
  const describe = (changed: ShapeFacts) =>
    w.change((version) =>
      describeShape({
        ...w.ref,
        version,
        place: Number(shape.id),
        ...descriptionOf(w.shapeNow(shape), changed),
      }),
    );
  return {
    screen: `obstacle-${shape.id}`,
    focus: [shape.id],
    panel: (
      <StepPanel
        title={nameOf(shape, shape.id)}
        body={sizeIn(shape)}
        primary={{ label: editor.done, onClick: close }}
      >
        {isByHand ? (
          <NameField
            key={`name-${shape.id}`}
            shape={shape}
            onChange={describe}
            words={words}
          />
        ) : null}
        <ObstacleFacts
          limits={w.limits}
          key={`facts-${shape.id}`}
          words={words}
          shapes={[shape]}
          onChange={describe}
        />
        {isByHand ? (
          <div>
            <Button
              variant="danger-secondary"
              onClick={() => {
                close();
                remove(shape);
              }}
            >
              <Icon icon={Trash2} />
              {words.edit.remove}
            </Button>
          </div>
        ) : null}
      </StepPanel>
    ),
    map: { selectedIds: [shape.id] },
  };
}
