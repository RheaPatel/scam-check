import type { Image } from "../types.js";

export interface JsonRequest {
  /** "read" pulls facts from text, "see" reads screenshots, "judge" writes the verdict. */
  role: "read" | "see" | "judge";
  system: string;
  user: string;
  image?: Image;
  schemaName: string;
  schema: Record<string, unknown>;
}

/** The only thing the checker needs from an AI service. Add a provider by implementing this. */
export interface AiProvider {
  json(request: JsonRequest): Promise<unknown>;
}
