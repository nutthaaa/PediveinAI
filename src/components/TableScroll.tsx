import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState, type HTMLAttributes } from 'react';
import { ArrowLeftRight } from 'lucide-react';

/** Keep every column available without stretching the surrounding page. */
export const TableScroll = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function TableScroll(
  { children, className = '', ...props }, forwardedRef,
) {
  const container = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  useImperativeHandle(forwardedRef, () => container.current!, []);
  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return;
    const update = () => setOverflows(element.scrollWidth > element.clientWidth + 1);
    const observer = new ResizeObserver(update);
    observer.observe(element);
    const table = element.querySelector('table');
    if (table) observer.observe(table);
    update();
    return () => observer.disconnect();
  }, [children]);
  return (
    <div className="min-w-0 max-w-full">
      {overflows && (
        <p className="flex items-center gap-1.5 px-3 py-2 text-[11px] text-slate-500" aria-hidden="true">
          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
          เลื่อนซ้าย–ขวาเพื่อดูข้อมูลครบทุกคอลัมน์
        </p>
      )}
      <div
        ref={container}
        role="region"
        aria-label="ตารางข้อมูล เลื่อนแนวนอนเพื่อดูคอลัมน์เพิ่มเติม"
        tabIndex={overflows ? 0 : undefined}
        {...props}
        className={`overflow-x-auto min-w-0 max-w-full ${className}`}
      >
        {children}
      </div>
    </div>
  );
});
