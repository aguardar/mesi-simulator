import {
  type SystemState,
  type AnimStep,
  type CacheLine,
  type CacheLevel,
  type MesiState,
  type Operation,
  type SimEvent,
} from './mesi-types';

let stepIdCounter = 0;
let eventIdCounter = 0;

function step(partial: Omit<AnimStep, 'id'>): AnimStep {
  return { id: stepIdCounter++, ...partial };
}

function deepClone(state: SystemState): SystemState {
  return JSON.parse(JSON.stringify(state));
}

function findLine(cache: CacheLevel, address: string): CacheLine | null {
  for (const line of cache.lines) {
    if (line && line.address === address && line.state !== 'I') return line;
  }
  return null;
}

function findLineIndex(cache: CacheLevel, address: string): number {
  for (let i = 0; i < cache.lines.length; i++) {
    if (cache.lines[i] && cache.lines[i]!.address === address && cache.lines[i]!.state !== 'I') return i;
  }
  return -1;
}

function findEmptySlot(cache: CacheLevel): number {
  for (let i = 0; i < cache.lines.length; i++) {
    if (!cache.lines[i] || cache.lines[i]!.state === 'I') return i;
  }
  return -1;
}

function evictSlot(cache: CacheLevel): number {
  const empty = findEmptySlot(cache);
  if (empty >= 0) return empty;
  return 0; // Simple FIFO: evict first slot
}

function placeLine(cache: CacheLevel, address: string, data: number, mesiState: MesiState, steps: AnimStep[], coreId: number | undefined, levelName: string): void {
  const existing = findLineIndex(cache, address);
  if (existing >= 0) {
    cache.lines[existing] = { address, state: mesiState, data };
    return;
  }
  const slot = evictSlot(cache);
  const evicted = cache.lines[slot];
  if (evicted && evicted.state !== 'I') {
    if (evicted.state === 'M') {
      steps.push(step({
        effect: 'writeback', coreId, level: levelName, address: evicted.address,
        description: `${levelName} 驱逐 ${evicted.address}（已修改），写回下级缓存`,
        descriptionEn: `${levelName} evicts ${evicted.address} (Modified), writeback`,
      }));
    } else {
      steps.push(step({
        effect: 'evict', coreId, level: levelName, address: evicted.address,
        description: `${levelName} 驱逐 ${evicted.address}（${evicted.state}）`,
        descriptionEn: `${levelName} evicts ${evicted.address} (${evicted.state})`,
      }));
    }
  }
  cache.lines[slot] = { address, state: mesiState, data };
}

function checkOtherCoresHighest(state: SystemState, excludeCore: number, address: string): { coreId: number; state: MesiState; level: string } | null {
  for (const core of state.cores) {
    if (core.id === excludeCore) continue;
    const l1 = findLine(core.l1, address);
    if (l1) return { coreId: core.id, state: l1.state, level: 'L1' };
    const l2 = findLine(core.l2, address);
    if (l2) return { coreId: core.id, state: l2.state, level: 'L2' };
  }
  return null;
}

function invalidateInCore(core: { l1: CacheLevel; l2: CacheLevel }, address: string): void {
  for (let i = 0; i < core.l1.lines.length; i++) {
    if (core.l1.lines[i]?.address === address) core.l1.lines[i] = { ...core.l1.lines[i]!, state: 'I' };
  }
  for (let i = 0; i < core.l2.lines.length; i++) {
    if (core.l2.lines[i]?.address === address) core.l2.lines[i] = { ...core.l2.lines[i]!, state: 'I' };
  }
}

function setStateInCore(core: { l1: CacheLevel; l2: CacheLevel }, address: string, newState: MesiState): void {
  for (let i = 0; i < core.l1.lines.length; i++) {
    if (core.l1.lines[i]?.address === address && core.l1.lines[i]!.state !== 'I') {
      core.l1.lines[i] = { ...core.l1.lines[i]!, state: newState };
    }
  }
  for (let i = 0; i < core.l2.lines.length; i++) {
    if (core.l2.lines[i]?.address === address && core.l2.lines[i]!.state !== 'I') {
      core.l2.lines[i] = { ...core.l2.lines[i]!, state: newState };
    }
  }
}

