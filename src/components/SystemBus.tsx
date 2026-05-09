import { cn } from '@/lib/utils';
import { ArrowLeftRight } from 'lucide-react';

interface SystemBusProps {
  isActive?: boolean;
  label?: string;
}

export function SystemBus({ isActive, label }: SystemBusProps) {
  return (
    <div className="relative py-2">
      <div
        className={cn(
          'h-1.5 w-full rounded-full transition-all duration-500',
          isActive ? 'bus-active' : 'bg-border',
        )}
      />
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className={cn(
            'flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[10px] font-medium transition-all duration-300',
            isActive
              ? 'border-[hsl(var(--cyber-primary)/0.5)] bg-background text-cyber-primary glow-cyber'
              : 'border-border bg-background text-muted-foreground',
          )}
        >
          <ArrowLeftRight className="h-3 w-3" />
          {label || 'System Bus'}
        </div>
      </div>
    </div>
  );
}
