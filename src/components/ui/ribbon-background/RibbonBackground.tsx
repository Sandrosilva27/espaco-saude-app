"use client";

import React, { useMemo } from "react";
import { cn } from "@/lib/utils";
import { ShaderToy, type ShaderUniforms } from "@/components/ui/shader-toy";

export interface RibbonBackgroundProps {
  className?: string;
  colors?: string[];
  backgroundColor?: string;
  transparent?: boolean;
  enableShadows?: boolean;
  angle?: number;
  offsetX?: number;
  offsetY?: number;
  speed?: number;
  /** Fator de largura das faixas (padrão 1; valores menores deixam as faixas mais finas). */
  ribbonScale?: number;
}

const DEFAULT_COLORS = ["#355070", "#6d597a", "#b56576", "#e56b6f", "#eaac8b"];

function toRgb(color: string): [number, number, number] {
  const trimmed = color.trim();
  const value = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;
  const normalized =
    value.length === 3
      ? value
          .split("")
          .map((character) => character.repeat(2))
          .join("")
      : value;
  const parsed = Number.parseInt(normalized, 16);

  if (normalized.length !== 6 || Number.isNaN(parsed)) return [0, 0, 0];

  return [
    ((parsed >> 16) & 255) / 255,
    ((parsed >> 8) & 255) / 255,
    (parsed & 255) / 255,
  ];
}

const RIBBON_SHADER_CODE = `
uniform vec3 uRibbonColor0;
uniform vec3 uRibbonColor1;
uniform vec3 uRibbonColor2;
uniform vec3 uRibbonColor3;
uniform vec3 uRibbonColor4;
uniform vec3 uBackgroundColor;
uniform float uTransparent;
uniform float uEnableShadows;
uniform float uAngle;
uniform vec2 uOffset;
uniform float uRibbonScale;

vec3 ribbonColor(int index) {
  if (index == 0) return uRibbonColor0;
  if (index == 1) return uRibbonColor1;
  if (index == 2) return uRibbonColor2;
  if (index == 3) return uRibbonColor3;
  return uRibbonColor4;
}

void mainImage(out vec4 outputColor, in vec2 fragmentCoordinate) {
  float aspect = iResolution.x / iResolution.y;
  float isPortrait = step(aspect, 1.0);

  // Em telas mobile (verticais), normaliza pela largura para evitar faixas gigantes
  float unit = mix(iResolution.y, iResolution.x * 1.35, isPortrait);
  vec2 centered = (fragmentCoordinate - 0.5 * iResolution.xy) / unit;
  vec2 center = vec2(0.5 * (iResolution.x / unit), 0.5);
  vec2 uv = centered + center;

  uv += vec2(-uOffset.x * (iResolution.x / unit), uOffset.y);

  float sine = sin(uAngle);
  float cosine = cos(uAngle);
  uv = mat2(cosine, -sine, sine, cosine) * (uv - center) + center;

  float time = iTime * 0.25;
  vec3 color = uTransparent > 0.5 ? vec3(0.0) : uBackgroundColor;
  float alpha = 1.0 - uTransparent;

  // Faixas mais delicadas em mobile para manter proporcao elegante
  float responsiveWidthScale = mix(1.0, 0.62, isPortrait) * uRibbonScale;
  float waveFreqX = mix(1.0, 1.65, isPortrait);

  for (int index = 0; index < 5; index++) {
    float ribbonIndex = float(index);
    float depth = (5.0 - ribbonIndex) / 5.0;
    float line = 0.5
      + 0.28 * sin(3.0 * time + 2.0 * uv.x * waveFreqX + 0.3 * ribbonIndex)
      * sin(2.0 * time + uv.x * waveFreqX);
    float width = 1.4 * responsiveWidthScale * (
      0.14
      + 0.12 * sin(1.5 * time + sin(0.5 * time) * 1.5 * uv.x * waveFreqX + ribbonIndex)
      * sin(0.5 * time + 0.5 * uv.x * waveFreqX)
    );
    float spacing = 0.3 * mix(1.0, 0.72, isPortrait) * sin(time + 2.0 * uv.x * waveFreqX) * depth;
    float distanceToRibbon = abs(uv.y - line + spacing) - width * depth * 0.5;

    if (distanceToRibbon > 0.0) {
      if (uEnableShadows > 0.5) {
        float shadowDrop = 20.0 / (abs(spacing) + 0.1);
        color *= vec3(mix(0.75, 1.0, 1.0 - exp(-shadowDrop * distanceToRibbon)));
      }
    } else {
      color = ribbonColor(index);
      alpha = 1.0;
    }
  }

  outputColor = vec4(color, alpha);
}
`;

/**
 * Port nativo para React/Next.js do Inspira UI RibbonBackground
 * com proporção responsiva para desktop e mobile.
 */
export function RibbonBackground({
  className,
  colors = DEFAULT_COLORS,
  backgroundColor = "#282828",
  transparent = false,
  enableShadows = true,
  angle = 0,
  offsetX = 0,
  offsetY = 0,
  speed = 1,
  ribbonScale = 1,
}: RibbonBackgroundProps) {
  const uniforms = useMemo<ShaderUniforms>(() => {
    const resolved = DEFAULT_COLORS.map((fallback, index) =>
      toRgb(colors[index] ?? fallback)
    );

    return {
      uRibbonColor0: resolved[0],
      uRibbonColor1: resolved[1],
      uRibbonColor2: resolved[2],
      uRibbonColor3: resolved[3],
      uRibbonColor4: resolved[4],
      uBackgroundColor: toRgb(backgroundColor),
      uTransparent: transparent ? 1 : 0,
      uEnableShadows: enableShadows ? 1 : 0,
      uAngle: (angle * Math.PI) / 180,
      uOffset: [offsetX, offsetY],
      uRibbonScale: ribbonScale,
    };
  }, [
    colors,
    backgroundColor,
    transparent,
    enableShadows,
    angle,
    offsetX,
    offsetY,
    ribbonScale,
  ]);

  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <ShaderToy shaderCode={RIBBON_SHADER_CODE} uniforms={uniforms} speed={speed} />
    </div>
  );
}
