"use client";

import { MotionConfig, motion, useAnimationControls } from "motion/react";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

export const MOTION_EASE = "easeOut" as const;
export const PRESS_TRANSITION = { type: "spring", stiffness: 420, damping: 30, mass: 0.5 } as const;

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function AppMotionProvider({ children }: { children: ReactNode }) {
  // "user" disables transform/layout animations for users who prefer reduced motion.
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

const DASHBOARD_PREFIXES = ["/dashboard", "/admin", "/operator"] as const;

function isDashboardPath(pathname: string): boolean {
  return DASHBOARD_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Reads the current pathname for the page transition. It lives in its own
 * Suspense boundary so the surrounding page content stays server-rendered
 * (Next.js requires runtime URL data to be wrapped in Suspense).
 */
function PathnameReporter({ onPathname }: { onPathname: (pathname: string) => void }) {
  const pathname = usePathname();
  useIsomorphicLayoutEffect(() => {
    if (pathname) onPathname(pathname);
  }, [pathname, onPathname]);
  return null;
}

/**
 * Fades page content in when navigating between top-level pages. The initial
 * load is rendered without animation so server-rendered content is visible
 * immediately and nothing is remounted. Dashboard shells animate their own
 * content so the sidebar and header stay stable.
 */
export function RouteTransition({ children }: { children: ReactNode }) {
  const [pathname, setPathname] = useState<string | null>(null);
  const controls = useAnimationControls();
  const previousPathname = useRef<string | null>(null);

  useIsomorphicLayoutEffect(() => {
    if (!pathname) return;
    const previous = previousPathname.current;
    if (previous === pathname) return;
    previousPathname.current = pathname;
    if (previous === null) return;
    if (isDashboardPath(pathname)) return;
    controls.set({ opacity: 0, y: 6 });
    void controls.start({ opacity: 1, y: 0, transition: { duration: 0.24, ease: MOTION_EASE } });
  }, [pathname, controls]);

  return (
    <>
      <Suspense fallback={null}>
        <PathnameReporter onPathname={setPathname} />
      </Suspense>
      <motion.div className="flex flex-1 flex-col" initial={false} animate={controls}>
        {children}
      </motion.div>
    </>
  );
}
