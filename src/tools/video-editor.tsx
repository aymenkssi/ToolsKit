"use client";

import clsx from "clsx";
import {
  ArrowLeft, ArrowRight, Download, Film, ImagePlus, Music, Pause, Play, Redo2, Scissors, SkipBack, Trash2, Type, Undo2, ZoomIn, ZoomOut,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Checkbox, Field, Select, Slider, Textarea } from "@/components/ui/forms";
import { AUDIO_ACCEPT, TimeField, VIDEO_ACCEPT } from "@/components/pages/media-intake";
import { useIncoming } from "@/lib/incoming";
import { formatTime, probe, sampleVideo, type MediaError } from "@/lib/media";
import { downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";
import { drawFrame, exportProject, thumbnail, type Picture, type Source } from "@/lib/video-render";
import {
  IMAGE_SECONDS, MAX_DURATION, MIN_CLIP, captionsAt, clampCaptions, clipAt, clipLength, clipSpeed, emptyProject, MAX_SPEED, MIN_SPEED, SPEEDS, fadeLevel, frameSize, layout, moveClip, reorderClip,
  musicLevel, splitAt, totalDuration, type Aspect, type Caption, type Clip, type Project, type TextPlace,
} from "@/lib/video-project";

const IMAGE_ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/gif", ".jpg", ".jpeg", ".png", ".webp", ".gif"];
const MAX_FILE = 2 * 1024 * 1024 * 1024;
const uid = () => Math.random().toString(36).slice(2, 10);

type Loaded = Source & { id: string; url: string; thumb: string | null };
type Selection = { type: "clip" | "caption"; id: string } | { type: "music" } | null;

// ---------- Project with undo ----------

type History = { present: Project; past: Project[]; future: Project[]; last: number; key: string };
type Action = { type: "set"; project: Project; key?: string } | { type: "undo" } | { type: "redo" };

function reducer(h: History, a: Action): History {
  if (a.type === "undo") {
    if (!h.past.length) return h;
    return { ...h, present: h.past[h.past.length - 1], past: h.past.slice(0, -1), future: [h.present, ...h.future], key: "" };
  }
  if (a.type === "redo") {
    if (!h.future.length) return h;
    return { ...h, present: h.future[0], past: [...h.past, h.present], future: h.future.slice(1), key: "" };
  }
  const project = clampCaptions(a.project);
  const now = Date.now();
  // Dragging a slider makes many small changes: they undo as one.
  if (a.key && a.key === h.key && now - h.last < 800) return { ...h, present: project, last: now };
  return { present: project, past: [...h.past, h.present].slice(-100), future: [], last: now, key: a.key ?? "" };
}

const ASPECTS: { value: Aspect; label: string }[] = [
  { value: "16:9", label: "Landscape 16:9" },
  { value: "9:16", label: "Vertical 9:16" },
  { value: "1:1", label: "Square 1:1" },
  { value: "4:5", label: "Portrait 4:5" },
];

export default function VideoEditor() {
  const tr = useT();
  const toast = useToast();
  const [hist, dispatch] = useReducer(reducer, { present: emptyProject(), past: [], future: [], last: 0, key: "" });
  const project = hist.present;
  const [media, setMedia] = useState<Record<string, Loaded>>({});
  const [selected, setSelected] = useState<Selection>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [dropOver, setDropOver] = useState(false);
  const scrubbing = useRef(false);
  // A clip being dragged along the timeline to a new place.
  const [drag, setDrag] = useState<{ id: string; dx: number; to: number } | null>(null);
  const press = useRef<{ id: string; x: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);
  const [quality, setQuality] = useState<720 | 1080>(720);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; key: string } | null>(null);
  const stopExport = useRef<(() => void) | null>(null);

  const canvas = useRef<HTMLCanvasElement>(null);
  const videos = useRef<Record<string, HTMLVideoElement>>({});
  const musicEl = useRef<HTMLAudioElement | null>(null);
  const playhead = useRef<HTMLDivElement>(null);
  const timeline = useRef<HTMLElement>(null);
  const [laneWidth, setLaneWidth] = useState(640);
  // `base` and `wall` anchor playback: the time now is base + seconds since wall.
  const clock = useRef({ t: 0, base: 0, wall: 0 });
  const live = useRef({ project, media, time });

  const total = totalDuration(project);
  const set = useCallback((p: Project, key?: string) => dispatch({ type: "set", project: p, key }), []);
  const projectKey = useMemo(() => JSON.stringify(project) + quality, [project, quality]);
  const fresh = result && result.key === projectKey ? result : null;

  useEffect(() => {
    live.current = { project, media, time };
  });

  useEffect(() => {
    publishOutput("video-editor", fresh ? { files: [new File([fresh.blob], fresh.name, { type: "video/mp4" })] } : null);
  }, [fresh]);

  // The timeline fills its box at zoom 1, whatever the video's length.
  useEffect(() => {
    const el = timeline.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLaneWidth(Math.max(240, el.clientWidth - 24)));
    ro.observe(el);
    return () => ro.disconnect();
  });

  // ---------- Files in ----------

  async function addFiles(files: File[], asMusic = false) {
    setError(null);
    setLoading((n) => n + files.length);
    const added: Loaded[] = [];
    for (const file of files) {
      try {
        if (file.size > MAX_FILE) throw { message: tr("This file is {size}. The limit is {max}.", { size: formatBytes(file.size, tr.locale), max: formatBytes(MAX_FILE, tr.locale) }) };
        const id = uid();
        const url = URL.createObjectURL(file);
        if (file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif)$/i.test(file.name)) {
          const bitmap = await createImageBitmap(file);
          added.push({ id, url, file, kind: "image", width: bitmap.width, height: bitmap.height, duration: IMAGE_SECONDS, hasAudio: false, bitmap, thumb: url });
        } else {
          const info = await probe(file);
          const kind = info.hasVideo && !asMusic ? "video" : "audio";
          if (asMusic && !info.hasAudio) throw { message: tr("{name} has no sound to use as music.", { name: file.name }) };
          added.push({ id, url, file, kind, width: info.width, height: info.height, duration: info.duration, hasAudio: info.hasAudio, thumb: kind === "video" ? await thumbnail(file) : null });
        }
      } catch (e) {
        setError((e as MediaError).message ?? tr("This file couldn't be read. It may be damaged, or in a format your browser can't open."));
      } finally {
        setLoading((n) => n - 1);
      }
    }
    if (!added.length) return;
    setMedia((m) => ({ ...m, ...Object.fromEntries(added.map((a) => [a.id, a])) }));
    let p = live.current.project;
    const clips: Clip[] = [];
    for (const a of added) {
      if (a.kind === "audio") {
        p = { ...p, music: { source: a.id, from: 0, volume: 0.8, fadeOut: true } };
        continue;
      }
      clips.push({
        id: uid(), source: a.id, kind: a.kind, from: 0, to: a.kind === "image" ? IMAGE_SECONDS : a.duration,
        volume: 1, fit: "contain", fadeIn: false, fadeOut: false,
      });
    }
    // The first video sets the frame's shape, so a phone video starts vertical.
    if (!p.clips.length && clips.length) {
      const first = added.find((a) => a.kind !== "audio");
      if (first && first.height > first.width * 1.2) p = { ...p, aspect: "9:16" };
      else if (first && Math.abs(first.height - first.width) < first.width * 0.1) p = { ...p, aspect: "1:1" };
    }
    set({ ...p, clips: [...p.clips, ...clips] });
  }

  async function addSample() {
    setError(null);
    setLoading((n) => n + 1);
    try {
      const a = await sampleVideo(4, tr("Clip {n}", { n: 1 }));
      const b = await sampleVideo(3, tr("Clip {n}", { n: 2 }));
      setLoading((n) => n - 1);
      await addFiles([new File([a], "sample-1.mp4", { type: "video/mp4" }), new File([b], "sample-2.mp4", { type: "video/mp4" })]);
    } catch (e) {
      setLoading((n) => n - 1);
      setError((e as MediaError).message ?? tr("Your browser can't encode video. Try a recent Chrome, Edge, Safari or Firefox."));
    }
  }

  useIncoming("video-editor", ({ files }) => { if (files.length) void addFiles(files); });

  // One hidden player per video file, for the preview; music has its own. A player that has
  // a new picture ready asks for the preview to be drawn again.
  const redraw = useRef(() => {});
  useEffect(() => {
    for (const m of Object.values(media)) {
      if (m.kind === "video" && !videos.current[m.id]) {
        const v = document.createElement("video");
        v.src = m.url;
        v.preload = "auto";
        v.playsInline = true;
        v.addEventListener("seeked", () => redraw.current());
        v.addEventListener("loadeddata", () => redraw.current());
        videos.current[m.id] = v;
      }
    }
  });
  useEffect(() => {
    const m = project.music ? media[project.music.source] : null;
    if (!m) { musicEl.current?.pause(); musicEl.current = null; return; }
    if (musicEl.current?.dataset.id !== m.id) {
      musicEl.current?.pause();
      const a = new Audio(m.url);
      a.dataset.id = m.id;
      a.preload = "auto";
      musicEl.current = a;
    }
  }, [project.music, media]);
  useEffect(() => () => {
    for (const v of Object.values(videos.current)) { v.pause(); v.removeAttribute("src"); v.load(); }
    musicEl.current?.pause();
    stopExport.current?.();
  }, []);

  // ---------- Preview ----------

  const pictureAt = useCallback((p: Project, t: number): Picture => {
    const hit = clipAt(p, t);
    if (!hit) return null;
    const src = live.current.media[hit.clip.source];
    if (!src) return null;
    if (src.kind === "image" && src.bitmap) return { image: src.bitmap, width: src.bitmap.width, height: src.bitmap.height };
    const v = videos.current[hit.clip.source];
    if (!v || v.readyState < 2) return null;
    return { image: v, width: v.videoWidth, height: v.videoHeight };
  }, []);

  const draw = useCallback((t: number) => {
    const c = canvas.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    drawFrame(g, live.current.project, t, pictureAt(live.current.project, t));
  }, [pictureAt]);

  const requestDraw = useCallback(() => {
    requestAnimationFrame(() => draw(clock.current.t));
  }, [draw]);
  useEffect(() => { redraw.current = requestDraw; }, [requestDraw]);

  const placePlayhead = useCallback((t: number) => {
    const el = playhead.current;
    const tot = totalDuration(live.current.project);
    if (el) el.style.left = `${tot ? (t / tot) * 100 : 0}%`;
  }, []);

  /** Points the hidden players at moment `t`, playing or paused. */
  const syncPlayers = useCallback((t: number, play: boolean) => {
    const p = live.current.project;
    const hit = clipAt(p, t);
    const activeId = hit && hit.clip.kind === "video" ? hit.clip.source : null;
    for (const [id, v] of Object.entries(videos.current)) if (id !== activeId && !v.paused) v.pause();
    if (hit && activeId) {
      const v = videos.current[activeId];
      if (v) {
        const level = fadeLevel(hit.clip, hit.local);
        v.muted = hit.clip.volume <= 0;
        const speed = clipSpeed(hit.clip);
        if (v.playbackRate !== speed) v.playbackRate = speed; // the browser keeps voices at their pitch
        v.volume = Math.max(0, Math.min(1, hit.clip.volume * level));
        if (play) {
          if (v.paused) { v.currentTime = hit.sourceTime; void v.play().catch(() => {}); }
          else if (Math.abs(v.currentTime - hit.sourceTime) > 0.3) v.currentTime = hit.sourceTime;
        } else {
          if (!v.paused) v.pause();
          if (Math.abs(v.currentTime - hit.sourceTime) > 0.02) v.currentTime = hit.sourceTime;
        }
      }
    }
    const a = musicEl.current;
    const m = p.music;
    if (a && m) {
      const tot = totalDuration(p);
      const want = m.from + t;
      a.volume = Math.max(0, Math.min(1, musicLevel(m, t, tot)));
      const inside = want < (live.current.media[m.source]?.duration ?? 0);
      if (play && inside) {
        if (a.paused) { a.currentTime = want; void a.play().catch(() => {}); }
        else if (Math.abs(a.currentTime - want) > 0.3) a.currentTime = want;
      } else {
        if (!a.paused) a.pause();
        if (inside && Math.abs(a.currentTime - want) > 0.05) a.currentTime = want;
      }
    }
  }, []);

  const seek = useCallback((t: number) => {
    const tot = totalDuration(live.current.project);
    const at = Math.max(0, Math.min(tot, t));
    clock.current = { t: at, base: at, wall: performance.now() };
    setTime(at);
    placePlayhead(at);
    syncPlayers(at, playing);
    draw(at);
  }, [draw, placePlayhead, playing, syncPlayers]);

  useEffect(() => {
    if (!playing) return;
    clock.current.base = clock.current.t;
    clock.current.wall = performance.now();
    let frame = 0;
    let lastUi = 0;
    const tick = (now: number) => {
      const tot = totalDuration(live.current.project);
      const t = Math.min(tot, clock.current.base + (now - clock.current.wall) / 1000);
      clock.current.t = t;
      syncPlayers(t, true);
      draw(t);
      placePlayhead(t);
      if (now - lastUi > 120) { lastUi = now; setTime(t); }
      if (t >= tot) {
        setPlaying(false);
        setTime(t);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      syncPlayers(clock.current.t, false);
    };
  }, [playing, draw, placePlayhead, syncPlayers]);

  // Redraw whenever the project changes while paused.
  useEffect(() => {
    if (playing) return;
    const t = Math.min(clock.current.t, total);
    clock.current.t = t;
    syncPlayers(t, false);
    placePlayhead(t);
    draw(t);
  }, [project, media, playing, total, draw, placePlayhead, syncPlayers]);

  // Click or drag anywhere on the timeline (not on a clip) to move the playhead.
  function timeFromPointer(e: React.PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return r.width ? ((e.clientX - r.left) / r.width) * totalDuration(live.current.project) : 0;
  }
  function onScrubStart(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !total || (e.target as HTMLElement).closest("button, input")) return;
    e.preventDefault();
    scrubbing.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    seek(timeFromPointer(e));
  }
  function onScrubMove(e: React.PointerEvent<HTMLDivElement>) {
    if (scrubbing.current) seek(timeFromPointer(e));
  }
  function onScrubEnd() {
    scrubbing.current = false;
  }

  // Files dropped anywhere on the editor join the timeline (sound files become the music).
  const isMediaFile = (f: File) => /^(video|image|audio)\//.test(f.type) || /\.(mp4|mov|webm|mkv|m4v|jpe?g|png|webp|gif|mp3|wav|m4a|aac|ogg|oga|opus|flac)$/i.test(f.name);
  const editorDrop = {
    onDragOver: (e: React.DragEvent) => {
      if (busy || !e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      setDropOver(true);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropOver(false);
    },
    onDrop: (e: React.DragEvent) => {
      if (busy || !e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      setDropOver(false);
      const files = Array.from(e.dataTransfer.files);
      const ok = files.filter(isMediaFile);
      if (!ok.length) { toast(tr("That file type isn't supported here")); return; }
      const sounds = ok.filter((f) => f.type.startsWith("audio/") || /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac)$/i.test(f.name));
      const visuals = ok.filter((f) => !sounds.includes(f));
      if (visuals.length) void addFiles(visuals);
      if (sounds.length) void addFiles(sounds.slice(0, 1), true);
    },
  };

  function togglePlay() {
    if (!total) return;
    if (!playing && clock.current.t >= total - 0.05) seek(0);
    setPlaying((p) => !p);
  }

  // ---------- Editing ----------

  const selClip = selected?.type === "clip" ? project.clips.find((c) => c.id === selected.id) ?? null : null;
  const selCaption = selected?.type === "caption" ? project.captions.find((c) => c.id === selected.id) ?? null : null;
  const updateClip = (id: string, patch: Partial<Clip>, key?: string) => set({ ...project, clips: project.clips.map((c) => (c.id === id ? { ...c, ...patch } : c)) }, key);
  const updateCaption = (id: string, patch: Partial<Caption>, key?: string) => set({ ...project, captions: project.captions.map((c) => (c.id === id ? { ...c, ...patch } : c)) }, key);

  function split() {
    const next = splitAt(project, clock.current.t, uid());
    if (next === project) { toast(tr("Move the playhead inside a clip, away from its edges, to cut it.")); return; }
    set(next);
  }

  function addCaption() {
    if (!total) return;
    const start = Math.min(clock.current.t, Math.max(0, total - MIN_CLIP));
    const c: Caption = { id: uid(), text: tr("Your text"), start, end: Math.min(total, start + 3), place: "bottom", size: 0.07, color: "#ffffff", box: true, bold: true };
    set({ ...project, captions: [...project.captions, c] });
    setSelected({ type: "caption", id: c.id });
  }

  function removeSelected() {
    if (selected?.type === "clip") set({ ...project, clips: project.clips.filter((c) => c.id !== selected.id) });
    else if (selected?.type === "caption") set({ ...project, captions: project.captions.filter((c) => c.id !== selected.id) });
    else if (selected?.type === "music") set({ ...project, music: null });
    setSelected(null);
  }

  /** Puts a clip at a new place in the sequence and moves the playhead to its start. */
  function placeClip(id: string, next: Project) {
    if (next === project) return;
    set(next);
    const span = layout(next).find((s) => s.clip.id === id);
    if (span) seek(span.start + 0.001);
  }
  const shiftClip = (id: string, by: -1 | 1) => placeClip(id, moveClip(project, id, by));

  // Dragging a clip: where it lands is decided by its middle against the other clips' middles.
  function dropIndex(id: string, dx: number) {
    const spans = layout(project);
    const me = spans.find((s) => s.clip.id === id);
    if (!me) return 0;
    const mid = ((me.start + me.end) / 2) * pps + dx;
    let to = 0;
    let t = 0;
    for (const s of spans) {
      if (s.clip.id === id) continue;
      const len = s.end - s.start;
      if (mid > (t + len / 2) * pps) to++;
      t += len;
    }
    return to;
  }
  function onClipDown(e: React.PointerEvent<HTMLButtonElement>, id: string) {
    if (e.button !== 0 || busy) return;
    press.current = { id, x: e.clientX, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onClipMove(e: React.PointerEvent<HTMLButtonElement>) {
    const pr = press.current;
    if (!pr) return;
    const dx = e.clientX - pr.x;
    if (!pr.moved && Math.abs(dx) < 6) return;
    pr.moved = true;
    setDrag({ id: pr.id, dx, to: dropIndex(pr.id, dx) });
  }
  function onClipUp() {
    const pr = press.current;
    press.current = null;
    if (!pr?.moved) return;
    justDragged.current = true;
    const to = drag?.id === pr.id ? drag.to : null;
    setDrag(null);
    if (to !== null) {
      setSelected({ type: "clip", id: pr.id });
      placeClip(pr.id, reorderClip(project, pr.id, to));
    }
  }
  function onClipCancel() {
    press.current = null;
    setDrag(null);
  }

  function onKey(e: ReactKeyboardEvent) {
    const typing = (e.target as HTMLElement).closest("input, textarea, select");
    if (typing) return;
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === " ") { e.preventDefault(); togglePlay(); }
    else if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); dispatch({ type: "undo" }); }
    else if (mod && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) { e.preventDefault(); dispatch({ type: "redo" }); }
    else if ((e.key === "Delete" || e.key === "Backspace") && selected) { e.preventDefault(); removeSelected(); }
    else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && e.altKey && selected?.type === "clip") { e.preventDefault(); shiftClip(selected.id, e.key === "ArrowLeft" ? -1 : 1); }
    else if (e.key === "ArrowLeft" && !mod) { e.preventDefault(); seek(clock.current.t - (e.shiftKey ? 1 : 1 / 10)); }
    else if (e.key === "ArrowRight" && !mod) { e.preventDefault(); seek(clock.current.t + (e.shiftKey ? 1 : 1 / 10)); }
  }

  // ---------- Export ----------

  async function runExport() {
    setPlaying(false);
    setError(null);
    setProgress(0);
    const key = projectKey;
    try {
      const sources = Object.fromEntries(Object.entries(media).map(([k, v]) => [k, v as Source]));
      const blob = await exportProject(project, sources, quality, { onProgress: setProgress, onStart: (stop) => { stopExport.current = stop; } });
      const name = `atelino-video-${new Date().toISOString().slice(0, 10)}.mp4`;
      setResult({ blob, name, key });
      downloadBlob(blob, name);
      toast(tr("File downloaded"));
    } catch (e) {
      const err = e as MediaError;
      if (err.code !== "cancelled") setError(err.message ?? tr("The video couldn't be exported. Try again."));
    } finally {
      stopExport.current = null;
      setProgress(null);
    }
  }

  // ---------- Layout ----------

  const busy = progress !== null;
  const size = frameSize(project.aspect, 720);

  if (!project.clips.length && !Object.keys(media).length) {
    return (
      <div className="flex flex-col gap-3">
        {loading > 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border px-6 py-16 text-sm text-secondary">
            <p>{tr("Reading the file…")}</p>
            <div className="w-48"><ProgressBar label={tr("Reading the file")} /></div>
          </div>
        ) : (
          <DropZone
            title={tr("Drop videos and photos to start editing")}
            accept={[...VIDEO_ACCEPT, ...IMAGE_ACCEPT]}
            acceptLabel={"MP4 · MOV · WebM · JPG · PNG · " + tr("up to 2 GB each")}
            multiple
            onFiles={(f) => void addFiles(f)}
            onSample={() => void addSample()}
            sampleLabel={tr("Try with two sample clips")}
          />
        )}
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const tooLong = total > MAX_DURATION;
  const spans = layout(project);
  const pps = (laneWidth / Math.max(total, 1)) * zoom; // pixels per second on the timeline
  const trackWidth = Math.max(total * pps, 1);
  const musicSrc = project.music ? media[project.music.source] : null;
  const musicLen = project.music && musicSrc ? Math.min(total, Math.max(0, musicSrc.duration - project.music.from)) : 0;

  return (
    <div className={clsx("relative flex flex-col gap-4 rounded-lg", dropOver && "outline-2 outline-offset-4 outline-dashed outline-accent")} onKeyDown={onKey} {...editorDrop}>
      {dropOver && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-lg bg-accent-soft/80 text-lg font-semibold text-accent">
          {tr("Drop to add to the timeline")}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Preview */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-center rounded-lg bg-surface-2 p-2">
            <canvas
              ref={canvas}
              width={size.width}
              height={size.height}
              role="img"
              aria-label={tr("Preview of the video at {time}", { time: formatTime(time) })}
              className="max-h-[60vh] w-auto max-w-full rounded-md shadow-card"
              style={{ aspectRatio: `${size.width} / ${size.height}` }}
              onClick={togglePlay}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <IconButton aria-label={tr("Back to the start")} onClick={() => seek(0)} disabled={busy}><SkipBack className="size-4" aria-hidden="true" /></IconButton>
            <Button variant="primary" size="sm" disabled={busy || !total} icon={playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />} onClick={togglePlay}>
              {playing ? tr("Pause") : tr("Play")}
            </Button>
            <span className="font-mono text-sm text-secondary tabular-nums" aria-live="off">{formatTime(time)} / {formatTime(total)}</span>
          </div>
        </div>

        {/* Inspector */}
        <aside aria-label={tr("Settings")} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
          {selClip ? (
            <ClipPanel
              clip={selClip}
              source={media[selClip.source]}
              index={project.clips.indexOf(selClip)}
              count={project.clips.length}
              now={() => clipAt(project, clock.current.t)}
              onChange={(patch, key) => updateClip(selClip.id, patch, key)}
              onMove={(by) => shiftClip(selClip.id, by)}
              onSplit={split}
              onRemove={removeSelected}
            />
          ) : selCaption ? (
            <CaptionPanel caption={selCaption} total={total} now={() => clock.current.t} onChange={(patch, key) => updateCaption(selCaption.id, patch, key)} onRemove={removeSelected} />
          ) : selected?.type === "music" && project.music && musicSrc ? (
            <MusicPanel music={project.music} source={musicSrc} onChange={(patch, key) => set({ ...project, music: { ...project.music!, ...patch } }, key)} onRemove={removeSelected} />
          ) : (
            <ProjectPanel project={project} onChange={(patch) => set({ ...project, ...patch })} quality={quality} onQuality={setQuality} />
          )}
        </aside>
      </div>

      {/* Toolbar */}
      <div role="toolbar" aria-label={tr("Editing tools")} className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface p-2">
        <FileButton icon={<ImagePlus className="size-4" aria-hidden="true" />} label={tr("Add videos or photos")} accept={[...VIDEO_ACCEPT, ...IMAGE_ACCEPT]} multiple disabled={busy} onFiles={(f) => void addFiles(f)} />
        <Button size="sm" variant="ghost" disabled={busy || !total} icon={<Type className="size-4" aria-hidden="true" />} onClick={addCaption}>{tr("Add text")}</Button>
        <FileButton icon={<Music className="size-4" aria-hidden="true" />} label={project.music ? tr("Replace music") : tr("Add music")} accept={AUDIO_ACCEPT} disabled={busy} onFiles={(f) => void addFiles(f.slice(0, 1), true)} />
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <Button size="sm" variant="ghost" disabled={busy || !total} icon={<Scissors className="size-4" aria-hidden="true" />} onClick={split}>{tr("Cut at playhead")}</Button>
        <Button size="sm" variant="ghost" disabled={busy || !selected} icon={<Trash2 className="size-4" aria-hidden="true" />} onClick={removeSelected}>{tr("Delete")}</Button>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <IconButton size="sm" aria-label={tr("Undo")} title={tr("Undo") + " (Ctrl+Z)"} disabled={busy || !hist.past.length} onClick={() => dispatch({ type: "undo" })}><Undo2 className="size-4" aria-hidden="true" /></IconButton>
        <IconButton size="sm" aria-label={tr("Redo")} title={tr("Redo") + " (Ctrl+Y)"} disabled={busy || !hist.future.length} onClick={() => dispatch({ type: "redo" })}><Redo2 className="size-4" aria-hidden="true" /></IconButton>
        <span className="ml-auto flex items-center">
          <IconButton size="sm" aria-label={tr("Zoom out the timeline")} disabled={zoom <= 0.25} onClick={() => setZoom((z) => Math.max(0.25, z / 1.5))}><ZoomOut className="size-4" aria-hidden="true" /></IconButton>
          <IconButton size="sm" aria-label={tr("Zoom in the timeline")} disabled={zoom >= 8} onClick={() => setZoom((z) => Math.min(8, z * 1.5))}><ZoomIn className="size-4" aria-hidden="true" /></IconButton>
        </span>
      </div>
      {loading > 0 && <ProgressBar label={tr("Reading the file")} />}
      {error && <StatusBar tone="error">{error}</StatusBar>}

      {/* Timeline */}
      <section ref={timeline} aria-label={tr("Timeline")} className="overflow-x-auto rounded-lg border border-border bg-surface-2 p-3">
        <div
          className="relative flex cursor-pointer touch-pan-y flex-col gap-2 select-none"
          style={{ width: trackWidth }}
          onPointerDown={onScrubStart}
          onPointerMove={onScrubMove}
          onPointerUp={onScrubEnd}
          onPointerCancel={onScrubEnd}
        >
          <input
            type="range"
            min={0}
            max={Math.max(total, 0.01)}
            step={0.01}
            value={Math.min(time, total)}
            disabled={!total}
            aria-label={tr("Playhead")}
            aria-valuetext={formatTime(time)}
            onChange={(e) => seek(Number(e.target.value))}
            className="h-5 w-full cursor-pointer accent-accent"
          />
          <Ruler total={total} pps={pps} />

          <Lane label={tr("Video")}>
            {spans.map(({ clip, start }, i) => {
              const src = media[clip.source];
              const isSel = selected?.type === "clip" && selected.id === clip.id;
              const dragging = drag?.id === clip.id;
              return (
                <button
                  key={clip.id}
                  type="button"
                  data-clip={i + 1}
                  aria-pressed={isSel}
                  aria-label={tr("Clip {n}: {name}, {length}", { n: i + 1, name: (clipSpeed(clip) !== 1 ? formatSpeed(clipSpeed(clip), tr.locale) + " " : "") + (src?.file.name ?? ""), length: formatTime(clipLength(clip)) })}
                  aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
                  onClick={() => {
                    if (justDragged.current) { justDragged.current = false; return; }
                    setSelected({ type: "clip", id: clip.id }); seek(start + 0.001);
                  }}
                  onPointerDown={(e) => onClipDown(e, clip.id)}
                  onPointerMove={onClipMove}
                  onPointerUp={onClipUp}
                  onPointerCancel={onClipCancel}
                  onDragStart={(e) => e.preventDefault()}
                  className={clsx(
                    "absolute inset-y-0 cursor-grab touch-pan-y overflow-hidden rounded-md border-2 bg-surface text-left text-xs focus-visible:outline-2 focus-visible:outline-focus",
                    isSel ? "border-accent" : "border-border-strong",
                    dragging && "z-10 cursor-grabbing opacity-80 shadow-card",
                  )}
                  style={{ left: start * pps, width: Math.max(4, clipLength(clip) * pps - 2), transform: dragging ? `translateX(${drag.dx}px)` : undefined }}
                >
                  {src?.thumb && (
                    // eslint-disable-next-line @next/next/no-img-element -- a frame of the user's own clip
                    <img src={src.thumb} alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full object-cover opacity-60" />
                  )}
                  <span className="relative block truncate px-1.5 py-1 font-semibold text-text">
                    {clip.kind === "image" ? <ImagePlus className="mr-1 inline size-3" aria-hidden="true" /> : <Film className="mr-1 inline size-3" aria-hidden="true" />}
                    {clipSpeed(clip) !== 1 && (
                      <span className="mr-1 rounded bg-accent px-1 font-mono text-[10px] text-on-accent tabular-nums">{formatSpeed(clipSpeed(clip), tr.locale)}</span>
                    )}
                    {src?.file.name}
                  </span>
                </button>
              );
            })}
            {drag && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-y-1 z-20 w-1 -translate-x-1/2 rounded-full bg-accent"
                style={{ left: spans.filter((s) => s.clip.id !== drag.id).slice(0, drag.to).reduce((t, s) => t + s.end - s.start, 0) * pps }}
              />
            )}
          </Lane>

          <Lane label={tr("Text")} short>
            {project.captions.map((c) => {
              const isSel = selected?.type === "caption" && selected.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={isSel}
                  aria-label={tr("Text: {text}", { text: c.text || "…" })}
                  onClick={() => { setSelected({ type: "caption", id: c.id }); seek(c.start); }}
                  className={clsx("absolute inset-y-0 truncate rounded-md border-2 bg-accent-soft px-1.5 text-left text-xs font-semibold text-accent focus-visible:outline-2 focus-visible:outline-focus", isSel ? "border-accent" : "border-transparent")}
                  style={{ left: c.start * pps, width: Math.max(4, (c.end - c.start) * pps - 2) }}
                >
                  {c.text}
                </button>
              );
            })}
          </Lane>

          <Lane label={tr("Music")} short>
            {project.music && musicSrc && (
              <button
                type="button"
                aria-pressed={selected?.type === "music"}
                aria-label={tr("Music: {name}", { name: musicSrc.file.name })}
                onClick={() => setSelected({ type: "music" })}
                className={clsx("absolute inset-y-0 left-0 truncate rounded-md border-2 bg-surface px-1.5 text-left text-xs font-semibold focus-visible:outline-2 focus-visible:outline-focus", selected?.type === "music" ? "border-accent" : "border-border-strong")}
                style={{ width: Math.max(4, musicLen * pps - 2) }}
              >
                <Music className="mr-1 inline size-3" aria-hidden="true" />{musicSrc.file.name}
              </button>
            )}
          </Lane>

          <div ref={playhead} aria-hidden="true" className="pointer-events-none absolute top-6 bottom-0 w-0.5 -translate-x-1/2 bg-text" style={{ left: 0 }}>
            <span className="absolute -top-1 left-1/2 size-3 -translate-x-1/2 rotate-45 rounded-sm bg-text" />
          </div>
        </div>
      </section>
      <p className="text-xs text-muted">{tr("Drag a clip to put it before or after the others (or Alt+arrows). Space plays and pauses, the arrow keys move the playhead, Delete removes what is selected, Ctrl+Z undoes.")}</p>
      {selected && (
        <div><Button size="sm" variant="ghost" onClick={() => setSelected(null)}>{tr("Back to the video settings")}</Button></div>
      )}

      {/* Export */}
      <div className="flex flex-col gap-2 border-t border-border pt-4">
        {tooLong && <StatusBar tone="error">{tr("The video lasts {length}. Keep it under {max} so your browser has enough memory to export it.", { length: formatTime(total), max: formatTime(MAX_DURATION) })}</StatusBar>}
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" loading={busy} disabled={!total || tooLong} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void runExport()}>
            {tr("Export as MP4")}
          </Button>
          <span className="text-sm text-secondary">{tr("{w} × {h}, {length}", { w: frameSize(project.aspect, quality).width, h: frameSize(project.aspect, quality).height, length: formatTime(total) })}</span>
        </div>
        {busy && (
          <div className="flex items-center gap-3">
            <div className="flex-1"><ProgressBar value={progress || undefined} label={tr("Exporting")} /></div>
            <Button size="sm" variant="ghost" onClick={() => stopExport.current?.()}>{tr("Stop")}</Button>
          </div>
        )}
        <div aria-live="polite">
          {fresh && <StatusBar tone="success">{tr("Done: {size}. Saved as {name}.", { size: formatBytes(fresh.blob.size, tr.locale), name: fresh.name })}</StatusBar>}
        </div>
        {fresh && <div><Button variant="secondary" icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(fresh.blob, fresh.name)}>{tr("Download again")}</Button></div>}
      </div>
    </div>
  );
}

