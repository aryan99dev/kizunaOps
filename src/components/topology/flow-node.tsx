"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { Boxes, Database, Globe2, Layers3 } from "lucide-react";
import { MiniSparkline } from "@/components/mini-sparkline";
import { cn } from "@/lib/utils";
import type { ServiceNode } from "@/lib/types";

export type ServiceNodeData = {
  service: ServiceNode;
  compact: boolean;
};

export type ServiceFlowNode = Node<ServiceNodeData, "service">;

const KIND_ICON = {
  edge: Globe2,
  service: Boxes,
  datastore: Database,
  cache: Layers3,
} as const;

const STATUS_COLOR = {
  healthy: "border-healthy/25 bg-healthy",
  degraded: "border-warning/30 bg-warning",
  critical: "border-critical/40 bg-critical",
  maintenance: "border-hairline-strong bg-dim",
} as const;

export function ServiceFlowNodeComponent({ data, selected }: NodeProps<ServiceFlowNode>) {
  const { service, compact } = data;
  const Icon = KIND_ICON[service.kind];
  const critical = service.status === "critical";

  return (
    <div
      className={cn(
        "group relative rounded-lg border bg-surface-1/95 px-3 py-2.5 backdrop-blur-sm transition-colors duration-200",
        critical ? "border-critical/45" : service.status === "degraded" ? "border-warning/35" : "border-hairline",
        selected && "border-grounded/70",
        compact ? "w-[168px]" : "w-[214px]",
      )}
    >
      {critical && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-8 -z-10 rounded-full bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.16),transparent_68%)]"
        />
      )}
      {service.status === "healthy" && !compact && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-8 -z-10 rounded-full bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.07),transparent_70%)]"
        />
      )}

      <Handle type="target" position={Position.Left} className="!bg-surface-3" />
      <Handle type="source" position={Position.Right} className="!bg-surface-3" />

      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="size-3.5 shrink-0 text-dim" strokeWidth={1.6} />
          <span className="truncate text-[12px] font-medium tracking-tight text-ink">{service.name}</span>
        </div>
        <span
          className={cn("mt-1 size-1.5 shrink-0 rounded-full", STATUS_COLOR[service.status])}
          aria-label={service.status}
        />
      </div>

      {!compact && (
        <p className="mt-0.5 truncate pl-5.5 text-[10.5px] text-dim" lang="ja">
          {service.nameJa}
        </p>
      )}

      <div className="mt-2 flex items-end justify-between gap-2">
        <div className="flex items-baseline gap-1">
          <span
            className={cn(
              "numeric text-[17px] leading-none",
              critical ? "text-critical" : service.status === "degraded" ? "text-warning" : "text-ink",
            )}
          >
            {service.latencyMs}
          </span>
          <span className="font-mono text-[9px] text-faint">ms</span>
        </div>
        <MiniSparkline
          values={service.sparkline}
          tone={critical ? "critical" : service.status === "degraded" ? "warning" : "healthy"}
          width={compact ? 56 : 72}
          height={compact ? 16 : 20}
        />
      </div>

      {!compact && (
        <div className="mt-2 flex items-center justify-between border-t border-hairline pt-1.5 font-mono text-[9px] text-faint">
          <span>{service.region.split(" · ")[0]}</span>
          <span className={service.errorRate > 1 ? "text-critical" : "text-dim"}>
            err {service.errorRate.toFixed(2)}%
          </span>
        </div>
      )}
    </div>
  );
}
