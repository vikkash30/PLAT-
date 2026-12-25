import { MessageSquareText } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Read-only display of a special instruction attached to an ordered item. */
export function ItemInstructions({ text, className }: { text: string | null; className?: string }) {
  if (!text || !text.trim()) return null;
  return (
    <span
      className={cn(
        'mt-1 inline-flex items-start gap-1 rounded-md bg-warning/15 px-1.5 py-0.5 text-xs font-medium text-warning-foreground',
        className,
      )}
    >
      <MessageSquareText className="mt-0.5 h-3 w-3 shrink-0" />
      <span>{text}</span>
    </span>
  );
}
