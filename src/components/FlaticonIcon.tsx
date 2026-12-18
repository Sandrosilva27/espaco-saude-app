import React from "react";

export type FlaticonVariant = "sr" | "rr";

export type FlaticonIconName =
  | "home"
  | "house-chimney-heart"
  | "eye"
  | "eye-crossed"
  | "shield-check"
  | "user"
  | "users"
  | "doctor"
  | "user-md"
  | "apps"
  | "dashboard"
  | "calendar"
  | "calendar-clock"
  | "calendar-check"
  | "calendar-plus"
  | "calendar-heart"
  | "calendar-lines"
  | "list-timeline"
  | "bell"
  | "bell-ring"
  | "clock"
  | "check"
  | "check-circle"
  | "check-double"
  | "arrow-right"
  | "arrow-small-right"
  | "arrow-left"
  | "arrow-up-right"
  | "lock"
  | "envelope"
  | "phone-call"
  | "id-badge"
  | "credit-card"
  | "building"
  | "hospital"
  | "stethoscope"
  | "pulse"
  | "heart"
  | "bookmark"
  | "comment-alt"
  | "comment-medical"
  | "paper-plane"
  | "marker"
  | "rotate-right"
  | "refresh"
  | "sparkles"
  | "star"
  | "document"
  | "file-medical"
  | "file-medical-alt"
  | "clipboard"
  | "clipboard-user"
  | "edit"
  | "disk"
  | "download"
  | "search"
  | "cross"
  | "cross-small"
  | "cookie"
  | "exclamation"
  | "info"
  | "syringe"
  | "capsules";

interface FlaticonIconProps {
  name: FlaticonIconName;
  variant?: FlaticonVariant;
  className?: string;
}

/**
 * Componente oficial Flaticon UIcons (@flaticon/flaticon-uicons)
 * - variant="sr": Solid Rounded (fi-sr-*) — preenchido e marcante (padrão)
 * - variant="rr": Regular Rounded (fi-rr-*) — contorno arredondado para estados inativos
 */
export function FlaticonIcon({
  name,
  variant = "sr",
  className = "text-base",
}: FlaticonIconProps) {
  return (
    <i
      aria-hidden="true"
      className={`fi fi-${variant}-${name} inline-flex shrink-0 items-center justify-center leading-none ${className}`}
    />
  );
}
