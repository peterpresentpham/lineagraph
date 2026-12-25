import type { CSSProperties } from "react";

/**
 * Runs in <head>, before first paint: only visitors who accept motion get the `motion` class that
 * hides elements until they are reached. If the page's own script never arrives, it is taken off
 * again, so nothing stays hidden.
 */
export const motionInitScript = `try{if(matchMedia("(prefers-reduced-motion: no-preference)").matches){var c=document.documentElement.classList;c.add("motion");var t=setTimeout(function(){c.remove("motion")},8000);addEventListener("motion-ready",function(){clearTimeout(t)},{once:true})}}catch(e){}`;

/** Position in a group that appears one after another; pair it with `data-reveal`. */
export const order = (i: number) => ({ "--i": Math.min(i, 12) }) as CSSProperties;