// ---------- Pieces ----------

function FileButton({ icon, label, accept, multiple, disabled, onFiles }: { icon: React.ReactNode; label: string; accept: string[]; multiple?: boolean; disabled?: boolean; onFiles: (f: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button size="sm" variant="ghost" disabled={disabled} icon={icon} onClick={() => input.current?.click()}>{label}</Button>
      <input ref={input} type="file" hidden multiple={multiple} accept={accept.join(",")} aria-label={label} onChange={(e) => { const f = Array.from(e.target.files ?? []); if (f.length) onFiles(f); e.target.value = ""; }} />
    </>
  );
}

function Lane({ label, short, children }: { label: string; short?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="sticky left-0 text-xs font-semibold text-muted">{label}</span>
      <div className={clsx("relative rounded-md bg-surface/60", short ? "h-8" : "h-14")}>{children}</div>
    </div>
  );
}

function Ruler({ total, pps }: { total: number; pps: number }) {
  const step = pps >= 120 ? 1 : pps >= 40 ? 2 : pps >= 15 ? 5 : pps >= 6 ? 10 : 30;
  const ticks = [];
  for (let s = 0; s <= total + 0.001; s += step) ticks.push(s);
  return (
    <div className="relative h-4 text-[10px] text-muted tabular-nums" aria-hidden="true">
      {ticks.map((s) => (
        <span key={s} className="absolute border-l border-border-strong pl-0.5" style={{ left: s * pps }}>{formatTime(s).replace(/\.0$/, "")}</span>
      ))}
    </div>
  );
}

function PanelTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-base font-semibold">{children}</h3>;
}

