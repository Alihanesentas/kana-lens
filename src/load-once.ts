// Loads a model or reader the first time it is needed and shares it after that.
// A failed load is not kept, so the next call tries again.
export function loadOnce<T>(load: () => Promise<T>): () => Promise<T> {
  let loaded: Promise<T> | undefined;
  return () =>
    (loaded ??= load().catch((error) => {
      loaded = undefined;
      throw error;
    }));
}
