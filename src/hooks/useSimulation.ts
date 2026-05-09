import { useState, useCallback, useRef, useEffect } from 'react';
import {
  type SystemState,
  type CachePolicy,
  type Operation,
  type SimEvent,
  type SimStats,
  type AnimStep,
  createInitialState,
} from '@/lib/mesi-types';
import { executeOperation, resetEventCounter } from '@/lib/mesi-engine';

export interface HighlightState {
  coreId?: number;
  level?: string;
  address?: string;
  effect?: 'check' | 'hit' | 'miss' | 'load' | 'invalidate' | null;
  busActive?: boolean;
  memoryHighlight?: string | null;
}

export function useSimulation() {
  const [policy, setPolicy] = useState<CachePolicy>('inclusive');
  const [systemState, setSystemState] = useState<SystemState>(() => createInitialState('inclusive'));
  const [selectedCore, setSelectedCore] = useState(0);
  const [selectedOp, setSelectedOp] = useState<Operation>('read');
  const [selectedAddress, setSelectedAddress] = useState('A');
  const [writeValue, setWriteValue] = useState(99);

  const [currentEvent, setCurrentEvent] = useState<SimEvent | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(-1);
  const [pastEvents, setPastEvents] = useState<SimEvent[]>([]);
  const [pendingState, setPendingState] = useState<SystemState | null>(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [highlight, setHighlight] = useState<HighlightState>({});
  const autoPlayRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [stats, setStats] = useState<SimStats>({
    totalOps: 0, l1Hits: 0, l1Misses: 0, l2Hits: 0, l2Misses: 0,
    llcHits: 0, llcMisses: 0, busTransactions: 0,
  });

  const isPlaying = currentEvent !== null && currentStepIndex < (currentEvent?.steps.length ?? 0);

  const applyStepHighlight = useCallback((s: AnimStep) => {
    const h: HighlightState = {};
    h.coreId = s.coreId;
    h.level = s.level;
    h.address = s.address;

    if (s.effect === 'check') h.effect = 'check';
    else if (s.effect === 'hit' || s.effect === 'snoop-hit' || s.effect === 'data-load' || s.effect === 'promote') h.effect = 'load';
    else if (s.effect === 'miss' || s.effect === 'snoop-miss') h.effect = 'miss';
    else if (s.effect === 'invalidate' || s.effect === 'back-invalidate') h.effect = 'invalidate';
    else h.effect = null;

    if (['bus-read', 'bus-readx', 'bus-upgrade', 'snoop', 'snoop-hit', 'snoop-miss'].includes(s.effect)) {
      h.busActive = true;
    }
    if (s.effect === 'memory-fetch') {
      h.memoryHighlight = s.address;
    }

    setHighlight(h);
  }, []);

  const advanceStep = useCallback(() => {
    if (!currentEvent) return;
    const nextIdx = currentStepIndex + 1;
    if (nextIdx >= currentEvent.steps.length) {
      // Finished all steps - apply final state
      if (pendingState) {
        setSystemState(pendingState);
        setPendingState(null);
      }
      setPastEvents((prev) => [...prev, currentEvent]);
      setCurrentEvent(null);
      setCurrentStepIndex(-1);
      setHighlight({});
      setIsAutoPlaying(false);
      if (autoPlayRef.current) {
        clearInterval(autoPlayRef.current);
        autoPlayRef.current = null;
      }
      return;
    }
    setCurrentStepIndex(nextIdx);
    applyStepHighlight(currentEvent.steps[nextIdx]);
  }, [currentEvent, currentStepIndex, pendingState, applyStepHighlight]);

  const execute = useCallback(() => {
    if (isPlaying) return;
    const { newState, event } = executeOperation(
      systemState, selectedCore, selectedOp, selectedAddress,
      selectedOp === 'write' ? writeValue : undefined,
    );

    // Update stats
    setStats((prev) => {
      const next = { ...prev, totalOps: prev.totalOps + 1 };
      const steps = event.steps;
      for (const s of steps) {
        if (s.effect === 'hit' && s.coreId === selectedCore && s.level === 'L1') next.l1Hits++;
        if (s.effect === 'miss' && s.coreId === selectedCore && s.level === 'L1') next.l1Misses++;
        if (s.effect === 'hit' && s.coreId === selectedCore && s.level === 'L2') next.l2Hits++;
        if (s.effect === 'miss' && s.coreId === selectedCore && s.level === 'L2') next.l2Misses++;
        if (s.effect === 'hit' && s.level === 'LLC') next.llcHits++;
        if (s.effect === 'miss' && s.level === 'LLC') next.llcMisses++;
        if (['bus-read', 'bus-readx', 'bus-upgrade'].includes(s.effect)) next.busTransactions++;
      }
      return next;
    });

    setPendingState(newState);
    setCurrentEvent(event);
    setCurrentStepIndex(0);
    if (event.steps.length > 0) {
      applyStepHighlight(event.steps[0]);
    }
  }, [isPlaying, systemState, selectedCore, selectedOp, selectedAddress, writeValue, applyStepHighlight]);

  const toggleAutoPlay = useCallback(() => {
    if (isAutoPlaying) {
      setIsAutoPlaying(false);
      if (autoPlayRef.current) {
        clearInterval(autoPlayRef.current);
        autoPlayRef.current = null;
      }
    } else {
      setIsAutoPlaying(true);
    }
  }, [isAutoPlaying]);

  useEffect(() => {
    if (isAutoPlaying && currentEvent) {
      autoPlayRef.current = setInterval(() => {
        advanceStep();
      }, 800);
      return () => {
        if (autoPlayRef.current) clearInterval(autoPlayRef.current);
      };
    }
  }, [isAutoPlaying, currentEvent, advanceStep]);

  const reset = useCallback(() => {
    setIsAutoPlaying(false);
    if (autoPlayRef.current) {
      clearInterval(autoPlayRef.current);
      autoPlayRef.current = null;
    }
    setSystemState(createInitialState(policy));
    setCurrentEvent(null);
    setCurrentStepIndex(-1);
    setPastEvents([]);
    setPendingState(null);
    setHighlight({});
    setStats({ totalOps: 0, l1Hits: 0, l1Misses: 0, l2Hits: 0, l2Misses: 0, llcHits: 0, llcMisses: 0, busTransactions: 0 });
    resetEventCounter();
  }, [policy]);

  const changePolicy = useCallback((p: CachePolicy) => {
    setPolicy(p);
    setSystemState(createInitialState(p));
    setCurrentEvent(null);
    setCurrentStepIndex(-1);
    setPastEvents([]);
    setPendingState(null);
    setHighlight({});
    setStats({ totalOps: 0, l1Hits: 0, l1Misses: 0, l2Hits: 0, l2Misses: 0, llcHits: 0, llcMisses: 0, busTransactions: 0 });
    resetEventCounter();
  }, []);

  // Display state: show pendingState for completed steps' effects, but systemState for initial
  const displayState = pendingState && currentEvent && currentStepIndex >= currentEvent.steps.length - 1
    ? pendingState
    : pendingState ?? systemState;

  return {
    systemState: displayState,
    policy, changePolicy,
    selectedCore, setSelectedCore,
    selectedOp, setSelectedOp,
    selectedAddress, setSelectedAddress,
    writeValue, setWriteValue,
    currentEvent, currentStepIndex, pastEvents,
    isPlaying, isAutoPlaying,
    highlight,
    stats,
    execute, advanceStep, toggleAutoPlay, reset,
  };
}
