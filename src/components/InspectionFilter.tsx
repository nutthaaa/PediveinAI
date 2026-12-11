import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

const defaultOptions = [
  ['all', 'ทั้งหมด'], ['ai_review', 'ผล AI รอการทบทวน'], ['overdue', 'เกินกำหนด'],
  ['due', 'ถึงกำหนด'], ['near_due', 'ใกล้ถึงกำหนด'], ['transferred', 'ข้ามรอบ'],
] as const;

export function InspectionFilter({ value, onChange, options = defaultOptions, labelText = 'กรองรายการตรวจ', className = 'w-48', compact = false }: { value: string; onChange: (value: string) => void; options?: readonly (readonly [string, string])[]; labelText?: string; className?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [opensUp, setOpensUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const label = options.find(([key]) => key === value)?.[1] ?? 'ทั้งหมด';
  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  return (
    <div
      ref={root}
      className={`relative max-w-full ${className}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus();
        }
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
          event.preventDefault();
          if (!open) { setOpen(true); return; }
          const buttons = Array.from(root.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
          const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
          const index = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
          buttons[index]?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={`${labelText}: ${label}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          const bounds = trigger.current?.getBoundingClientRect();
          setOpensUp(Boolean(compact && bounds && window.innerHeight - bounds.bottom < 240 && bounds.top > 240));
          setOpen(!open);
        }}
        className="w-full rounded-lg border border-slate-200 bg-white pl-3 pr-8 py-1.5 text-left text-[12px] sm:text-[13px] font-medium text-slate-700 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 cursor-pointer"
      >
        {label}
        <ChevronDown aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
      </button>
      {open && (
        <div id={id} role="listbox" aria-label={labelText} className={`absolute z-30 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg ${compact ? `left-0 w-[280px] max-w-full max-h-[216px] ${opensUp ? 'bottom-full mb-1' : 'top-full mt-1'}` : 'right-0 top-full mt-1.5 w-full max-w-[calc(100vw-4rem)] max-h-60'}`}>
          {options.map(([key, text]) => (
            <button
              key={key}
              type="button"
              role="option"
              aria-selected={value === key}
              tabIndex={-1}
              onClick={() => { onChange(key); setOpen(false); trigger.current?.focus(); }}
              className={`flex w-full items-center gap-1.5 rounded-md px-2 py-2 text-left text-[12px] leading-5 cursor-pointer hover:bg-blue-50 focus:bg-blue-50 focus:outline-none ${value === key ? 'font-semibold text-blue-600 bg-blue-50' : 'text-slate-700'}`}
            >
              <span className="w-4 shrink-0">{value === key && <Check aria-hidden="true" className="h-4 w-4" />}</span>
              {text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
