"use client";

import type { ComponentProps } from "react";

/**
 * A link to a section on this page that scrolls there every time it is
 * clicked (Next's <Link> ignores a hash you are already on).
 */
export function SectionLink({ to, onClick, ...rest }: { to: string } & ComponentProps<"a">) {
  return (
    <a
      href={`#${to}`}
      onClick={(e) => {
        onClick?.(e);
        const el = document.getElementById(to);
        if (!el || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
        history.replaceState(null, "", `#${to}`);
        // Move keyboard focus with the view, without a second jump.
        el.setAttribute("tabindex", "-1");
        el.focus({ preventScroll: true });
      }}
      {...rest}
    />
  );
}
