"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Script from "next/script";

type TurnstileWidgetId = string;

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: "login" | "signup";
      theme?: "light" | "dark" | "auto";
      language?: string;
      size?: "normal" | "flexible" | "compact";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    }
  ) => TurnstileWidgetId;
  reset: (widgetId: TurnstileWidgetId) => void;
  remove: (widgetId: TurnstileWidgetId) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface TurnstileWidgetProps {
  siteKey: string;
  action: "login" | "signup";
  resetKey: number;
  onToken: (token: string) => void;
}

export function TurnstileWidget({
  siteKey,
  action,
  resetKey,
  onToken,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<TurnstileWidgetId | null>(null);
  const onTokenRef = useRef(onToken);
  const [scriptLoaded, setScriptLoaded] = useState(
    () => typeof window !== "undefined" && Boolean(window.turnstile)
  );

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  const mountWidget = useCallback(() => {
    if (
      !scriptLoaded ||
      !containerRef.current ||
      !window.turnstile ||
      !siteKey
    ) {
      return;
    }

    if (widgetIdRef.current !== null) {
      try {
        window.turnstile.remove(widgetIdRef.current);
      } catch {
        // ignore cleanup race
      }
      widgetIdRef.current = null;
    }

    onTokenRef.current("");

    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      action,
      theme: "light",
      language: "pt-BR",
      size: "flexible",
      callback: (token: string) => onTokenRef.current(token),
      "expired-callback": () => onTokenRef.current(""),
      "error-callback": () => onTokenRef.current(""),
    });
  }, [scriptLoaded, siteKey, action]);

  useEffect(() => {
    mountWidget();

    return () => {
      if (widgetIdRef.current !== null && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore cleanup race
        }
        widgetIdRef.current = null;
      }
    };
  }, [mountWidget]);

  useEffect(() => {
    if (resetKey === 0) return;
    if (widgetIdRef.current !== null && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // ignore reset race
      }
    }
    onTokenRef.current("");
  }, [resetKey]);

  if (!siteKey) return null;

  return (
    <div className="min-h-[65px] w-full">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setScriptLoaded(true)}
      />
      <div ref={containerRef} className="w-full" />
    </div>
  );
}
