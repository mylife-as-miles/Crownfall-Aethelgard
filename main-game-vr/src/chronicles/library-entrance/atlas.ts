// Where each piece of lettering sits in the library's one canvas of words (the title over the doors, the six
// section plaques and the desk's three labelled controls), as pixel rectangles and UVs. Pure, so the geometry
// that shows a piece and the canvas that draws it agree.
export const TEXT_ATLAS_SIZE = 1024;
export interface AtlasRect { x: number; y: number; w: number; h: number }

export const TITLE_RECT: AtlasRect = { x: 0, y: 0, w: 1024, h: 160 };
/** A section plaque: two columns of three. */
export const plaqueRect = (index: number): AtlasRect => ({ x: (index % 2) * 512, y: 160 + Math.floor(index / 2) * 160, w: 512, h: 160 });
/**
 * The lettering of the desk's labelled plates (List, Bring this shelf to the desk, Return to the Atlas, Exit VR, then
 * the tray plate's other wording, Put the books back), in 512 x 128 cells; the drawn part is the plate's own shape
 * (`aspect`, width over height) centred in its cell, so the lettering is never stretched.
 */
export const controlRect = (index: number, aspect = 4): AtlasRect => {
  const w = Math.min(512, Math.round(128 * aspect));
  return { x: (index % 2) * 512 + Math.round((512 - w) / 2), y: 640 + Math.floor(index / 2) * 128, w, h: 128 };
};

/** UVs of a rectangle's corners (bottom-left, bottom-right, top-right, top-left), for a canvas uploaded with flipY. */
export function rectUv(rect: AtlasRect): [number, number][] {
  const s = TEXT_ATLAS_SIZE, u0 = rect.x / s, u1 = (rect.x + rect.w) / s, v0 = 1 - (rect.y + rect.h) / s, v1 = 1 - rect.y / s;
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
}
