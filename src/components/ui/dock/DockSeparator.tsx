"use client";

import React, { useContext } from "react";
import { cn } from "@/lib/utils";
import { DockContext } from "./DockContext";

export function DockSeparator({ className }: { className?: string }) {
  const ctx = useContext(DockContext);
  const isVertical = ctx?.orientation === "vertical";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative block shrink-0 bg-white/[0.09]",
        isVertical ? "h-px w-4/5" : "h-6 w-px",
        className
      )}
    />
  );
}
