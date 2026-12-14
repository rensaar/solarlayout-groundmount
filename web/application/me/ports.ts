import type { Me } from "@/domain/me";

/** Reads the signed-in caller from the backend, as their session token names them. */
export interface MeReader {
  read(): Promise<Me>;
}
