"use client";

import React, { useContext } from "react";
import { motion, useTransform } from "framer-motion";
import { cn } from "@/lib/utils";
import { CardStackContext } from "./CardStackContext";

export interface CardStackItemProps extends React.HTMLAttributes<HTMLDivElement> {
  index: number;
  topPosition?: string;
  children: React.ReactNode;
}

export function CardStackItem({
  index,
  topPosition,
  className,
  children,
  ...rest
}: CardStackItemProps) {
  const context = useContext(CardStackContext);

  if (!context) {
    throw new Error("CardStackItem must be used within <CardStack>");
  }

  const totalCards = Math.max(context.totalCards, 1);
  const scaleTo = 1 - (totalCards - index) * context.scaleMultiplier;
  const scale = useTransform(context.progress, [index / totalCards, 1], [1, scaleTo]);
  const top = topPosition ?? "96px";

  return (
    <div
      style={{ top, zIndex: index + 1 }}
      className={cn("sticky", className)}
      {...rest}
    >
      <motion.div
        style={context.scaleMultiplier === 0 ? undefined : { scale }}
        className="relative origin-top will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}
