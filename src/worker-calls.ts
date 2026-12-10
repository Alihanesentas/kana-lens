// Work done in a worker, so that typing, the cards and the buttons never freeze while it runs.
export type WorkerLike = {
  postMessage: (message: object) => void;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
};

// Sends each question with an id and hands back the answer that comes with it. A worker that
// crashes fails what was waiting for it, and the next question starts a new one.
export function workerCalls<Question extends object, Answer>(create: () => WorkerLike) {
  let worker: WorkerLike | undefined;
  let nextId = 0;
  const waiting = new Map<number, { resolve: (answer: Answer) => void; reject: (error: Error) => void }>();

  function start(): WorkerLike {
    const created = create();
    created.onmessage = ({ data }) => {
      const request = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.error) request?.reject(new Error(data.error));
      else request?.resolve(data.result);
    };
    created.onerror = (event) => {
      for (const request of waiting.values()) request.reject(new Error(event.message));
      waiting.clear();
      worker = undefined;
    };
    return created;
  }

  return (question: Question): Promise<Answer> =>
    new Promise((resolve, reject) => {
      worker ??= start();
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ id, ...question });
    });
}
