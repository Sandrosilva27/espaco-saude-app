"use client";

import React, { useMemo } from "react";
import { useMotionValue } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  DockContext,
  type DataOrientation,
  type Direction,
} from "./DockContext";

export interface DockProps extends React.HTMLAttributes<HTMLDivElement> {
  magnification?: number;
  distance?: number;
  baseSize?: number;
  direction?: Direction;
  orientation?: DataOrientation;
  children: React.ReactNode;
}

/**
 * Port otimizado para React/Next.js + Framer Motion do Inspira UI Dock
 * usando exclusivamente transformações GPU (scale + translateY) sem reflow de layout.
 */
export function Dock({
  magnification = 46,
  distance = 110,
  baseSize = 40,
  direction = "middle",
  orientation = "horizontal",
  className,
  children,
  onMouseMove,
  onMouseLeave,
  ...rest
}: DockProps) {
  const mouseX = useMotionValue(Infinity);
  const mouseY = useMotionValue(Infinity);

  const value = useMemo(
    () => ({
      mouseX,
      mouseY,
      magnification,
      distance,
      baseSize,
      orientation,
    }),
    [mouseX, mouseY, magnification, distance, baseSize, orientation]
  );

  const directionClass =
    direction === "top"
      ? "items-start"
      : direction === "bottom"
      ? "items-end"
      : "items-center";

  return (
    <DockContext.Provider value={value}>
      <div
        onMouseMove={(e) => {
          mouseX.set(e.clientX);
          mouseY.set(e.clientY);
          onMouseMove?.(e);
        }}
        onMouseLeave={(e) => {
          mouseX.set(Infinity);
          mouseY.set(Infinity);
          onMouseLeave?.(e);
        }}
        className={cn(
          "mx-auto flex h-[64px] w-max gap-3 rounded-[22px] border border-white/[0.07] bg-[#051023] px-3.5 py-2.5 shadow-[inset_0_2px_8px_rgba(0,0,0,0.5)]",
          orientation === "vertical" && "h-max w-[64px] flex-col",
          directionClass,
          className
        )}
        {...rest}
      >
        {children}
      </div>
    </DockContext.Provider>
  );
}
