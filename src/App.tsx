import { useSimulation } from '@/hooks/useSimulation';
import { CoreView } from '@/components/CoreView';
import { SystemBus } from '@/components/SystemBus';
import { LLCView } from '@/components/LLCView';
import { MemoryView } from '@/components/MemoryView';
import { ControlPanel } from '@/components/ControlPanel';
import { StepViewer } from '@/components/StepViewer';
import { StatsView } from '@/components/StatsView';
import { MesiLegend } from '@/components/MesiLegend';
import { NUM_CORES } from '@/lib/mesi-types';
import { Cpu } from 'lucide-react';

function App() {
  const sim = useSimulation();

  const coreHighlight = (coreId: number) => {
    if (sim.highlight.coreId !== coreId) return {};
    return {
      highlightLevel: sim.highlight.level,
      highlightAddress: sim.highlight.address,
      highlightEffect: sim.highlight.effect,
    };
  };

  const busLabel = sim.currentEvent && sim.currentStepIndex >= 0 && sim.currentStepIndex < sim.currentEvent.steps.length
    ? (() => {
        const step = sim.currentEvent.steps[sim.currentStepIndex];
        if (step.effect === 'bus-read') return `BusRd ${step.address}`;
        if (step.effect === 'bus-readx') return `BusRdX ${step.address}`;
        if (step.effect === 'bus-upgrade') return `BusUpgr ${step.address}`;
        if (step.effect === 'snoop' || step.effect === 'snoop-hit' || step.effect === 'snoop-miss') return `Snoop ${step.address}`;
        return undefined;
      })()
    : undefined;

  const llcHighlight = sim.highlight.level === 'LLC' ? {
    highlightAddress: sim.highlight.address,
    highlightEffect: sim.highlight.effect,
  } : {};

  const coreIds = Array.from({ length: NUM_CORES }, (_, i) => i);

  return (
    <div className="min-h-screen bg-background pcb-grid">
      {/* Header */}
      <header className="border-b border-border bg-[var(--gradient-header)] px-4 py-3">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[hsl(var(--cyber-primary)/0.15)] glow-cyber">
              <Cpu className="h-5 w-5 text-cyber-primary" />
            </div>
            <div>
              <h1 className="text-base font-bold text-foreground tracking-tight">
                MESI Cache Coherence Simulator
              </h1>
              <p className="text-[10px] text-muted-foreground">
                交互式 MESI 缓存一致性协议模拟器 · 3级缓存 · {NUM_CORES} 核心架构
              </p>
            </div>
          </div>
          <MesiLegend />
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto max-w-[1600px] p-4">
        <div className="grid grid-cols-12 gap-4">
          {/* Left panel: Controls + Stats */}
          <aside className="col-span-2 space-y-4">
            <div className="rounded-lg border border-border bg-card p-3">
              <ControlPanel
                selectedCore={sim.selectedCore}
                onSelectCore={sim.setSelectedCore}
                selectedOp={sim.selectedOp}
                onSelectOp={sim.setSelectedOp}
                selectedAddress={sim.selectedAddress}
                onSelectAddress={sim.setSelectedAddress}
                writeValue={sim.writeValue}
                onWriteValue={sim.setWriteValue}
                policy={sim.policy}
                onPolicyChange={sim.changePolicy}
                onExecute={sim.execute}
                onNextStep={sim.advanceStep}
                onAutoPlay={sim.toggleAutoPlay}
                onReset={sim.reset}
                isPlaying={sim.isPlaying}
                isAutoPlaying={sim.isAutoPlaying}
                canStep={sim.isPlaying}
                hasSteps={sim.currentEvent !== null}
              />
            </div>
            <div className="rounded-lg border border-border bg-card p-3">
              <StatsView stats={sim.stats} />
            </div>
          </aside>

          {/* Center: Cache hierarchy visualization */}
          <section className="col-span-7 space-y-2">
            {/* CPU Cores - 2x2 grid for 4 cores */}
            <div className="grid grid-cols-4 gap-3">
              {coreIds.map((id) => (
                <CoreView
                  key={id}
                  coreId={id}
                  state={sim.systemState}
                  isActive={sim.highlight.coreId === id || sim.selectedCore === id}
                  {...coreHighlight(id)}
                />
              ))}
            </div>

            {/* System Bus */}
            <SystemBus
              isActive={!!sim.highlight.busActive}
              label={busLabel}
            />

            {/* LLC */}
            <LLCView
              state={sim.systemState}
              {...llcHighlight}
            />

            {/* Connector */}
            <div className="flex justify-center">
              <div className="h-3 w-0.5 rounded-full connector-line" />
            </div>

            {/* Memory */}
            <MemoryView
              state={sim.systemState}
              highlightAddress={sim.highlight.memoryHighlight}
            />
          </section>

          {/* Right panel: Step viewer */}
          <aside className="col-span-3">
            <div className="rounded-lg border border-border bg-card p-4 h-full">
              <StepViewer
                currentEvent={sim.currentEvent}
                currentStepIndex={sim.currentStepIndex}
                pastEvents={sim.pastEvents}
              />
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default App;
