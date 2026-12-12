import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A deadline-based countdown timer. Unlike an interval that subtracts one
 * second per tick, this stays accurate when the tab is throttled and never
 * resets when answer state changes.
 */
export function useExamTimer(onExpire: () => void) {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const deadlineRef = useRef<number | null>(null);
  const expiredRef = useRef(false);
  const expireCallback = useRef(onExpire);
  expireCallback.current = onExpire;

  const start = useCallback((seconds: number) => {
    const safeSeconds = Math.max(0, Math.ceil(seconds));
    deadlineRef.current = Date.now() + safeSeconds * 1000;
    expiredRef.current = false;
    setSecondsLeft(safeSeconds);
    setIsRunning(true);
  }, []);

  const stop = useCallback(() => {
    setIsRunning(false);
    deadlineRef.current = null;
  }, []);

  const reset = useCallback((seconds = 0) => {
    setIsRunning(false);
    deadlineRef.current = null;
    expiredRef.current = false;
    setSecondsLeft(seconds);
  }, []);

  useEffect(() => {
    if (!isRunning || deadlineRef.current === null) return;

    const tick = () => {
      if (deadlineRef.current === null) return;
      const remaining = Math.max(
        0,
        Math.ceil((deadlineRef.current - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        setIsRunning(false);
        expireCallback.current();
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [isRunning]);

  return { secondsLeft, isRunning, start, stop, reset };
}
