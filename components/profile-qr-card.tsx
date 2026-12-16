"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download } from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";

interface ProfileQrCardProps {
  url: string;
  handle: string;
  accentColor?: string;
  compact?: boolean;
}

export function ProfileQrCard({
  url,
  handle,
  accentColor = "#0A0A0A",
  compact = false,
}: ProfileQrCardProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, {
      errorCorrectionLevel: "H",
      width: 512,
      margin: 2,
      color: {
        dark: "#0A0A0A",
        light: "#FFFFFF",
      },
    })
      .then((generated) => {
        if (active) setDataUrl(generated);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [url]);

  async function handleDownloadPng() {
    if (!dataUrl) return;
    // Composite QR + centered Chads mark onto a crisp 600x600 canvas for download
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 600;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, 600, 600);

    const qrImg = new Image();
    qrImg.src = dataUrl;
    await new Promise((resolve) => {
      qrImg.onload = resolve;
      qrImg.onerror = resolve;
    });
    ctx.drawImage(qrImg, 24, 24, 552, 552);

    // Draw clean white badge + Chads mark in the center (safe under H error correction)
    const badgeSize = 112;
    const bx = (600 - badgeSize) / 2;
    const by = (600 - badgeSize) / 2;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(bx, by, badgeSize, badgeSize, 18);
    ctx.fill();

    const markImg = new Image();
    markImg.src = "/chads-mark.png";
    await new Promise((resolve) => {
      markImg.onload = resolve;
      markImg.onerror = resolve;
    });
    if (markImg.naturalWidth > 0) {
      ctx.drawImage(markImg, bx + 12, by + 12, badgeSize - 24, badgeSize - 24);
    }

    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `chads-qr-${handle || "perfil"}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative flex items-center justify-center rounded-2xl border border-polaris-border bg-white p-3 shadow-sm ${
          compact ? "h-48 w-48" : "h-56 w-56"
        }`}
      >
        {dataUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={dataUrl}
              alt={`Código QR de ${handle}`}
              className="h-full w-full object-contain"
            />
            <div className="pointer-events-none absolute flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1 shadow-sm ring-1 ring-polaris-border">
              <ChadsLogo variant="mark" size="md" tone="badge" />
            </div>
          </>
        ) : (
          <div className="h-full w-full animate-pulse rounded-xl bg-polaris-canvas" />
        )}
      </div>

      <p className="mt-2.5 max-w-full truncate font-mono text-[11px] text-polaris-muted">
        {url.replace(/^https?:\/\//, "")}
      </p>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={!dataUrl}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{ backgroundColor: accentColor }}
        >
          <Download className="h-3.5 w-3.5" />
          Descargar PNG
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-polaris-borderStrong bg-white px-3 py-1.5 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-polaris-successInk" />
              Copiado
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-polaris-muted" />
              Copiar link
            </>
          )}
        </button>
      </div>
    </div>
  );
}
