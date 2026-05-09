import { type SystemState, ADDRESSES } from '@/lib/mesi-types';
import { cn } from '@/lib/utils';
import { HardDrive } from 'lucide-react';

interface MemoryViewProps {
  state: SystemState;
  highlightAddress?: string | null;
}

export function MemoryView({ state, highlightAddress }: MemoryViewProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="mb-2 flex items-center gap-2">
        <HardDrive className="h-4 w-4 text-muted-foreground" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Main Memory
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-8">
        {ADDRESSES.map((addr) => (
          <div
            key={addr}
            className={cn(
              'rounded border px-2 py-1 text-center font-mono text-xs transition-all duration-300',
              addr === highlightAddress
                ? 'border-[hsl(var(--cyber-primary)/0.5)] bg-[hsl(var(--cyber-primary)/0.1)] text-cyber-primary glow-cyber'
                : 'border-border/50 bg-muted/30 text-muted-foreground',
            )}
          >
            <div className="text-[10px] font-semibold">{addr}</div>
            <div className="text-[11px]">={state.memory[addr]}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
