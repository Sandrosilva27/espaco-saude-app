"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface ShimmerButtonProps {
  shimmerColor?: string;
  shimmerSize?: string;
  borderRadius?: string;
  shimmerDuration?: string;
  background?: string;
  className?: string;
  children: React.ReactNode;
  href?: string;
  target?: string;
  rel?: string;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  ariaLabel?: string;
}

/**
 * Port nativo para React/Next.js do Inspira UI ShimmerButton
 * (https://registry.inspira-ui.com/shimmer-button.json).
 */
export function ShimmerButton({
  shimmerColor = "#ffffff",
  shimmerSize = "0.08em",
  borderRadius = "100px",
  shimmerDuration = "3s",
  background = "rgba(4, 18, 38, 1)",
  className,
  children,
  href,
  target,
  rel,
  onClick,
  type = "button",
  ariaLabel,
}: ShimmerButtonProps) {
  const customStyle = {
    "--spread": "90deg",
    "--shimmer-color": shimmerColor,
    "--radius": borderRadius,
    "--speed": shimmerDuration,
    "--cut": shimmerSize,
    "--bg": background,
  } as React.CSSProperties;

  const baseClassName = cn(
    "group relative z-0 inline-flex transform-gpu cursor-pointer items-center justify-center gap-2 overflow-hidden whitespace-nowrap border border-white/15 px-5 py-2.5 text-xs font-bold text-white transition-transform duration-300 ease-in-out [background:var(--bg)] [border-radius:var(--radius)] hover:scale-[1.02] active:translate-y-px active:scale-[0.98]",
    className
  );

  const innerContent = (
    <>
      {/* Animated shimmer spark layer */}
      <div
        aria-hidden="true"
        className="@container-[size] pointer-events-none absolute inset-0 -z-30 overflow-visible blur-[2px]"
      >
        <div className="animate-shimmer-btn-shimmer-slide absolute inset-0 aspect-square h-[100cqh] rounded-none">
          <div className="animate-shimmer-btn-spin-around absolute -inset-full w-auto rotate-0 [background:conic-gradient(from_calc(270deg-(var(--spread)*0.5)),transparent_0,var(--shimmer-color)_var(--spread),transparent_var(--spread))]" />
        </div>
      </div>

      {/* Button content */}
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>

      {/* Subtle inner glass highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transform-gpu [border-radius:var(--radius)] shadow-[inset_0_-8px_10px_#ffffff1f] transition-all duration-300 ease-in-out group-hover:shadow-[inset_0_-6px_10px_#ffffff3f] group-active:shadow-[inset_0_-10px_10px_#ffffff3f]"
      />

      {/* Inner backdrop cutout leaving only the shimmering border rim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[var(--cut)] -z-20 [background:var(--bg)] [border-radius:var(--radius)]"
      />
    </>
  );

  if (href) {
    return (
      <a
        href={href}
        target={target}
        rel={rel}
        aria-label={ariaLabel}
        style={customStyle}
        className={baseClassName}
      >
        {innerContent}
      </a>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      aria-label={ariaLabel}
      style={customStyle}
      className={baseClassName}
    >
      {innerContent}
    </button>
  );
}