function ProjectPanel({ project, onChange, quality, onQuality }: { project: Project; onChange: (p: Partial<Project>) => void; quality: 720 | 1080; onQuality: (q: 720 | 1080) => void }) {
  const tr = useT();
  return (
    <>
      <PanelTitle>{tr("Video settings")}</PanelTitle>
      <Field label={tr("Frame shape")}>
        {({ id }) => (
          <Select id={id} value={project.aspect} onChange={(e) => onChange({ aspect: e.target.value as Aspect })}>
            {ASPECTS.map((a) => <option key={a.value} value={a.value}>{tr(a.label)}</option>)}
          </Select>
        )}
      </Field>
      <Field label={tr("Quality")}>
        {({ id }) => (
          <Select id={id} value={quality} onChange={(e) => onQuality(Number(e.target.value) as 720 | 1080)}>
            <option value={720}>{tr("720p (smaller file)")}</option>
            <option value={1080}>{tr("1080p (sharper)")}</option>
          </Select>
        )}
      </Field>
      <label className="flex items-center justify-between gap-2 text-sm font-semibold">
        {tr("Background colour")}
        <input type="color" value={project.background} onChange={(e) => onChange({ background: e.target.value })} className="h-8 w-12 cursor-pointer rounded border border-border-input bg-surface p-0.5" />
      </label>
      <p className="text-sm text-secondary">{tr("Click a clip, a text or the music on the timeline to change it.")}</p>
    </>
  );
}

