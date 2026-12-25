"use client";

import { useEffect } from "react";

/**
 * Plays the waiting animation of every `[data-reveal]` element once it scrolls into view (see
 * globals.css). It starts the animations rather than marking the elements: parts of a page hydrate
 * after this has run, and React would report attributes it did not render. One observer serves the
 * whole site, including content that arrives later.
 */
export function MotionObserver() {
  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains("motion")) return;
    const watched = new WeakSet<Element>();
    const inView = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue;
          inView.unobserve(target);
          // With its subtree: the bar inside a chart row grows along with the row.
          for (const animation of target.getAnimations({ subtree: true })) animation.play();
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    const watch = () => {
      for (const el of document.querySelectorAll("[data-reveal]")) {
        if (watched.has(el)) continue;
        watched.add(el);
        inView.observe(el);
      }
    };
    watch();
    const added = new MutationObserver((changes) => {
      if (changes.some((c) => c.addedNodes.length > 0)) watch();
    });
    added.observe(document.body, { childList: true, subtree: true });
    window.dispatchEvent(new Event("motion-ready"));
    return () => {
      inView.disconnect();
      added.disconnect();
    };
  }, []);
  return null;
}
