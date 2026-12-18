"use client";

import { createContext } from "react";
import type { MotionValue } from "framer-motion";

export interface CardStackContextValue {
  progress: MotionValue<number>;
  scaleMultiplier: number;
  totalCards: number;
}

export const CardStackContext = createContext<CardStackContextValue | null>(null);
