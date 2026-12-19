"use client";

import { useEffect } from "react";

/**
 * Small site-wide behaviours that make every tool feel responsive, without touching each tool:
 * - Drop areas (dashed upload boxes) light up while a file is dragged over them.
 * - When a tool shows a result or an error below the fold, the page scrolls to it.
 */
export function InteractionPolish() {
  useEffect(() => {
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let active: Element | null = null;
    const dropZoneOf = (target: EventTarget | null) => (target instanceof Element ? target.closest(".border-dashed") : null);
    const clear = () => {
      active?.classList.remove("is-dragover");
      active = null;
    };
    const onDragOver = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      const zone = dropZoneOf(event.target);
      if (zone === active) return;
      clear();
      if (zone) {
        zone.classList.add("is-dragover");
        active = zone;
      }
    };
    const onDragLeave = (event: DragEvent) => {
      if (active && !(event.relatedTarget instanceof Node && active.contains(event.relatedTarget))) clear();
    };
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("dragleave", onDragLeave);
    document.addEventListener("drop", clear);

    const reveal = (element: Element) => {
      const rect = element.getBoundingClientRect();
      const visible = rect.top >= 64 && rect.top < window.innerHeight * 0.75;
      if (visible) return;
      const top = window.scrollY + rect.top - 88;
      window.scrollTo({ top, behavior: reduceMotion ? "auto" : "smooth" });
    };
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue;
          const target = node.matches('section[aria-live="polite"], [role="alert"]') ? node : node.querySelector('section[aria-live="polite"], [role="alert"]:not(:empty)');
          if (target && target.closest('[aria-label$=" tool"]') && (target.textContent ?? "").trim()) {
            window.setTimeout(() => reveal(target), 80);
            return;
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("dragleave", onDragLeave);
      document.removeEventListener("drop", clear);
      observer.disconnect();
    };
  }, []);
  return null;
}
