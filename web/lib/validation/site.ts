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
