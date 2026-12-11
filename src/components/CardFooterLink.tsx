import type { ButtonHTMLAttributes } from 'react';
import { ChevronRight } from 'lucide-react';

export function CardFooterLink({ children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      data-card-footer-link=""
      className={`ml-auto inline-flex shrink-0 self-end items-center justify-end gap-1 whitespace-nowrap text-[12px] font-semibold leading-5 text-[#1E58E6] hover:underline cursor-pointer ${className}`}
    >
      {children}
      <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
    </button>
  );
}
