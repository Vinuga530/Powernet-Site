import type { ImageMetadata } from "astro";

export interface EventRecord {
  id: string;
  title: string;
  image: ImageMetadata;
  category?: string;
  date?: string;
  description?: string;
}

export const events: EventRecord[] = [];
