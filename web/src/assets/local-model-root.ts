/** Local army GLBs must resolve beside the app when desktop Play is hosted under Quest's /original-play/. */
export function localModelRoot(baseUrl: string, documentUrl: string): string {
  return new URL('models', new URL(baseUrl, documentUrl)).pathname;
}

export const LOCAL_MODEL_ROOT = typeof document === 'undefined'
  ? '/models'
  : localModelRoot(import.meta.env.BASE_URL, document.baseURI);
