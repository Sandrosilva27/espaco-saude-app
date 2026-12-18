"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type ShaderUniformValue =
  | number
  | [number, number]
  | [number, number, number]
  | [number, number, number, number];

export type ShaderUniforms = Record<string, ShaderUniformValue>;

export interface ShaderToyProps {
  shaderCode: string;
  uniforms?: ShaderUniforms;
  speed?: number;
  className?: string;
}

const VERTEX_SHADER_SOURCE = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

function buildFragmentShader(userCode: string): string {
  return `
precision mediump float;
uniform vec3 iResolution;
uniform float iTime;

${userCode}

void main() {
  vec4 fragColor = vec4(0.0);
  mainImage(fragColor, gl_FragCoord.xy);
  gl_FragColor = fragColor;
}
`;
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error("ShaderToy compile error:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function ShaderToy({
  shaderCode,
  uniforms = {},
  speed = 1,
  className,
}: ShaderToyProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const uniformsRef = useRef<ShaderUniforms>(uniforms);
  const speedRef = useRef<number>(speed);

  uniformsRef.current = uniforms;
  speedRef.current = speed;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    if (!gl) return;

    const vertShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fragShader = compileShader(
      gl,
      gl.FRAGMENT_SHADER,
      buildFragmentShader(shaderCode)
    );
    if (!vertShader || !fragShader) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vertShader);
    gl.attachShader(program, fragShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("ShaderToy link error:", gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return;
    }

    gl.useProgram(program);

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPosition = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

    const iResolutionLoc = gl.getUniformLocation(program, "iResolution");
    const iTimeLoc = gl.getUniformLocation(program, "iTime");
    const uniformLocations = new Map<string, WebGLUniformLocation | null>();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      // Limita DPR em 1.0 para faixas suaves em 60fps sem sobrecarregar a GPU
      const dpr = 1;
      const width = Math.max(1, Math.floor(parent.clientWidth * dpr));
      const height = Math.max(1, Math.floor(parent.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let rafId = 0;
    let isVisible = true;
    let elapsed = 0;
    let lastTimestamp = performance.now();

    const drawFrame = (timeSeconds: number) => {
      gl.useProgram(program);
      if (iResolutionLoc) {
        gl.uniform3f(iResolutionLoc, canvas.width, canvas.height, 1.0);
      }
      if (iTimeLoc) {
        gl.uniform1f(iTimeLoc, timeSeconds);
      }

      const currentUniforms = uniformsRef.current;
      for (const [key, val] of Object.entries(currentUniforms)) {
        let loc = uniformLocations.get(key);
        if (loc === undefined) {
          loc = gl.getUniformLocation(program, key);
          uniformLocations.set(key, loc);
        }
        if (!loc) continue;
        if (typeof val === "number") {
          gl.uniform1f(loc, val);
        } else if (val.length === 2) {
          gl.uniform2f(loc, val[0], val[1]);
        } else if (val.length === 3) {
          gl.uniform3f(loc, val[0], val[1], val[2]);
        } else if (val.length === 4) {
          gl.uniform4f(loc, val[0], val[1], val[2], val[3]);
        }
      }

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const render = (now: number) => {
      if (!isVisible || document.hidden) {
        rafId = 0;
        return;
      }

      const delta = Math.min((now - lastTimestamp) / 1000, 0.1);
      lastTimestamp = now;
      elapsed += delta * speedRef.current;

      drawFrame(prefersReducedMotion ? 4.2 : elapsed);

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    const startLoop = () => {
      if (prefersReducedMotion) {
        drawFrame(4.2);
        return;
      }
      if (!rafId && isVisible && !document.hidden) {
        lastTimestamp = performance.now();
        rafId = window.requestAnimationFrame(render);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    // Pausa automaticamente a GPU quando o hero sai da tela
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible) startLoop();
        else stopLoop();
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(canvas);

    const onVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    startLoop();

    return () => {
      stopLoop();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      resizeObserver.disconnect();
      gl.deleteBuffer(positionBuffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertShader);
      gl.deleteShader(fragShader);
    };
  }, [shaderCode]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("block h-full w-full", className)}
    />
  );
}
