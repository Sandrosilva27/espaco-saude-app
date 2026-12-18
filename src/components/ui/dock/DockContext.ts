"use client";

import { createContext } from "react";
import type { MotionValue } from "framer-motion";

export type DataOrientation = "vertical" | "horizontal";
export type Direction = "top" | "middle" | "bottom";

export interface DockContextValue {
  mouseX: MotionValue<number>;
  mouseY: MotionValue<number>;
  magnification: number;
  distance: number;
  baseSize: number;
  orientation: DataOrientation;
}

export const DockContext = createContext<DockContextValue | null>(null);