/** 2 → "2×", 1.5 → "1.5×" (or "1,5×" in French). */
function formatSpeed(v: number, locale: string) {
  const n = String(Math.round(v * 100) / 100);
  return (locale === "fr" ? n.replace(".", ",") : n) + "×";
}

function ClipPanel({ clip, source, index, count, now, onChange, onMove, onSplit, onRemove }: {
  clip: Clip; source: Loaded | undefined; index: number; count: number; now: () => ReturnType<typeof clipAt>;
  onChange: (patch: Partial<Clip>, key?: string) => void; onMove: (by: -1 | 1) => void; onSplit: () => void; onRemove: () => void;
}) {
  const tr = useT();
  const max = source?.duration ?? clip.to;
  const here = () => { const h = now(); return h && h.clip.id === clip.id ? h.sourceTime : null; };
  return (
    <>
      <PanelTitle>{tr("Clip {n} of {total}", { n: index + 1, total: count })}</PanelTitle>
      <p className="truncate text-sm text-secondary" title={source?.file.name}>{source?.file.name}</p>
      {clip.kind === "image" ? (
        <Slider label={tr("Duration")} min={0.5} max={20} step={0.5} value={clipLength(clip)} format={(v) => `${v} s`} onChange={(e) => onChange({ from: 0, to: Number(e.target.value) }, "duration")} />
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-end gap-2">
            <TimeField label={tr("Starts at")} value={clip.from} max={Math.max(0, clip.to - MIN_CLIP)} onChange={(s) => onChange({ from: s })} />
            <Button size="sm" variant="secondary" onClick={() => { const s = here(); if (s !== null && clip.to - s >= MIN_CLIP) onChange({ from: s }); }}>{tr("Start here")}</Button>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <TimeField label={tr("Ends at")} value={clip.to} max={max} onChange={(s) => onChange({ to: Math.max(clip.from + MIN_CLIP, s) })} />
            <Button size="sm" variant="secondary" onClick={() => { const s = here(); if (s !== null && s - clip.from >= MIN_CLIP) onChange({ to: s }); }}>{tr("End here")}</Button>
          </div>
          <p className="text-xs text-muted">{tr("Times in the original file, which lasts {length}.", { length: formatTime(max) })}</p>
        </div>
      )}
      {clip.kind === "video" && (
        <div className="flex flex-col gap-2">
          <Slider
            label={tr("Speed")}
            min={MIN_SPEED}
            max={MAX_SPEED}
            step={0.25}
            value={clipSpeed(clip)}
            format={(v) => formatSpeed(v, tr.locale)}
            aria-valuetext={formatSpeed(clipSpeed(clip), tr.locale)}
            onChange={(e) => onChange({ speed: Number(e.target.value) }, "speed")}
          />
          <div role="group" aria-label={tr("Quick speeds")} className="flex flex-wrap gap-1">
            {SPEEDS.map((v) => (
              <Button key={v} size="sm" variant={clipSpeed(clip) === v ? "primary" : "secondary"} aria-pressed={clipSpeed(clip) === v} onClick={() => onChange({ speed: v })}>
                {formatSpeed(v, tr.locale)}
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted">{tr("Above 1× the clip plays faster and gets shorter; below, it plays in slow motion. Voices keep their pitch.")}</p>
        </div>
      )}
      {clip.kind === "video" && (
        source?.hasAudio ? (
          <Slider label={tr("Volume")} min={0} max={200} step={5} value={Math.round(clip.volume * 100)} format={(v) => `${v}%`} onChange={(e) => onChange({ volume: Number(e.target.value) / 100 }, "volume")} />
        ) : (
          <p className="text-sm text-muted">{tr("This clip has no sound.")}</p>
        )
      )}
      <Field label={tr("Picture")}>
        {({ id }) => (
          <Select id={id} value={clip.fit} onChange={(e) => onChange({ fit: e.target.value as Clip["fit"] })}>
            <option value="contain">{tr("Show it whole (bands if needed)")}</option>
            <option value="cover">{tr("Fill the frame (edges cropped)")}</option>
          </Select>
        )}
      </Field>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        <Checkbox label={tr("Fade in")} checked={clip.fadeIn} onChange={(e) => onChange({ fadeIn: e.target.checked })} />
        <Checkbox label={tr("Fade out")} checked={clip.fadeOut} onChange={(e) => onChange({ fadeOut: e.target.checked })} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={index === 0} icon={<ArrowLeft className="size-4" aria-hidden="true" />} onClick={() => onMove(-1)}>{tr("Earlier")}</Button>
        <Button size="sm" variant="secondary" disabled={index === count - 1} icon={<ArrowRight className="size-4" aria-hidden="true" />} onClick={() => onMove(1)}>{tr("Later")}</Button>
        <Button size="sm" variant="secondary" icon={<Scissors className="size-4" aria-hidden="true" />} onClick={onSplit}>{tr("Cut at playhead")}</Button>
        <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" aria-hidden="true" />} onClick={onRemove}>{tr("Delete")}</Button>
      </div>
    </>
  );
}

function CaptionPanel({ caption, total, now, onChange, onRemove }: { caption: Caption; total: number; now: () => number; onChange: (patch: Partial<Caption>, key?: string) => void; onRemove: () => void }) {
  const tr = useT();
  return (
    <>
      <PanelTitle>{tr("Text")}</PanelTitle>
      <Field label={tr("Text to show")}>
        {({ id }) => <Textarea id={id} rows={3} value={caption.text} onChange={(e) => onChange({ text: e.target.value }, "text")} />}
      </Field>
      <div className="flex flex-wrap items-end gap-2">
        <TimeField label={tr("Appears at")} value={caption.start} max={Math.max(0, caption.end - MIN_CLIP)} onChange={(s) => onChange({ start: s })} />
        <Button size="sm" variant="secondary" onClick={() => { const t = now(); if (caption.end - t >= MIN_CLIP) onChange({ start: t }); }}>{tr("Here")}</Button>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <TimeField label={tr("Disappears at")} value={caption.end} max={total} onChange={(s) => onChange({ end: Math.max(caption.start + MIN_CLIP, s) })} />
        <Button size="sm" variant="secondary" onClick={() => { const t = now(); if (t - caption.start >= MIN_CLIP) onChange({ end: t }); }}>{tr("Here")}</Button>
      </div>
      <Field label={tr("Position")}>
        {({ id }) => (
          <Select id={id} value={caption.place} onChange={(e) => onChange({ place: e.target.value as TextPlace })}>
            <option value="top">{tr("Top")}</option>
            <option value="middle">{tr("Middle")}</option>
            <option value="bottom">{tr("Bottom")}</option>
          </Select>
        )}
      </Field>
      <Slider label={tr("Size")} min={3} max={15} step={1} value={Math.round(caption.size * 100)} format={(v) => `${v}`} onChange={(e) => onChange({ size: Number(e.target.value) / 100 }, "size")} />
      <label className="flex items-center justify-between gap-2 text-sm font-semibold">
        {tr("Colour")}
        <input type="color" value={caption.color} onChange={(e) => onChange({ color: e.target.value }, "color")} className="h-8 w-12 cursor-pointer rounded border border-border-input bg-surface p-0.5" />
      </label>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        <Checkbox label={tr("Bold")} checked={caption.bold} onChange={(e) => onChange({ bold: e.target.checked })} />
        <Checkbox label={tr("Dark band behind")} checked={caption.box} onChange={(e) => onChange({ box: e.target.checked })} />
      </div>
      <div><Button size="sm" variant="ghost" icon={<Trash2 className="size-4" aria-hidden="true" />} onClick={onRemove}>{tr("Delete")}</Button></div>
    </>
  );
}

function MusicPanel({ music, source, onChange, onRemove }: { music: NonNullable<Project["music"]>; source: Loaded; onChange: (patch: Partial<NonNullable<Project["music"]>>, key?: string) => void; onRemove: () => void }) {
  const tr = useT();
  return (
    <>
      <PanelTitle>{tr("Music")}</PanelTitle>
      <p className="truncate text-sm text-secondary" title={source.file.name}>{source.file.name} · {formatTime(source.duration)}</p>
      <TimeField label={tr("Start the song at")} value={music.from} max={Math.max(0, source.duration - MIN_CLIP)} onChange={(s) => onChange({ from: s })} />
      <Slider label={tr("Volume")} min={0} max={200} step={5} value={Math.round(music.volume * 100)} format={(v) => `${v}%`} onChange={(e) => onChange({ volume: Number(e.target.value) / 100 }, "music-volume")} />
      <Checkbox label={tr("Fade out at the end")} checked={music.fadeOut} onChange={(e) => onChange({ fadeOut: e.target.checked })} />
      <p className="text-xs text-muted">{tr("Use music you have the right to use: songs from streaming apps are usually protected.")}</p>
      <div><Button size="sm" variant="ghost" icon={<Trash2 className="size-4" aria-hidden="true" />} onClick={onRemove}>{tr("Remove the music")}</Button></div>
    </>
  );
}

// Re-exported for tests that check what the preview shows.
export { captionsAt };
