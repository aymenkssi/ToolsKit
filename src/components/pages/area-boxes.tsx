"use client";

import clsx from "clsx";
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { clampArea, MIN_AREA, type Area } from "@/lib/areas";
import { useT } from "@/lib/i18n/client";

const uid = () => Math.random().toString(36).slice(2, 10);

type Drag = { kind: "new" | "move" | "resize"; id: string; x0: number; y0: number; start: Area; created: boolean };

/**
 * Rectangles over a picture: drag on the picture to draw one, drag a box to move it, its corner to
 * resize it. With the keyboard: arrows move the focused box, Shift + arrows resize it, Delete removes it.
 * Sits inside a `relative` container the size of the picture.
 */
export function AreaBoxes({ areas, onChange, selected, onSelect, disabled, label }: {
  areas: Area[];
  onChange: (areas: Area[], key?: string) => void;
  selected: string | null;
  onSelect: (id: string | null) => void;
  disabled?: boolean;
  label: string;
}) {
  const tr = useT();
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  const point = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  function down(e: PointerEvent<HTMLElement>, kind: Drag["kind"], area?: Area) {
    if (disabled || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    box.current!.setPointerCapture(e.pointerId);
    const p = point(e);
    const start = area ?? { id: uid(), x: p.x, y: p.y, w: 0, h: 0 };
    drag.current = { kind, id: start.id, x0: p.x, y0: p.y, start, created: !!area };
    onSelect(area ? area.id : null);
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const p = point(e);
    const dx = p.x - d.x0, dy = p.y - d.y0;
    let next: Area;
    if (d.kind === "new") {
      if (!d.created && Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
      next = clampArea({ id: d.id, x: Math.min(d.x0, p.x), y: Math.min(d.y0, p.y), w: Math.abs(dx), h: Math.abs(dy) });
      next = { ...next, x: Math.max(0, Math.min(d.x0, p.x)), y: Math.max(0, Math.min(d.y0, p.y)) };
    } else if (d.kind === "move") {
      next = clampArea({ ...d.start, x: d.start.x + dx, y: d.start.y + dy });
    } else {
      next = clampArea({ ...d.start, w: Math.min(1 - d.start.x, d.start.w + dx), h: Math.min(1 - d.start.y, d.start.h + dy) });
    }
    const exists = areas.some((a) => a.id === d.id);
    onChange(exists ? areas.map((a) => (a.id === d.id ? next : a)) : [...areas, next], `drag-${d.id}`);
    if (!d.created) { d.created = true; onSelect(d.id); }
  }

  function key(e: KeyboardEvent<HTMLDivElement>, a: Area) {
    const step = e.altKey ? 0.002 : 0.01;
    const m: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      onChange(areas.filter((x) => x.id !== a.id));
      onSelect(null);
      return;
    }
    const v = m[e.key];
    if (!v) return;
    e.preventDefault();
    const next = e.shiftKey
      ? clampArea({ ...a, w: Math.max(MIN_AREA, Math.min(1 - a.x, a.w + v[0])), h: Math.max(MIN_AREA, Math.min(1 - a.y, a.h + v[1])) })
      : clampArea({ ...a, x: a.x + v[0], y: a.y + v[1] });
    onChange(areas.map((x) => (x.id === a.id ? next : x)), `key-${a.id}`);
  }

  return (
    <div
      ref={box}
      data-areas
      aria-label={label}
      role="group"
      className={clsx("absolute inset-0 touch-none select-none", disabled ? "pointer-events-none" : "cursor-crosshair")}
      onPointerDown={(e) => down(e, "new")}
      onPointerMove={move}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
    >
      {areas.map((a, i) => (
        <div
          key={a.id}
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-pressed={selected === a.id}
          aria-label={tr("Area {n}: {w} % × {h} % of the picture. Arrows move it, Shift and arrows resize it, Delete removes it.", { n: i + 1, w: Math.round(a.w * 100), h: Math.round(a.h * 100) })}
          className={clsx(
            "absolute cursor-move border-2 bg-danger/25 outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus",
            selected === a.id ? "border-paper" : "border-danger",
          )}
          style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, height: `${a.h * 100}%` }}
          onPointerDown={(e) => down(e, "move", a)}
          onFocus={() => onSelect(a.id)}
          onKeyDown={(e) => key(e, a)}
        >
          <span aria-hidden="true" className="absolute -top-5 left-0 rounded-sm bg-danger px-1 text-xs font-semibold text-on-accent">{i + 1}</span>
          <span
            aria-hidden="true"
            onPointerDown={(e) => down(e, "resize", a)}
            className="absolute -right-2 -bottom-2 size-4 cursor-nwse-resize rounded-sm border-2 border-danger bg-paper"
          />
        </div>
      ))}
    </div>
  );
}

export function newArea(): Area {
  return { id: uid(), x: 0.35, y: 0.42, w: 0.3, h: 0.16 };
}
