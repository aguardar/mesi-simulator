import { type SimStats } from '@/lib/mesi-types';
import { BarChart3 } from 'lucide-react';

interface StatsViewProps {
  stats: SimStats;
}

function StatBar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono text-foreground">{value}</span>
      </div>
      <div className="h-1 w-full rounded-full bg-muted/50">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export function StatsView({ stats }: StatsViewProps) {
  const totalL1 = stats.l1Hits + stats.l1Misses;
  const totalL2 = stats.l2Hits + stats.l2Misses;
  const totalLLC = stats.llcHits + stats.llcMisses;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <BarChart3 className="h-4 w-4 text-muted-foreground" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          统计
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        <span className="text-muted-foreground">总操作数</span>
        <span className="font-mono text-foreground text-right">{stats.totalOps}</span>
        <span className="text-muted-foreground">总线事务</span>
        <span className="font-mono text-foreground text-right">{stats.busTransactions}</span>
      </div>

      <div className="space-y-2">
        <StatBar label="L1 命中" value={stats.l1Hits} total={Math.max(totalL1, 1)} color="hsl(150 70% 45%)" />
        <StatBar label="L1 未命中" value={stats.l1Misses} total={Math.max(totalL1, 1)} color="hsl(0 80% 58%)" />
        <StatBar label="L2 命中" value={stats.l2Hits} total={Math.max(totalL2, 1)} color="hsl(150 70% 45%)" />
        <StatBar label="L2 未命中" value={stats.l2Misses} total={Math.max(totalL2, 1)} color="hsl(0 80% 58%)" />
        <StatBar label="LLC 命中" value={stats.llcHits} total={Math.max(totalLLC, 1)} color="hsl(150 70% 45%)" />
        <StatBar label="LLC 未命中" value={stats.llcMisses} total={Math.max(totalLLC, 1)} color="hsl(0 80% 58%)" />
      </div>

      {totalL1 > 0 && (
        <div className="rounded border border-border bg-muted/20 p-2 text-center text-xs">
          <span className="text-muted-foreground">L1 命中率: </span>
          <span className="font-mono font-semibold text-mesi-shared">
            {((stats.l1Hits / totalL1) * 100).toFixed(1)}%
          </span>
        </div>
      )}
    </div>
  );
}
