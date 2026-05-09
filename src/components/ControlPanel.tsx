import { type Operation, type CachePolicy, ADDRESSES, NUM_CORES } from '@/lib/mesi-types';
import { Button } from '@/components/ui/button';
import { Play, SkipForward, RotateCcw, Zap, Pause } from 'lucide-react';

interface ControlPanelProps {
  selectedCore: number;
  onSelectCore: (id: number) => void;
  selectedOp: Operation;
  onSelectOp: (op: Operation) => void;
  selectedAddress: string;
  onSelectAddress: (addr: string) => void;
  writeValue: number;
  onWriteValue: (v: number) => void;
  policy: CachePolicy;
  onPolicyChange: (p: CachePolicy) => void;
  onExecute: () => void;
  onNextStep: () => void;
  onAutoPlay: () => void;
  onReset: () => void;
  isPlaying: boolean;
  isAutoPlaying: boolean;
  canStep: boolean;
  hasSteps: boolean;
}

const policies: { value: CachePolicy; label: string; desc: string }[] = [
  { value: 'inclusive', label: 'Inclusive', desc: 'LLC 包含所有上级缓存的副本' },
  { value: 'non-inclusive', label: 'Non-Inclusive', desc: '数据只存在于一个缓存层级' },
  { value: 'neni', label: 'NENI', desc: '无严格包含/排斥关系' },
];

export function ControlPanel({
  selectedCore, onSelectCore,
  selectedOp, onSelectOp,
  selectedAddress, onSelectAddress,
  writeValue, onWriteValue,
  policy, onPolicyChange,
  onExecute, onNextStep, onAutoPlay, onReset,
  isPlaying, isAutoPlaying, canStep, hasSteps,
}: ControlPanelProps) {
  return (
    <div className="space-y-4">
      {/* Policy selector */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Cache 包含策略
        </label>
        <div className="flex gap-1">
          {policies.map((p) => (
            <button
              key={p.value}
              onClick={() => onPolicyChange(p.value)}
              disabled={isPlaying}
              className={`flex-1 rounded border px-2 py-1.5 text-xs font-medium transition-all ${
                policy === p.value
                  ? 'border-[hsl(var(--cyber-primary)/0.5)] bg-[hsl(var(--cyber-primary)/0.1)] text-cyber-primary'
                  : 'border-border bg-muted/30 text-muted-foreground hover:bg-muted/50'
              } disabled:opacity-50`}
              title={p.desc}
            >
              {p.label}
            </button>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground/60">
          {policies.find(p => p.value === policy)?.desc}
        </p>
      </div>

      {/* Core + Operation + Address */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            CPU Core
          </label>
          <div className="grid grid-cols-4 gap-1">
            {Array.from({ length: NUM_CORES }, (_, i) => i).map((id) => (
              <button
                key={id}
                onClick={() => onSelectCore(id)}
                disabled={isPlaying}
                className={`rounded border px-1.5 py-1.5 text-xs font-medium transition-all ${
                  selectedCore === id
                    ? 'border-[hsl(var(--cyber-primary)/0.5)] bg-[hsl(var(--cyber-primary)/0.1)] text-cyber-primary'
                    : 'border-border bg-muted/30 text-muted-foreground hover:bg-muted/50'
                } disabled:opacity-50`}
              >
                C{id}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            操作
          </label>
          <div className="flex gap-1">
            {(['read', 'write'] as Operation[]).map((op) => (
              <button
                key={op}
                onClick={() => onSelectOp(op)}
                disabled={isPlaying}
                className={`flex-1 rounded border px-2 py-1.5 text-xs font-medium transition-all ${
                  selectedOp === op
                    ? op === 'read'
                      ? 'border-[hsl(var(--mesi-shared)/0.5)] bg-[hsl(var(--mesi-shared)/0.1)] text-mesi-shared'
                      : 'border-[hsl(var(--mesi-modified)/0.5)] bg-[hsl(var(--mesi-modified)/0.1)] text-mesi-modified'
                    : 'border-border bg-muted/30 text-muted-foreground hover:bg-muted/50'
                } disabled:opacity-50`}
              >
                {op === 'read' ? 'Read 读' : 'Write 写'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          地址
        </label>
        <div className="flex flex-wrap gap-1">
          {ADDRESSES.map((addr) => (
            <button
              key={addr}
              onClick={() => onSelectAddress(addr)}
              disabled={isPlaying}
              className={`w-8 rounded border py-1 text-center text-xs font-mono font-semibold transition-all ${
                selectedAddress === addr
                  ? 'border-[hsl(var(--cyber-primary)/0.5)] bg-[hsl(var(--cyber-primary)/0.1)] text-cyber-primary'
                  : 'border-border bg-muted/30 text-muted-foreground hover:bg-muted/50'
              } disabled:opacity-50`}
            >
              {addr}
            </button>
          ))}
        </div>
      </div>

      {selectedOp === 'write' && (
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            写入值
          </label>
          <input
            type="number"
            value={writeValue}
            onChange={(e) => onWriteValue(parseInt(e.target.value) || 0)}
            disabled={isPlaying}
            className="w-full rounded border border-border bg-muted/30 px-3 py-1.5 text-sm font-mono text-foreground focus:border-[hsl(var(--cyber-primary)/0.5)] focus:outline-none disabled:opacity-50"
          />
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-2">
        <Button
          variant="cyber"
          size="sm"
          onClick={onExecute}
          disabled={isPlaying}
          className="flex-1"
        >
          <Zap className="mr-1.5 h-3.5 w-3.5" />
          执行
        </Button>
        <Button
          variant="cyber-outline"
          size="sm"
          onClick={onReset}
          disabled={isPlaying}
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </Button>
      </div>

      {hasSteps && (
        <div className="flex gap-2">
          <Button
            variant="cyber-outline"
            size="sm"
            onClick={onNextStep}
            disabled={!canStep}
            className="flex-1"
          >
            <SkipForward className="mr-1.5 h-3.5 w-3.5" />
            下一步
          </Button>
          <Button
            variant="cyber-outline"
            size="sm"
            onClick={onAutoPlay}
            className="flex-1"
          >
            {isAutoPlaying ? (
              <><Pause className="mr-1.5 h-3.5 w-3.5" />暂停</>
            ) : (
              <><Play className="mr-1.5 h-3.5 w-3.5" />自动播放</>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
