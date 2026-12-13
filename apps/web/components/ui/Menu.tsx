'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Dropdown.
 *
 * The native <select> renders as the operating system's control — a grey box in
 * the middle of a glass interface. This is the same behaviour with the app's own
 * look: pill button, glass list, outside-click and Escape to close.
 */
export function Menu<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = options.find((option) => option.value === value) ?? options[0];

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((state) => !state)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-rim bg-black/30 px-3.5 py-2 text-[10.5px] font-medium text-cloud/85 transition-colors hover:border-sunshine/40"
      >
        {current?.label}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
          className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div
          role="listbox"
          className="absolute right-0 top-11 z-40 w-[176px] overflow-hidden rounded-xl border border-rim bg-[#0B0F19] p-1 shadow-[0_24px_50px_-24px_rgba(0,0,0,0.9)]"
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11px] ${
                option.value === value
                  ? 'bg-sunshine/15 text-cloud'
                  : 'text-cloud/75 hover:bg-white/[0.06]'
              }`}
            >
              {option.label}
              {option.value === value ? <span className="text-sunshine">✓</span> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
