import { useCallback, useEffect, useRef, useState } from "react";
import type { ProctoringState } from "../types/exam";
import {
  applyProctoringViolation,
  createInitialProctoringState,
} from "../utils/examLogic";

interface UseStrictProctoringOptions {
  isArmed: boolean;
  onAutoLockSubmit: (reason: string) => void;
  /** Ignore focus loss during the first moments (camera/mic permission prompt). */
  armingDelayMs?: number;
}

export function useStrictProctoring({
  isArmed,
  onAutoLockSubmit,
  armingDelayMs = 1800,
}: UseStrictProctoringOptions) {
  const [proctoring, setProctoring] = useState<ProctoringState>(
    createInitialProctoringState
  );
  const stateRef = useRef(proctoring);
  stateRef.current = proctoring;

  const callbackRef = useRef(onAutoLockSubmit);
  callbackRef.current = onAutoLockSubmit;

  const armedAtRef = useRef(0);

  const triggerViolation = useCallback((reason: string) => {
    if (Date.now() - armedAtRef.current < armingDelayMs) return;

    const { nextState, outcome } = applyProctoringViolation(
      stateRef.current,
      Date.now(),
      reason
    );
    if (outcome === "ignored_debounce") return;
    stateRef.current = nextState;
    setProctoring(nextState);
    if (outcome === "locked" && nextState.lockedReason) {
      callbackRef.current(nextState.lockedReason);
    }
  }, [armingDelayMs]);

  const dismissWarning = useCallback(() => {
    setProctoring((prev) => {
      const next = { ...prev, warningOpen: false };
      stateRef.current = next;
      return next;
    });
  }, []);

  const resetProctoring = useCallback(() => {
    const fresh = createInitialProctoringState();
    stateRef.current = fresh;
    setProctoring(fresh);
    armedAtRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (!isArmed) return;
    armedAtRef.current = Date.now();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        triggerViolation("Browser tab switched or minimized");
      }
    };

    const handleWindowBlur = () => {
      triggerViolation("Exam window lost focus");
    };

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isArmed, triggerViolation]);

  return {
    proctoring,
    dismissWarning,
    resetProctoring,
  };
}
