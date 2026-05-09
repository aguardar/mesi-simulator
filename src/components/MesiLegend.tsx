import { type MesiState, MESI_LABELS, MESI_LABELS_CN } from '@/lib/mesi-types';
import { cn } from '@/lib/utils';

const stateConfig: Record<MesiState, { cls: string; glow: string }> = {
  M: { cls: 'mesi-state-m', glow: 'glow-m' },
  E: { cls: 'mesi-state-e', glow: 'glow-e' },
  S: { cls: 'mesi-state-s', glow: 'glow-s' },
  I: { cls: 'mesi-state-i', glow: '' },
};

export function MesiLegend() {
  return (
    <div className="flex items-center gap-3">
      {(['M', 'E', 'S', 'I'] as MesiState[]).map((s) => (
        <div key={s} className="flex items-center gap-1.5">
          <span
            className={cn(
              'inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold border',
              stateConfig[s].cls,
            )}
          >
            {s}
          </span>
          <span className="text-xs text-muted-foreground">
            {MESI_LABELS[s]}
          </span>
          <span className="text-[10px] text-muted-foreground/60">
            ({MESI_LABELS_CN[s]})
          </span>
        </div>
      ))}
    </div>
  );
}

export function MesiStateBadge({ state, highlight }: { state: MesiState; highlight?: boolean }) {
  const cfg = stateConfig[state];
  return (
    <span
      className={cn(
        'inline-flex h-5 min-w-[20px] items-center justify-center rounded text-[10px] font-bold border transition-all duration-300',
        cfg.cls,
        highlight && cfg.glow,
        highlight && state !== 'I' && 'scale-110',
      )}
    >
      {state}
    </span>
  );
}