function handleInclusionOnFill(state: SystemState, coreId: number, address: string, data: number, mesiState: MesiState, steps: AnimStep[]): void {
  const core = state.cores[coreId];
  const policy = state.policy;
  if (policy === 'inclusive') {
    // Inclusive: data also placed in L2 and LLC
    const l2Exists = findLine(core.l2, address);
    if (!l2Exists) {
      placeLine(core.l2, address, data, mesiState, steps, coreId, 'L2');
      steps.push(step({
        effect: 'data-load', coreId, level: 'L2', address, toState: mesiState,
        description: `Inclusive 策略：数据同步载入 Core ${coreId} L2（${mesiState}）`,
        descriptionEn: `Inclusive: data also loaded into Core ${coreId} L2 (${mesiState})`,
      }));
    }
    const llcExists = findLine(state.llc, address);
    if (!llcExists) {
      placeLine(state.llc, address, data, mesiState === 'M' ? 'S' : mesiState, steps, undefined, 'LLC');
      steps.push(step({
        effect: 'data-load', level: 'LLC', address,
        description: `Inclusive 策略：数据同步载入 LLC`,
        descriptionEn: `Inclusive: data also loaded into LLC`,
      }));
    }
  } else if (policy === 'non-inclusive') {
    // Non-inclusive (exclusive): data ONLY in the requesting level (L1)
    // Remove from L2 if exists
    for (let i = 0; i < core.l2.lines.length; i++) {
      if (core.l2.lines[i]?.address === address) {
        core.l2.lines[i] = null;
      }
    }
    // Remove from LLC if exists
    for (let i = 0; i < state.llc.lines.length; i++) {
      if (state.llc.lines[i]?.address === address) {
        state.llc.lines[i] = null;
      }
    }
  }
  // NENI: no strict policy, just leave as-is
}

export function executeOperation(
  prevState: SystemState,
  coreId: number,
  operation: Operation,
  address: string,
  writeValue?: number,
): { newState: SystemState; event: SimEvent } {
  stepIdCounter = 0;
  const state = deepClone(prevState);
  const steps: AnimStep[] = [];
  const data = writeValue ?? state.memory[address] ?? 0;
  const core = state.cores[coreId];

  if (operation === 'read') {
    executeRead(state, core, coreId, address, steps);
  } else {
    executeWrite(state, core, coreId, address, data, steps);
  }

  const event: SimEvent = {
    id: eventIdCounter++,
    operation,
    coreId,
    address,
    steps,
  };

  return { newState: state, event };
}

