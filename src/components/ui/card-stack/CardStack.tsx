"use client";

import React, { useMemo, useRef } from "react";
import { useScroll, type UseScrollOptions } from "framer-motion";
import { cn } from "@/lib/utils";
import { CardStackContext } from "./CardStackContext";

export interface CardStackProps extends React.HTMLAttributes<HTMLDivElement> {
  totalCards: number;
  scaleMultiplier?: number;
  scrollOptions?: Omit<UseScrollOptions, "target">;
  children: React.ReactNode;
}

/**
 * Port nativo para React/Next.js + Framer Motion do componente
 * Inspira UI CardStack (https://registry.inspira-ui.com/card-stack.json).
 */
export function CardStack({
  totalCards,
  scaleMultiplier = 0.03,
  scrollOptions,
  className,
  children,
  ...rest
}: CardStackProps) {
  const targetRef = useRef<HTMLDivElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ["start start", "end end"],
    ...scrollOptions,
  });

  const value = useMemo(
    () => ({
      progress: scrollYProgress,
      scaleMultiplier,
      totalCards: Math.max(totalCards, 1),
    }),
    [scrollYProgress, scaleMultiplier, totalCards]
  );

  return (
    <CardStackContext.Provider value={value}>
      <div ref={targetRef} className={cn("relative", className)} {...rest}>
        {children}
      </div>
    </CardStackContext.Provider>
  );
}
