"use client";

import { useGSAP } from "@gsap/react";
import { BaseEdge, getBezierPath, type Edge, type EdgeProps } from "@xyflow/react";
import gsap from "gsap";
import { useRef } from "react";
import { reduceMotion } from "@/lib/animations";

export type DependencyEdgeData = {
  tone: "healthy" | "warning" | "critical";
  active: boolean;
};

export type DependencyEdge = Edge<DependencyEdgeData, "dependency">;

const TONE_COLOR = {
  healthy: "rgba(161,161,170,0.42)",
  warning: "rgba(245,158,11,0.55)",
  critical: "rgba(239,68,68,0.6)",
} as const;

export function DependencyEdgeComponent({
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}: EdgeProps<DependencyEdge>) {
  const [path] = getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });
  const flowRef = useRef<SVGPathElement>(null);
  const tone = data?.tone ?? "healthy";

  useGSAP(
    () => {
      const element = flowRef.current;
      if (!element || reduceMotion()) return;
      gsap.to(element, {
        strokeDashoffset: -28,
        duration: tone === "critical" ? 0.85 : 1.9,
        repeat: -1,
        ease: "none",
      });
    },
    { dependencies: [tone], scope: flowRef },
  );

  return (
    <>
      <BaseEdge
        path={path}
        style={{
          stroke: tone === "critical" ? "rgba(239,68,68,0.16)" : "rgba(255,255,255,0.06)",
          strokeWidth: 1,
        }}
      />
      <path
        ref={flowRef}
        d={path}
        fill="none"
        stroke={TONE_COLOR[tone]}
        strokeWidth={1.2}
        strokeDasharray="4 10"
        strokeLinecap="round"
        className="react-flow__edge-path"
      />
    </>
  );
}
