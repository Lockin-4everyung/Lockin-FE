import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { requestErrorMessage } from '@/shared/domain/errors';

export const SlowWarmupContext = createContext(false);

export function useSlowRequest(pending: boolean, delayMs = 5_000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!pending) return;
    // A sleeping Render instance takes 30–60 s to answer, say so after a few seconds.
    const timer = setTimeout(() => setSlow(true), delayMs);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [pending, delayMs]);
  return pending && slow;
}

export function useRequest() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  const slow = useSlowRequest(pending);
  const clearError = useCallback(() => setError(null), []);

  async function run(work: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setError(null);
    setPending(true);
    try {
      await work();
    } catch (cause) {
      setError(requestErrorMessage(cause));
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  return { pending, slow, error, clearError, run };
}
