// The Chronicles Library hall's own surfaces and art, beside the archive's generated material family
// (materials.ts). Imported by scripts/chronicles/textures/import-library-art.py from the creator's "Astra - The
// Great Library" (github.com/swarogan/astra-library-3d), used with the creator's permission (21 November 2026):
// three CC0 Poly Haven surfaces it ships, and the creator's runner, rug and stained-glass art. Their sources are
// listed in main game/public/assets/chronicles/library/sources.json and provenance.json. Only the desktop hall
// draws them (main game/src/chronicles/library/hall); the Quest keeps its flat library.

export const LIBRARY_TEXTURE_DIRECTORY = "/assets/chronicles/library";

export type LibrarySurfaceId = "wood" | "sandstone" | "flagstone";
export type LibrarySurfaceKind = "albedo" | "normal" | "orm";

export interface LibrarySurface {
  readonly id: LibrarySurfaceId;
  /** What it is (never on screen). */
  readonly description: string;
  /** Metres one texture tile covers; UVs are in metres. */
  readonly tile: number;
  readonly normalScale: number;
  readonly sizes: readonly number[];
}

export const LIBRARY_SURFACES: readonly LibrarySurface[] = [
  { id: "wood", description: "Wood Table 001 (Poly Haven): dark oiled hardwood, for the doors, the bookcases and the furniture.", tile: 1.1, normalScale: 1, sizes: [1024, 512] },
  { id: "sandstone", description: "White Sandstone Bricks (Poly Haven), for the hall's walls.", tile: 2.2, normalScale: 1, sizes: [1024, 512] },
  { id: "flagstone", description: "Monastery Stone Floor (Poly Haven), for the hall's floor.", tile: 2.6, normalScale: 0.9, sizes: [1024, 512] },
];

/** The creator's art: the runner down the hall, the rug in the reading bay, the glass of the rose window. */
export const LIBRARY_ART = {
  runner: `${LIBRARY_TEXTURE_DIRECTORY}/runner-256x1024.webp`,
  rug: `${LIBRARY_TEXTURE_DIRECTORY}/rug-512x1024.webp`,
  roseGlass: `${LIBRARY_TEXTURE_DIRECTORY}/rose-glass-1024.webp`,
} as const;

/** The file name of a surface map at a size: `<id>-<kind>-<size>.webp`, as the archive names its own. */
export const librarySurfaceFile = (id: LibrarySurfaceId, kind: LibrarySurfaceKind, size: number): string => `${id}-${kind}-${size}.webp`;

/** The public URL path of a surface map. */
export const librarySurfacePath = (id: LibrarySurfaceId, kind: LibrarySurfaceKind, size: number): string =>
  `${LIBRARY_TEXTURE_DIRECTORY}/${librarySurfaceFile(id, kind, size)}`;

export const getLibrarySurface = (id: LibrarySurfaceId): LibrarySurface => LIBRARY_SURFACES.find((surface) => surface.id === id)!;
