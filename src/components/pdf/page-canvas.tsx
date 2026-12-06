"use client";

import { useEffect, useRef, useState } from "react";
import { drawPage, openView, type ViewDoc } from "@/lib/pdf-view";
import { useT } from "@/lib/i18n/client";

/** Opens a file with pdf.js for display. Closes it when the file changes or the tool closes. */
export function usePdfView(file: File | null) {
  const [view, setView] = useState<{ file: File; doc: ViewDoc } | null>(null);
  const [failed, setFailed] = useState<File | null>(null);
  useEffect(() => {
    if (!file) return;
    let alive = true;
    let opened: ViewDoc | null = null;
    file.arrayBuffer().then(openView).then(
      (d) => {
        opened = d;
        if (alive) setView({ file, doc: d });
        else void d.destroy();
      },
      () => alive && setFailed(file),
    );
    return () => {
      alive = false;
      if (opened) void opened.destroy();
    };
  }, [file]);
  return { view: view && view.file === file ? view.doc : null, failed: !!file && failed === file };
}

/**
 * One page drawn at a given width. It waits until it scrolls near the screen,
 * so a 300-page file doesn't draw 300 pages at once.
 */
export function PageCanvas({ view, index, width, className }: { view: ViewDoc; index: number; width: number; className?: string }) {
  const tr = useT();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // Without IntersectionObserver (very old browsers), draw straight away.
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  const [drawn, setDrawn] = useState(false);
  const size = view.sizes[index];
  const height = (width * size.height) / size.width;

  useEffect(() => {
    const el = box.current;
    if (!el || near) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near || !canvas.current || width < 8) return;
    // Wait for the width to settle while the window is being resized.
    let cancel = () => {};
    const t = setTimeout(() => {
      cancel = drawPage(view.doc, index, canvas.current!, width, () => setDrawn(true));
    }, 60);
    return () => {
      clearTimeout(t);
      cancel();
    };
  }, [near, view, index, width]);

  return (
    <div ref={box} className={className} style={{ width, height }}>
      <canvas ref={canvas} role="img" aria-label={tr("Page {n}", { n: index + 1 })} className="block size-full bg-paper" />
      {!drawn && <span className="sr-only">{tr("Drawing the page…")}</span>}
    </div>
  );
}

/** Width of an element, kept up to date as it resizes. Use the returned callback as its ref. */
export function useWidth<T extends HTMLElement>() {
  const [el, setEl] = useState<T | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!el) return;
    // A ResizeObserver reports the starting size too, right after observe().
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, width] as const;
}
