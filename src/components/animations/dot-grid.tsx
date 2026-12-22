"use client";

import { useEffect, useRef } from "react";

/**
 * Fixed full-screen dot grid behind every public page.
 *  - very faint, translucent square dots on a 14px grid, fainter toward the middle where the content sits;
 *  - a corner of brand-green dots at the top left;
 *  - no dots under text or forms: any dot that would sit behind a line of text (plus a little air around it), or anywhere on a form, is left out, so copy stays readable;
 *  - a tail behind the cursor: dots near its path light up brand green and fade out over about a second.
 * Idle, it paints once and stops. It only animates while a tail is fading, and not at all with reduced motion.
 */

const PITCH = 14; // px between dot centres
const SIZE = 2; // px, square dots
const RADIUS = 48; // px, how far the tail reaches either side of the path
const LIFE = 1100; // ms a tail point takes to fade out
const MAX_POINTS = 220;
const TEXT_AIR = 9; // px of clear space kept around every line of text, form and field

type Trail = { x: number; y: number; t: number };

export function DotGrid() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const root = document.documentElement;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let w = 0;
    let h = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let base = new Float32Array(0); // resting alpha per dot (before theme colour)
    let corner = new Float32Array(0); // green corner strength per dot
    let heat = new Float32Array(0); // tail strength per dot, rebuilt every frame
    let blocked = new Uint8Array(0); // 1 where a dot would sit behind text or a form
    let textSig = "";
    let trail: Trail[] = [];
    let raf = 0;
    let last: { x: number; y: number } | null = null;

    const light = () => root.getAttribute("data-theme") === "light";

    const layout = () => {
      w = root.clientWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      cols = Math.ceil(w / PITCH);
      rows = Math.ceil(h / PITCH);
      base = new Float32Array(cols * rows);
      corner = new Float32Array(cols * rows);
      heat = new Float32Array(cols * rows);
      blocked = new Uint8Array(cols * rows);
      textSig = "";
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = (c + 0.5) * PITCH;
          const y = (r + 0.5) * PITCH;
          // fainter toward the middle (an ellipse around 50% / 38% of the screen), full strength at the edges
          const d = Math.min(1, Math.hypot((x - w * 0.5) / (w * 0.75), (y - h * 0.38) / (h * 0.65)));
          base[r * cols + c] = 0.35 + 0.65 * d;
          // brand-green corner, fading out over about 440px from the top left
          corner[r * cols + c] = Math.max(0, 1 - Math.hypot(x, y) / 440);
        }
      }
    };

    /** Marks every dot that falls behind (or right next to) a form, a field or a line of text currently on screen. Returns true if anything moved. */
    const scanText = () => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => {
          if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          const tag = n.parentElement?.tagName;
          if (!tag || tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" || tag === "CANVAS") return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        },
      });
      const range = document.createRange();
      const next = new Uint8Array(cols * rows);
      let sig = "";
      const block = (rc: DOMRect) => {
        if (rc.width < 1 || rc.height < 1 || rc.bottom < 0 || rc.top > h || rc.right < 0 || rc.left > w) return;
        const c0 = Math.max(0, Math.floor((rc.left - TEXT_AIR) / PITCH));
        const c1 = Math.min(cols - 1, Math.floor((rc.right + TEXT_AIR) / PITCH));
        const r0 = Math.max(0, Math.floor((rc.top - TEXT_AIR) / PITCH));
        const r1 = Math.min(rows - 1, Math.floor((rc.bottom + TEXT_AIR) / PITCH));
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) next[r * cols + c] = 1;
        sig += `${c0},${r0},${c1},${r1};`;
      };
      // placeholders and typed values are not text nodes, and fields are see-through, so clear whole forms
      for (const el of document.querySelectorAll("form, input, textarea, select")) block(el.getBoundingClientRect());
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        range.selectNodeContents(n);
        for (const rc of range.getClientRects()) block(rc);
      }
      if (sig === textSig) return false;
      textSig = sig;
      blocked = next;
      return true;
    };

    const draw = (now: number) => {
      const ink = light() ? "0,0,0" : "255,255,255";
      const brand = light() ? "#4c6900" : "#A4DD00";
      const s = Math.max(1, Math.round(SIZE * dpr));
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // the tail: every recent cursor point warms the dots around it
      heat.fill(0);
      trail = trail.filter((p) => now - p.t < LIFE);
      for (const p of trail) {
        const life = Math.pow(1 - (now - p.t) / LIFE, 1.4);
        const c0 = Math.max(0, Math.floor((p.x - RADIUS) / PITCH));
        const c1 = Math.min(cols - 1, Math.ceil((p.x + RADIUS) / PITCH));
        const r0 = Math.max(0, Math.floor((p.y - RADIUS) / PITCH));
        const r1 = Math.min(rows - 1, Math.ceil((p.y + RADIUS) / PITCH));
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            const d = Math.hypot((c + 0.5) * PITCH - p.x, (r + 0.5) * PITCH - p.y);
            if (d >= RADIUS) continue;
            const v = (1 - d / RADIUS) ** 1.1 * life;
            const i = r * cols + c;
            if (v > heat[i]) heat[i] = v;
          }
        }
      }

      // resting dots: translucent, so the page colour and glow show through
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          if (blocked[i]) continue;
          const x = Math.round((c + 0.5) * PITCH * dpr - s / 2);
          const y = Math.round((r + 0.5) * PITCH * dpr - s / 2);
          const a = 0.05 * base[i] * (1 - Math.min(1, heat[i] * 1.2));
          if (a > 0.004) {
            ctx.fillStyle = `rgba(${ink},${a.toFixed(3)})`;
            ctx.fillRect(x, y, s, s);
          }
          const g = Math.max(corner[i] * 0.5, heat[i]);
          if (g > 0.02) {
            ctx.globalAlpha = Math.min(1, g);
            ctx.fillStyle = brand;
            // the hotter a dot, the bigger its square, like the reference
            const gs = s + Math.round(dpr * heat[i] * 2.2);
            const off = Math.round((gs - s) / 2);
            ctx.fillRect(x - off, y - off, gs, gs);
            ctx.globalAlpha = 1;
          }
        }
      }
      return trail.length > 0;
    };

    const frame = (now: number) => {
      raf = 0;
      if (draw(now)) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onMove = (e: PointerEvent) => {
      if (reduceMotion.matches) return;
      const now = performance.now();
      const to = { x: e.clientX, y: e.clientY };
      const from = last ?? to;
      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      const steps = Math.max(1, Math.ceil(dist / 6)); // fill the gap so a fast swipe leaves no holes
      for (let k = 1; k <= steps; k++) {
        const f = k / steps;
        trail.push({ x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f, t: now });
      }
      if (trail.length > MAX_POINTS) trail = trail.slice(-MAX_POINTS);
      last = to;
      kick();
    };
    const onLeave = () => {
      last = null;
    };
    const redraw = () => {
      layout();
      scanText();
      draw(performance.now());
      if (trail.length) kick();
    };
    // text moves when the page scrolls, reveals, or changes, so re-check now and then and repaint only if something shifted
    let scanTimer = 0;
    const rescan = () => {
      scanTimer = 0;
      if (scanText()) kick();
    };
    const soon = () => {
      if (!scanTimer) scanTimer = window.setTimeout(rescan, 60);
    };
    const poll = window.setInterval(() => {
      if (!document.hidden) soon();
    }, 400);

    layout();
    scanText();
    draw(performance.now());
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", redraw);
    window.addEventListener("scroll", soon, { passive: true, capture: true });
    const content = new MutationObserver(soon);
    content.observe(document.body, { childList: true, characterData: true, subtree: true });
    const theme = new MutationObserver(redraw);
    theme.observe(root, { attributes: true, attributeFilter: ["data-theme"] });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", redraw);
      window.removeEventListener("scroll", soon, true);
      window.clearInterval(poll);
      window.clearTimeout(scanTimer);
      content.disconnect();
      theme.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="site-dots" />;
}
