export function startCrmRead(
  read: (signal: AbortSignal) => Promise<void>,
  onError: (error: unknown) => void,
) {
  const controller = new AbortController();
  let cancelled = false;
  let pending = false;
  queueMicrotask(async () => {
    if (cancelled) return;
    pending = true;
    try { await read(controller.signal); }
    catch (error) {
      if (!cancelled) onError(error);
    } finally { pending = false; }
  });
  return () => {
    cancelled = true;
    if (pending) controller.abort(new DOMException("CRM read cancelled.", "AbortError"));
  };
}
