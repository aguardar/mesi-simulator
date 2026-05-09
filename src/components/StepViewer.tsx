import { type AnimStep, type SimEvent } from '@/lib/mesi-types';
import { cn } from '@/lib/utils';
import { ChevronRight, CheckCircle2, Circle, ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface StepViewerProps {
  currentEvent: SimEvent | null;
  currentStepIndex: number;
  pastEvents: SimEvent[];
}

const effectIcons: Record<string, string> = {
  check: '🔍',
  hit: '✅',
  miss: '❌',
  'bus-read': '📡',
  'bus-readx': '📡',
  'bus-upgrade': '📡',
  snoop: '👁',
  'snoop-hit': '🎯',
  'snoop-miss': '⬜',
  'state-change': '🔄',
  'data-load': '📥',
  'memory-fetch': '💾',
  writeback: '📤',
  invalidate: '🚫',
  'back-invalidate': '🚫',
  evict: '🗑',
  promote: '⬆',
};

function StepLine({ s, isCurrent, isDone }: { s: AnimStep; isCurrent: boolean; isDone: boolean }) {
  return (
    <div
      className={cn(
        'flex items-start gap-2 rounded px-2 py-1.5 text-xs transition-all duration-300',
        isCurrent && 'bg-[hsl(var(--cyber-primary)/0.1)] border border-[hsl(var(--cyber-primary)/0.3)]',
        isDone && !isCurrent && 'opacity-60',
        !isDone && !isCurrent && 'opacity-30',
      )}
    >
      <span className="mt-0.5 shrink-0">
        {isDone ? (
          <CheckCircle2 className="h-3 w-3 text-mesi-shared" />
        ) : isCurrent ? (
          <ArrowRight className="h-3 w-3 text-cyber-primary" />
        ) : (
          <Circle className="h-3 w-3 text-muted-foreground/30" />
        )}
      </span>
      <span className="shrink-0">{effectIcons[s.effect] || '•'}</span>
      <span className={cn(
        'leading-relaxed',
        isCurrent ? 'text-foreground font-medium' : 'text-muted-foreground',
      )}>
        {s.description}
      </span>
    </div>
  );
}

export function StepViewer({ currentEvent, currentStepIndex, pastEvents }: StepViewerProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [currentStepIndex, pastEvents.length]);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        执行步骤
      </div>

      <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto pr-1" style={{ maxHeight: '400px' }}>
        {/* Past events */}
        {pastEvents.map((evt) => (
          <div key={evt.id} className="space-y-0.5 opacity-40">
            <div className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
              <ChevronRight className="h-3 w-3" />
              Core {evt.coreId} {evt.operation === 'read' ? 'Read' : 'Write'} {evt.address}
            </div>
            <div className="border-l border-border/30 pl-2 ml-1.5">
              {evt.steps.map((s) => (
                <div key={s.id} className="flex items-center gap-1 py-0.5 text-[10px] text-muted-foreground/50">
                  <span>{effectIcons[s.effect] || '•'}</span>
                  <span>{s.description}</span>
                </div>
              ))}
            </div>
          </div>
        ))}

        {/* Current event */}
        {currentEvent && (
          <div className="space-y-1 animate-fade-in-up">
            <div className="flex items-center gap-1 text-xs font-semibold text-cyber-primary">
              <ChevronRight className="h-3.5 w-3.5" />
              Core {currentEvent.coreId}{' '}
              {currentEvent.operation === 'read' ? 'Read 读取' : 'Write 写入'}{' '}
              地址 {currentEvent.address}
            </div>
            <div className="space-y-0.5">
              {currentEvent.steps.map((s, i) => (
                <StepLine
                  key={s.id}
                  s={s}
                  isCurrent={i === currentStepIndex}
                  isDone={i < currentStepIndex}
                />
              ))}
            </div>
          </div>
        )}

        {!currentEvent && pastEvents.length === 0 && (
          <div className="flex h-32 items-center justify-center text-xs text-muted-foreground/40">
            选择操作并点击"执行"开始模拟
          </div>
        )}
      </div>
    </div>
  );
}
