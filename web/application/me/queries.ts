import type { Me } from "@/domain/me";
import type { MeReader } from "./ports";

/** The caller, their organisation and their role, for the account page. */
export async function me(reader: MeReader): Promise<Me> {
  return reader.read();
}
