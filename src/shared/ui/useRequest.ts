import { useCallback, useEffect, useRef, useState } from 'react';
import { requestErrorMessage } from '@/shared/domain/errors';

export function useSlowRequest(pending: boolean) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!pending) return;
    // A sleeping Render instance takes 30–60 s to answer, say so after a few seconds.
    const timer = setTimeout(() => setSlow(true), 5_000);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [pending]);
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
