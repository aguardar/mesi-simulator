import { type CacheLine } from '@/lib/mesi-types';
import { cn } from '@/lib/utils';
import { MesiStateBadge } from './MesiLegend';

interface CacheLineCellProps {
  line: CacheLine | null;
  isHighlighted?: boolean;
  highlightEffect?: 'check' | 'hit' | 'miss' | 'load' | 'invalidate' | null;
}

const effectClass: Record<string, string> = {
  check: 'highlight-check',
  hit: 'highlight-hit',
  miss: 'highlight-miss',
  load: 'highlight-hit',
  invalidate: 'highlight-miss',
};

export function CacheLineCell({ line, isHighlighted, highlightEffect }: CacheLineCellProps) {
  if (!line || line.state === 'I') {
    return (
      <div
        className={cn(
          'cache-cell border-border/40 bg-muted/30 flex items-center justify-center gap-1.5',
          isHighlighted && highlightEffect && effectClass[highlightEffect],
        )}
      >
        <span className="text-muted-foreground/40">--</span>
        <MesiStateBadge state="I" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'cache-cell flex items-center justify-between gap-1.5',
        `mesi-state-${line.state.toLowerCase()}`,
        isHighlighted && highlightEffect && effectClass[highlightEffect],
        isHighlighted && line.state === 'M' && 'animate-pulse-mesi-m',
        isHighlighted && line.state === 'E' && 'animate-pulse-mesi-e',
        isHighlighted && line.state === 'S' && 'animate-pulse-mesi-s',
      )}
    >
      <span className="font-semibold">{line.address}</span>
      <span className="text-[10px] opacity-70">={line.data}</span>
      <MesiStateBadge state={line.state} highlight={isHighlighted} />
    </div>
  );
}

interface CacheLevelViewProps {
  name: string;
  lines: (CacheLine | null)[];
  highlightAddress?: string | null;
  highlightEffect?: 'check' | 'hit' | 'miss' | 'load' | 'invalidate' | null;
  compact?: boolean;
}

export function CacheLevelView({ name, lines, highlightAddress, highlightEffect, compact }: CacheLevelViewProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {name}
        </span>
        <span className="text-[10px] text-muted-foreground/50">
          ({lines.filter(l => l && l.state !== 'I').length}/{lines.length})
        </span>
      </div>
      <div className={cn('grid gap-1', compact ? 'grid-cols-4' : 'grid-cols-1')}>
        {lines.map((line, i) => (
          <CacheLineCell
            key={i}
            line={line}
            isHighlighted={highlightAddress != null && line?.address === highlightAddress}
            highlightEffect={highlightAddress != null && line?.address === highlightAddress ? highlightEffect : null}
          />
        ))}
      </div>
    </div>
  );
}
