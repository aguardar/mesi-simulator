export type MesiState = 'M' | 'E' | 'S' | 'I';
export type CachePolicy = 'inclusive' | 'non-inclusive' | 'neni';
export type Operation = 'read' | 'write';

export interface CacheLine {
  address: string;
  state: MesiState;
  data: number;
}

export interface CacheLevel {
  name: string;
  lines: (CacheLine | null)[];
  capacity: number;
}

export interface Core {
  id: number;
  l1: CacheLevel;
  l2: CacheLevel;
}

export interface SystemState {
  cores: Core[];
  llc: CacheLevel;
  memory: Record<string, number>;
  policy: CachePolicy;
}

export type StepEffect =
  | 'check'
  | 'hit'
  | 'miss'
  | 'bus-read'
  | 'bus-readx'
  | 'bus-upgrade'
  | 'snoop'
  | 'snoop-hit'
  | 'snoop-miss'
  | 'state-change'
  | 'data-load'
  | 'memory-fetch'
  | 'writeback'
  | 'invalidate'
  | 'back-invalidate'
  | 'evict'
  | 'promote';

export interface AnimStep {
  id: number;
  effect: StepEffect;
  coreId?: number;
  level?: string;
  address?: string;
  fromState?: MesiState;
  toState?: MesiState;
  description: string;
  descriptionEn: string;
}

export interface SimEvent {
  id: number;
  operation: Operation;
  coreId: number;
  address: string;
  steps: AnimStep[];
}

export interface SimStats {
  totalOps: number;
  l1Hits: number;
  l1Misses: number;
  l2Hits: number;
  l2Misses: number;
  llcHits: number;
  llcMisses: number;
  busTransactions: number;
}

export const ADDRESSES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const INITIAL_MEMORY: Record<string, number> = {
  A: 10, B: 20, C: 30, D: 40, E: 50, F: 60, G: 70, H: 80,
};

export const MESI_LABELS: Record<MesiState, string> = {
  M: 'Modified',
  E: 'Exclusive',
  S: 'Shared',
  I: 'Invalid',
};

export const MESI_LABELS_CN: Record<MesiState, string> = {
  M: '已修改',
  E: '独占',
  S: '共享',
  I: '无效',
};

export const NUM_CORES = 4;

export function createInitialState(policy: CachePolicy): SystemState {
  const cores: Core[] = [];
  for (let i = 0; i < NUM_CORES; i++) {
    cores.push({
      id: i,
      l1: { name: 'L1', lines: [null, null], capacity: 2 },
      l2: { name: 'L2', lines: [null, null, null, null], capacity: 4 },
    });
  }
  return {
    cores,
    llc: { name: 'LLC', lines: new Array(8).fill(null), capacity: 8 },
    memory: { ...INITIAL_MEMORY },
    policy,
  };
}
