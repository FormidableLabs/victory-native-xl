import manifest from "../../../../example/gallery.manifest.json";

export type GalleryEntry = {
  id: string;
  title: string;
  summary: string;
  file: string;
};

const entries = new Map<string, GalleryEntry>(
  manifest.sections.flatMap((section) =>
    section.examples.map((entry) => [entry.id, entry] as const),
  ),
);

/** A Gallery example by id; a wrong id fails the docs build. */
export function galleryExample(id: string): GalleryEntry {
  const entry = entries.get(id);
  if (!entry) {
    throw new Error(`Unknown Gallery example "${id}".`);
  }
  return entry;
}