function executeRead(state: SystemState, core: ReturnType<typeof Object>, coreId: number, address: string, steps: AnimStep[]): void {
  const c = core as SystemState['cores'][0];

  // Check L1
  steps.push(step({ effect: 'check', coreId, level: 'L1', address, description: `检查 Core ${coreId} 的 L1 缓存中是否有地址 ${address}...`, descriptionEn: `Checking Core ${coreId} L1 for address ${address}...` }));
  const l1Line = findLine(c.l1, address);
  if (l1Line) {
    steps.push(step({ effect: 'hit', coreId, level: 'L1', address, description: `L1 命中！地址 ${address} 状态: ${l1Line.state}`, descriptionEn: `L1 HIT! Address ${address}, state: ${l1Line.state}` }));
    return;
  }
  steps.push(step({ effect: 'miss', coreId, level: 'L1', address, description: `L1 未命中`, descriptionEn: `L1 MISS` }));

  // Check L2
  steps.push(step({ effect: 'check', coreId, level: 'L2', address, description: `检查 Core ${coreId} 的 L2 缓存...`, descriptionEn: `Checking Core ${coreId} L2...` }));
  const l2Line = findLine(c.l2, address);
  if (l2Line) {
    steps.push(step({ effect: 'hit', coreId, level: 'L2', address, description: `L2 命中！状态: ${l2Line.state}`, descriptionEn: `L2 HIT! State: ${l2Line.state}` }));
    steps.push(step({ effect: 'promote', coreId, level: 'L1', address, toState: l2Line.state, description: `数据从 L2 提升到 L1（${l2Line.state}）`, descriptionEn: `Promoting data from L2 to L1 (${l2Line.state})` }));
    placeLine(c.l1, address, l2Line.data, l2Line.state, steps, coreId, 'L1');
    if (state.policy === 'non-inclusive') {
      const idx = findLineIndex(c.l2, address);
      if (idx >= 0) c.l2.lines[idx] = null;
    }
    return;
  }
  steps.push(step({ effect: 'miss', coreId, level: 'L2', address, description: `L2 未命中`, descriptionEn: `L2 MISS` }));

  // Check LLC
  steps.push(step({ effect: 'check', level: 'LLC', address, description: `检查共享 LLC 缓存...`, descriptionEn: `Checking shared LLC...` }));
  const llcLine = findLine(state.llc, address);

  // Snoop other cores
  steps.push(step({ effect: 'bus-read', address, description: `发起 BusRd 总线读请求，地址 ${address}`, descriptionEn: `Issuing BusRd on system bus for ${address}` }));

  const otherHit = checkOtherCoresHighest(state, coreId, address);
  let finalState: MesiState = 'E';
  let fetchedData = state.memory[address] ?? 0;

  for (const otherCore of state.cores) {
    if (otherCore.id === coreId) continue;
    steps.push(step({ effect: 'snoop', coreId: otherCore.id, address, description: `Snoop 窥探 Core ${otherCore.id} 的缓存...`, descriptionEn: `Snooping Core ${otherCore.id} caches...` }));

    if (otherHit && otherHit.coreId === otherCore.id) {
      const fromState = otherHit.state;
      steps.push(step({ effect: 'snoop-hit', coreId: otherCore.id, level: otherHit.level, address, fromState, description: `Core ${otherCore.id} ${otherHit.level} 中发现 ${address}，状态: ${fromState}`, descriptionEn: `Found ${address} in Core ${otherCore.id} ${otherHit.level}, state: ${fromState}` }));

      if (fromState === 'M') {
        fetchedData = findLine(otherCore.l1, address)?.data ?? findLine(otherCore.l2, address)?.data ?? fetchedData;
        state.memory[address] = fetchedData; // writeback to memory
        steps.push(step({ effect: 'writeback', coreId: otherCore.id, address, fromState: 'M', toState: 'S', description: `Core ${otherCore.id} 将修改数据写回内存并转为 Shared`, descriptionEn: `Core ${otherCore.id} flushes Modified data, transitions to Shared` }));
        setStateInCore(otherCore, address, 'S');
        finalState = 'S';
      } else if (fromState === 'E') {
        steps.push(step({ effect: 'state-change', coreId: otherCore.id, address, fromState: 'E', toState: 'S', description: `Core ${otherCore.id} 从 Exclusive 变为 Shared`, descriptionEn: `Core ${otherCore.id} transitions E → S` }));
        setStateInCore(otherCore, address, 'S');
        finalState = 'S';
      } else if (fromState === 'S') {
        steps.push(step({ effect: 'state-change', coreId: otherCore.id, address, fromState: 'S', toState: 'S', description: `Core ${otherCore.id} 保持 Shared 状态`, descriptionEn: `Core ${otherCore.id} remains Shared` }));
        finalState = 'S';
      }
    } else {
      steps.push(step({ effect: 'snoop-miss', coreId: otherCore.id, address, description: `Core ${otherCore.id} 中未找到 ${address}`, descriptionEn: `${address} not found in Core ${otherCore.id}` }));
    }
  }

  if (llcLine) {
    steps.push(step({ effect: 'hit', level: 'LLC', address, description: `LLC 命中，提供数据`, descriptionEn: `LLC HIT, supplying data` }));
    fetchedData = llcLine.data;
  } else if (!otherHit) {
    steps.push(step({ effect: 'miss', level: 'LLC', address, description: `LLC 未命中`, descriptionEn: `LLC MISS` }));
    steps.push(step({ effect: 'memory-fetch', address, description: `从主存获取地址 ${address} 的数据（值: ${fetchedData}）`, descriptionEn: `Fetching ${address} from main memory (value: ${fetchedData})` }));
  }

  // Place in L1
  steps.push(step({ effect: 'data-load', coreId, level: 'L1', address, toState: finalState, description: `数据载入 Core ${coreId} L1，MESI 状态: ${finalState}`, descriptionEn: `Data loaded into Core ${coreId} L1, state: ${finalState}` }));
  placeLine(c.l1, address, fetchedData, finalState, steps, coreId, 'L1');

  // Handle inclusion policy
  handleInclusionOnFill(state, coreId, address, fetchedData, finalState, steps);
}

