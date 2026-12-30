import { z } from "zod";
import { idempotencyKeySchema, projectIdSchema } from "./project";

// The shapes the site's Server Actions take from the browser, checked
// because input from a browser is untrusted. Whether a land file is
// accepted, its size included, is the backend's to say.

export const landUploadSchema = z.object({
  fileName: z.string().min(1).max(255),
  sizeBytes: z.number().int().positive(),
});

/** An import: the project, the uploaded file, and the key a retry reuses. */
export const landImportSchema = z.object({
  projectId: projectIdSchema,
  key: z.string().min(1).max(400),
  fileName: z.string().min(1).max(255),
  idempotencyKey: idempotencyKeySchema,
});

/** A draft, at the version the page read, and its project, for where to go when it closes. */
const importIdSchema = z.string().regex(/^simp_[0-9a-z]{26}$/);

export const draftSchema = z.object({
  projectId: projectIdSchema,
  importId: importIdSchema,
  version: z.number().int().min(0),
});

const placeSchema = z.number().int().min(0);
const placesSchema = z.array(placeSchema).min(1).max(100_000);

const mapAreaSchema = z.object({
  west: z.number(),
  south: z.number(),
  east: z.number(),
  north: z.number(),
  leftOut: z.boolean(),
});

const selectionSchema = z.union([
  z.object({ places: placesSchema }),
  z.object({ folder: z.array(z.string()).min(1) }),
  z.object({ mapArea: mapAreaSchema }),
]);

const obstacleTypeSchema = z.enum([
  "tree",
  "building",
  "water-body",
  "stream",
  "canal",
  "road",
  "transmission-line",
  "other",
]);

export const markSchema = draftSchema.extend({
  selection: selectionSchema,
  mark: z.enum(["plot", "obstacle", "left-out"]),
  /** With obstacle only: the type they all get. */
  type: obstacleTypeSchema.optional(),
});

/** What to read of a draft again, beside its facts. */
export const rereadSchema = z.object({
  importId: draftSchema.shape.importId,
  also: z.object({
    import: z.boolean(),
    outlines: z.boolean(),
    steps: z.boolean(),
  }),
});

export const inMapAreaSchema = z.object({
  importId: draftSchema.shape.importId,
  area: mapAreaSchema,
});

const numbersSchema = z.array(z.number().int().positive());

/** The plots that are ticked and not chosen yet: suggested outlines, or shapes. */
export const checkLandSchema = z.object({
  importId: draftSchema.shape.importId,
  ticked: z.union([
    z.strictObject({ numbers: numbersSchema }),
    z.strictObject({ places: numbersSchema }),
  ]),
});

/** The numbers of the suggested outlines to mark as plots. */
export const acceptSchema = draftSchema.extend({
  numbers: z.array(z.number().int().positive()).min(1),
});

/** The places of the suggested obstacles to mark. None means that none is an obstacle. */
export const acceptObstaclesSchema = draftSchema.extend({
  places: z.array(placeSchema),
});

export const joinSchema = draftSchema.extend({ places: placesSchema });

export const resolveSchema = draftSchema.extend({
  place: placeSchema,
  how: z.union([
    z.object({ closeWithStraightLine: z.literal(true) }),
    z.object({ keepPart: z.number().int().min(0) }),
  ]),
});

const plotPairSchema = z.tuple([placeSchema, placeSchema]);

export const joinPlotsSchema = draftSchema.extend({ places: plotPairSchema });

export const keepSharedLandSchema = joinPlotsSchema.extend({
  keptBy: placeSchema,
});

/** As the address of the request has them. */
export const overlapAnswersSchema = z.object({
  importId: draftSchema.shape.importId,
  place: z.coerce.number().pipe(placeSchema),
  otherPlace: z.coerce.number().pipe(placeSchema),
});

export const undoSchema = draftSchema.extend({
  place: placeSchema,
  defect: z.enum(["gap", "self-crossing", "crossing-hole"]),
});

export const matchSchema = draftSchema.extend({
  place: placeSchema,
  id: z.string().regex(/^(plot|obs)_[0-9a-z]{26}$/),
});

export const shapeSchema = draftSchema.extend({ place: placeSchema });

const positionSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

const cornersSchema = z.array(positionSchema).min(1).max(100_000);

const drawnSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("Point"), coordinates: positionSchema }),
  z.object({ type: z.literal("LineString"), coordinates: cornersSchema }),
  z.object({
    type: z.literal("Polygon"),
    coordinates: z.array(cornersSchema).length(1),
  }),
]);

/** An obstacle drawn on the map. Whether its type can have this form is the backend's to say. */
export const addSchema = draftSchema.extend({
  type: obstacleTypeSchema,
  geometry: drawnSchema,
});

/** A new shape for an obstacle that was added by hand. */
export const redrawSchema = shapeSchema.extend({ geometry: drawnSchema });

/** A shape as drawn so far. */
export const checkShapeSchema = addSchema.pick({ type: true, geometry: true });

/** A plot or obstacle of the draft's starting revision, for the shapes that may be it. */
export const candidatesSchema = z.object({
  importId: draftSchema.shape.importId,
  landId: matchSchema.shape.id,
});

const length = z.object({ value: z.number().min(0), unit: z.literal("m") });

const givenSetback = z.object({ distance: length.optional() });

export const plotSetbackSchema = draftSchema.extend({ setback: givenSetback });

export const describeSchema = draftSchema.extend({
  place: placeSchema,
  name: z.string().max(255),
  obstacle: z
    .object({
      type: obstacleTypeSchema.optional(),
      height: length.optional(),
      canopyWidth: length.optional(),
      width: length.optional(),
      lineVoltage: z
        .object({ value: z.number().positive(), unit: z.literal("V") })
        .optional(),
      lineCurrent: z.enum(["ac", "dc"]).optional(),
    })
    .optional(),
  setback: givenSetback.optional(),
});

/** A draft of the current revision, and the plot or obstacle to open in it or to remove. */
export const editSchema = z.object({
  projectId: projectIdSchema,
  idempotencyKey: idempotencyKeySchema,
  target: z
    .object({ land: matchSchema.shape.id, remove: z.boolean() })
    .optional(),
});

const siteIdSchema = z.string().regex(/^site_[0-9a-z]{26}$/);

/** A site to remove, and the draft that the person was told ends with it. */
export const removeSiteSchema = z.object({
  projectId: projectIdSchema,
  siteId: siteIdSchema,
  version: z.number().int().nonnegative(),
  discards: importIdSchema.optional(),
});

/** The file a revision came from. */
export const originalFileSchema = z.object({
  siteId: siteIdSchema,
  number: z.number().int().positive(),
});
