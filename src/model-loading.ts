// How far the translation models have loaded: the bytes read of all the files being loaded, and
// whether they come over the network, which only happens the first time on the phone.
export type Loading = { loaded: number; total: number; downloading: boolean };

// Keeps count for the worker and posts the news, `null` once nothing is loading. A file reports
// many times a second; the page is told at most every `every` ms, so it is not kept busy redrawing.
export function loadingReport(post: (loading: Loading | null) => void, { every = 250, now = () => performance.now() } = {}) {
  let running = 0;
  let downloading = false;
  const files = new Map<string, { loaded: number; total: number }>();
  let last = -Infinity;

  const state = (): Loading => {
    let loaded = 0;
    let total = 0;
    for (const file of files.values()) {
      loaded += file.loaded;
      total += file.total;
    }
    return { loaded, total, downloading };
  };

  const report = {
    start(download: boolean) {
      running++;
      downloading ||= download;
      post(state());
    },
    file(name: string, loaded: number, total: number) {
      files.set(name, { loaded, total });
      if (loaded < total && now() - last < every) return;
      last = now();
      post(state());
    },
    end() {
      if (--running > 0) return;
      files.clear();
      downloading = false;
      last = -Infinity;
      post(null);
    },
    async during<T>(download: boolean, load: () => Promise<T>): Promise<T> {
      report.start(download);
      try {
        return await load();
      } finally {
        report.end();
      }
    },
  };
  return report;
}
