"use client";

import React, { useContext, useEffect, useRef } from "react";
import { motion, useSpring, useTransform } from "framer-motion";
import { cn } from "@/lib/utils";
import { DockContext } from "./DockContext";

export interface DockIconProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  onMouseEnter?: () => void;
  ariaLabel?: string;
  active?: boolean;
}

export function DockIcon({
  children,
  className,
  onClick,
  onMouseEnter,
  ariaLabel,
  active = false,
}: DockIconProps) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const centerRef = useRef<number>(0);
  const ctx = useContext(DockContext);

  if (!ctx) {
    throw new Error("DockIcon must be used within <Dock>");
  }

  const isVertical = ctx.orientation === "vertical";
  const mouseCoord = isVertical ? ctx.mouseY : ctx.mouseX;

  // Cacheia o centro do ícone fora do loop de mousemove (evita layout thrashing)
  useEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      const bounds = el.getBoundingClientRect();
      centerRef.current = isVertical
        ? bounds.top + bounds.height / 2
        : bounds.left + bounds.width / 2;
    };

    measure();
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("scroll", measure, { passive: true });
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
    };
  }, [isVertical]);

  const maxScale = ctx.magnification / ctx.baseSize;

  const distanceCalc = useTransform(mouseCoord, (val) => {
    if (!Number.isFinite(val)) return Infinity;
    return val - centerRef.current;
  });

  // 100% GPU-composited (scale + translateY) — zero reflow de width/height
  const rawScale = useTransform(
    distanceCalc,
    [-ctx.distance, 0, ctx.distance],
    [1, maxScale, 1]
  );

  const rawY = useTransform(
    distanceCalc,
    [-ctx.distance, 0, ctx.distance],
    [0, -2, 0]
  );

  const scale = useSpring(rawScale, {
    mass: 0.2,
    stiffness: 360,
    damping: 28,
  });

  const y = useSpring(rawY, {
    mass: 0.2,
    stiffness: 360,
    damping: 28,
  });

  return (
    <motion.button
      ref={ref}
      type="button"
      aria-label={ariaLabel}
      aria-pressed={active}
      onClick={onClick}
      onMouseEnter={() => {
        const el = ref.current;
        if (el) {
          const bounds = el.getBoundingClientRect();
          centerRef.current = isVertical
            ? bounds.top + bounds.height / 2
            : bounds.left + bounds.width / 2;
        }
        onMouseEnter?.();
      }}
      whileTap={{ scale: 0.94 }}
      style={{
        width: ctx.baseSize,
        height: ctx.baseSize,
        scale,
        y,
      }}
      className={cn(
        "relative flex aspect-square shrink-0 origin-center cursor-pointer items-center justify-center overflow-hidden rounded-[13px] will-change-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400",
        className
      )}
    >
      {children}
    </motion.button>
  );
}