function executeWrite(state: SystemState, core: ReturnType<typeof Object>, coreId: number, address: string, value: number, steps: AnimStep[]): void {
  const c = core as SystemState['cores'][0];

  // Check L1
  steps.push(step({ effect: 'check', coreId, level: 'L1', address, description: `检查 Core ${coreId} 的 L1 缓存中是否有地址 ${address}...`, descriptionEn: `Checking Core ${coreId} L1 for address ${address}...` }));
  const l1Line = findLine(c.l1, address);
  if (l1Line) {
    if (l1Line.state === 'M') {
      steps.push(step({ effect: 'hit', coreId, level: 'L1', address, description: `L1 命中！已是 Modified，直接写入`, descriptionEn: `L1 HIT! Already Modified, writing directly` }));
      l1Line.data = value;
      return;
    }
    if (l1Line.state === 'E') {
      steps.push(step({ effect: 'hit', coreId, level: 'L1', address, description: `L1 命中！Exclusive 静默升级为 Modified`, descriptionEn: `L1 HIT! Silent upgrade E → M` }));
      steps.push(step({ effect: 'state-change', coreId, level: 'L1', address, fromState: 'E', toState: 'M', description: `Core ${coreId} L1: E → M（无需总线事务）`, descriptionEn: `Core ${coreId} L1: E → M (no bus transaction needed)` }));
      l1Line.state = 'M';
      l1Line.data = value;
      return;
    }
    if (l1Line.state === 'S') {
      steps.push(step({ effect: 'hit', coreId, level: 'L1', address, description: `L1 命中，但处于 Shared 状态，需要获取独占权`, descriptionEn: `L1 HIT but Shared, need exclusive access` }));
      steps.push(step({ effect: 'bus-upgrade', address, description: `发起 BusUpgr 总线升级请求，地址 ${address}`, descriptionEn: `Issuing BusUpgr for ${address}` }));
      // Invalidate in other cores
      for (const otherCore of state.cores) {
        if (otherCore.id === coreId) continue;
        steps.push(step({ effect: 'snoop', coreId: otherCore.id, address, description: `Snoop 窥探 Core ${otherCore.id}...`, descriptionEn: `Snooping Core ${otherCore.id}...` }));
        const otherLine = findLine(otherCore.l1, address) ?? findLine(otherCore.l2, address);
        if (otherLine) {
          steps.push(step({ effect: 'invalidate', coreId: otherCore.id, address, fromState: otherLine.state, toState: 'I', description: `Core ${otherCore.id}: ${otherLine.state} → Invalid（被升级请求使无效）`, descriptionEn: `Core ${otherCore.id}: ${otherLine.state} → I (invalidated by upgrade)` }));
          invalidateInCore(otherCore, address);
        } else {
          steps.push(step({ effect: 'snoop-miss', coreId: otherCore.id, address, description: `Core ${otherCore.id} 无此地址`, descriptionEn: `Not in Core ${otherCore.id}` }));
        }
      }
      // Invalidate in LLC for non-inclusive
      if (state.policy === 'non-inclusive') {
        for (let i = 0; i < state.llc.lines.length; i++) {
          if (state.llc.lines[i]?.address === address) state.llc.lines[i] = null;
        }
      }
      steps.push(step({ effect: 'state-change', coreId, level: 'L1', address, fromState: 'S', toState: 'M', description: `Core ${coreId} L1: S → M，写入值 ${value}`, descriptionEn: `Core ${coreId} L1: S → M, writing value ${value}` }));
      l1Line.state = 'M';
      l1Line.data = value;
      return;
    }
  }
  steps.push(step({ effect: 'miss', coreId, level: 'L1', address, description: `L1 未命中`, descriptionEn: `L1 MISS` }));

  // Check L2
  steps.push(step({ effect: 'check', coreId, level: 'L2', address, description: `检查 Core ${coreId} 的 L2 缓存...`, descriptionEn: `Checking Core ${coreId} L2...` }));
  const l2Line = findLine(c.l2, address);
  if (l2Line) {
    steps.push(step({ effect: 'hit', coreId, level: 'L2', address, description: `L2 命中！状态: ${l2Line.state}`, descriptionEn: `L2 HIT! State: ${l2Line.state}` }));
    if (state.policy === 'non-inclusive') {
      const idx = findLineIndex(c.l2, address);
      if (idx >= 0) c.l2.lines[idx] = null;
    }
  } else {
    steps.push(step({ effect: 'miss', coreId, level: 'L2', address, description: `L2 未命中`, descriptionEn: `L2 MISS` }));
  }

  // Issue BusRdX
  steps.push(step({ effect: 'bus-readx', address, description: `发起 BusRdX 总线独占读请求，地址 ${address}`, descriptionEn: `Issuing BusRdX for ${address}` }));

  // Snoop and invalidate all other copies
  for (const otherCore of state.cores) {
    if (otherCore.id === coreId) continue;
    steps.push(step({ effect: 'snoop', coreId: otherCore.id, address, description: `Snoop 窥探 Core ${otherCore.id}...`, descriptionEn: `Snooping Core ${otherCore.id}...` }));
    const otherL1 = findLine(otherCore.l1, address);
    const otherL2 = findLine(otherCore.l2, address);
    const otherLine = otherL1 ?? otherL2;
    if (otherLine) {
      if (otherLine.state === 'M') {
        steps.push(step({ effect: 'writeback', coreId: otherCore.id, address, fromState: 'M', toState: 'I', description: `Core ${otherCore.id} 写回 Modified 数据后置为 Invalid`, descriptionEn: `Core ${otherCore.id} flushes M data, transitions to I` }));
        state.memory[address] = otherLine.data;
      } else {
        steps.push(step({ effect: 'invalidate', coreId: otherCore.id, address, fromState: otherLine.state, toState: 'I', description: `Core ${otherCore.id}: ${otherLine.state} → Invalid`, descriptionEn: `Core ${otherCore.id}: ${otherLine.state} → I` }));
      }
      invalidateInCore(otherCore, address);
    } else {
      steps.push(step({ effect: 'snoop-miss', coreId: otherCore.id, address, description: `Core ${otherCore.id} 无此地址`, descriptionEn: `Not in Core ${otherCore.id}` }));
    }
  }

  // Load data and write
  steps.push(step({ effect: 'data-load', coreId, level: 'L1', address, toState: 'M', description: `数据载入 Core ${coreId} L1，写入值 ${value}，MESI 状态: M`, descriptionEn: `Data loaded into Core ${coreId} L1, writing ${value}, state: M` }));
  placeLine(c.l1, address, value, 'M', steps, coreId, 'L1');

  if (state.policy === 'inclusive') {
    placeLine(c.l2, address, value, 'M', steps, coreId, 'L2');
    placeLine(state.llc, address, value, 'M', steps, undefined, 'LLC');
  }
}

export function resetStepCounter(): void {
  stepIdCounter = 0;
}

export function resetEventCounter(): void {
  eventIdCounter = 0;
}
