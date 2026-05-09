import { type SystemState } from '@/lib/mesi-types';
import { CacheLevelView } from './CacheView';
import { Database } from 'lucide-react';

interface LLCViewProps {
  state: SystemState;
  highlightAddress?: string | null;
  highlightEffect?: 'check' | 'hit' | 'miss' | 'load' | 'invalidate' | null;
}

export function LLCView({ state, highlightAddress, highlightEffect }: LLCViewProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="mb-2 flex items-center gap-2">
        <Database className="h-4 w-4 text-muted-foreground" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          LLC - Last Level Cache (Shared)
        </span>
        <span className="text-[10px] text-muted-foreground/50">
          ({state.llc.lines.filter(l => l && l.state !== 'I').length}/{state.llc.capacity})
        </span>
      </div>
      <CacheLevelView
        name=""
        lines={state.llc.lines}
        highlightAddress={highlightAddress}
        highlightEffect={highlightEffect}
        compact
      />
    </div>
  );
}
