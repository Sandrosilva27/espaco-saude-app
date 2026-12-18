"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface InteractiveHoverButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  text?: string;
  dotClassName?: string;
  hoverContentClassName?: string;
}

/**
 * Port nativo para React/Next.js do Inspira UI InteractiveHoverButton
 * (https://registry.inspira-ui.com/interactive-hover-button.json),
 * calibrado com easing MD3 Standard e resposta tátil de clique.
 */
export const InteractiveHoverButton = React.forwardRef<
  HTMLButtonElement,
  InteractiveHoverButtonProps
>(function InteractiveHoverButton(
  {
    text = "Button",
    className,
    dotClassName,
    hoverContentClassName,
    type = "button",
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "group relative isolate inline-flex w-auto cursor-pointer items-center justify-center overflow-hidden rounded-full border border-white/20 bg-white/10 px-4 py-2 text-center text-xs font-semibold text-white transition-[transform,box-shadow,border-color] duration-200 ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070d1c] sm:px-5 sm:py-2.5",
        className
      )}
      {...props}
    >
      {/* Estado inicial: ponto expansível + label */}
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={cn(
            "size-2 shrink-0 scale-100 rounded-full bg-sky-400 transition-transform duration-300 ease-[cubic-bezier(0.2,0,0,1)] will-change-transform group-hover:scale-[100.8] group-focus-visible:scale-[100.8]",
            dotClassName
          )}
        />
        <span className="inline-block whitespace-nowrap transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.2,0,0,1)] group-hover:translate-x-12 group-hover:opacity-0 group-focus-visible:translate-x-12 group-focus-visible:opacity-0">
          {text}
        </span>
      </div>

      {/* Estado hover/focus: label deslizante + seta */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 z-10 flex size-full translate-x-12 items-center justify-center gap-1.5 text-slate-950 opacity-0 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.2,0,0,1)] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100",
          hoverContentClassName
        )}
      >
        <span className="whitespace-nowrap">{text}</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.05,0.7,0.1,1)] group-hover:translate-x-0.5"
        >
          <path d="M5 12h14" />
          <path d="m12 5 7 7-7 7" />
        </svg>
      </div>
    </button>
  );
});
