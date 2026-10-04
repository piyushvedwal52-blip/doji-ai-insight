import { useEffect, useState } from "react";

type SafeRemoteImageProps = {
  src?: string | undefined;
  alt: string;
  className?: string;
};

function safeHttpUrl(value?: string): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null;
  } catch {
    return null;
  }
}

/** Renders nothing until a remote image loads, then disappears on any later error. */
export function SafeRemoteImage({ src, alt, className }: SafeRemoteImageProps) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  useEffect(() => {
    const url = safeHttpUrl(src);
    setLoadedSrc(null);
    if (!url) return;

    let active = true;
    let loaded = false;
    let timeout = 0;
    let image: HTMLImageElement | null = null;
    try {
      image = new Image();
      image.referrerPolicy = "no-referrer";
      image.onload = () => {
        loaded = true;
        // The image rendered: drop the safety timer so it can never clear it later.
        if (timeout) window.clearTimeout(timeout);
        if (active) setLoadedSrc(url);
      };
      image.onerror = () => {
        if (active) setLoadedSrc(null);
      };
      image.src = url;
    } catch {
      setLoadedSrc(null);
    }

    // Only guards images that never finish loading; a loaded image is never cleared.
    if (!loaded) {
      timeout = window.setTimeout(() => {
        if (active) setLoadedSrc(null);
        if (image) image.src = "";
      }, 8_000);
    }

    return () => {
      active = false;
      window.clearTimeout(timeout);
      if (image) {
        image.onload = null;
        image.onerror = null;
      }
    };
  }, [src]);

  if (!loadedSrc) return null;
  return (
    <img
      src={loadedSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        try {
          setLoadedSrc(null);
        } catch {
          // Image failures are intentionally silent.
        }
      }}
    />
  );
}

export function GoogleGIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.4-.18-2.06H12v3.9h5.38a4.6 4.6 0 0 1-2 3.02v2.53h3.24c1.9-1.75 2.98-4.33 2.98-7.39Z" />
      <path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.62-2.38l-3.24-2.53c-.9.6-2.05.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.04v2.61A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.39 13.92A6.02 6.02 0 0 1 6.08 12c0-.67.11-1.32.31-1.92V7.47H3.04A10 10 0 0 0 2 12c0 1.61.38 3.14 1.04 4.53l3.35-2.61Z" />
      <path fill="#EA4335" d="M12 5.95c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.96 5.47l3.35 2.61C7.18 7.71 9.39 5.95 12 5.95Z" />
    </svg>
  );
}