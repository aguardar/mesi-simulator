import { type SystemState } from '@/lib/mesi-types';
import { cn } from '@/lib/utils';
import { CacheLevelView } from './CacheView';
import { Cpu } from 'lucide-react';

interface CoreViewProps {
  coreId: number;
  state: SystemState;
  highlightLevel?: string | null;
  highlightAddress?: string | null;
  highlightEffect?: 'check' | 'hit' | 'miss' | 'load' | 'invalidate' | null;
  isActive?: boolean;
}

export function CoreView({ coreId, state, highlightLevel, highlightAddress, highlightEffect, isActive }: CoreViewProps) {
  const core = state.cores[coreId];
  if (!core) return null;

  return (
    <div
      className={cn(
        'rounded-lg border p-2 transition-all duration-300',
        'bg-[var(--gradient-card)]',
        isActive ? 'border-[hsl(var(--cyber-primary)/0.5)] glow-cyber' : 'border-border',
      )}
    >
      <div className="mb-2 flex items-center gap-1.5">
        <Cpu className="h-3.5 w-3.5 text-cyber-primary" />
        <span className="text-xs font-bold text-foreground">
          Core {coreId}
        </span>
      </div>

      <div className="space-y-2">
        <CacheLevelView
          name="L1 Cache"
          lines={core.l1.lines}
          highlightAddress={highlightLevel === 'L1' ? highlightAddress : null}
          highlightEffect={highlightLevel === 'L1' ? highlightEffect : null}
        />
        <CacheLevelView
          name="L2 Cache"
          lines={core.l2.lines}
          highlightAddress={highlightLevel === 'L2' ? highlightAddress : null}
          highlightEffect={highlightLevel === 'L2' ? highlightEffect : null}
        />
      </div>

      {/* Connector line down to bus */}
      <div className="mt-2 flex justify-center">
        <div className={cn(
          'h-4 w-0.5 rounded-full',
          isActive ? 'connector-line-active' : 'connector-line',
        )} />
      </div>
    </div>
  );
}
