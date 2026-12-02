"use client";

import { useGSAP } from "@gsap/react";
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  type EdgeTypes,
  type NodeMouseHandler,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useRef } from "react";
import { pulseNode } from "@/lib/animations";
import type { ServiceNode } from "@/lib/types";
import { DependencyEdgeComponent, type DependencyEdge } from "@/components/topology/flow-edge";
import { ServiceFlowNodeComponent, type ServiceFlowNode } from "@/components/topology/flow-node";

const NODE_TYPES: NodeTypes = { service: ServiceFlowNodeComponent };
const EDGE_TYPES: EdgeTypes = { dependency: DependencyEdgeComponent };

const POSITIONS: Record<string, { x: number; y: number }> = {
  "api-gateway": { x: 40, y: 180 },
  "auth-service": { x: 330, y: 40 },
  "japan-payment-relay": { x: 330, y: 320 },
  "postgres-primary": { x: 650, y: 120 },
  "redis-cache": { x: 650, y: 380 },
};

const DEPENDENCIES: { source: string; target: string }[] = [
  { source: "api-gateway", target: "auth-service" },
  { source: "api-gateway", target: "japan-payment-relay" },
  { source: "auth-service", target: "postgres-primary" },
  { source: "auth-service", target: "redis-cache" },
  { source: "japan-payment-relay", target: "postgres-primary" },
  { source: "japan-payment-relay", target: "redis-cache" },
];

export function TopologyCanvas({
  services,
  selectedServiceId,
  onSelect,
  compact = false,
  pulse,
}: {
  services: ServiceNode[];
  selectedServiceId?: string;
  onSelect?: (serviceId: string) => void;
  compact?: boolean;
  pulse?: { serviceId: string; at: number } | null;
}) {
  const scope = useRef<HTMLDivElement>(null);

  const nodes: ServiceFlowNode[] = services.map((service) => ({
    id: service.id,
    type: "service",
    position: POSITIONS[service.id] ?? { x: 0, y: 0 },
    data: { service, compact },
    selected: selectedServiceId === service.id,
    draggable: !compact,
    connectable: false,
  }));

  const serviceById = new Map(services.map((service) => [service.id, service]));
  const edges: DependencyEdge[] = DEPENDENCIES.filter(
    (dependency) => serviceById.has(dependency.source) && serviceById.has(dependency.target),
  ).map((dependency) => {
    const target = serviceById.get(dependency.target);
    const source = serviceById.get(dependency.source);
    const tone =
      target?.status === "critical" || source?.status === "critical"
        ? "critical"
        : target?.status === "degraded" || source?.status === "degraded"
          ? "warning"
          : "healthy";
    return {
      id: `${dependency.source}->${dependency.target}`,
      type: "dependency",
      source: dependency.source,
      target: dependency.target,
      data: { tone, active: true },
    };
  });

  useGSAP(
    () => {
      if (!scope.current || compact) return;
      const rendered = scope.current.querySelectorAll<HTMLElement>(".react-flow__node");
      rendered.forEach((node, index) => {
        node.style.animationDelay = `${index * 40}ms`;
      });
    },
    { scope, dependencies: [compact] },
  );

  useGSAP(
    () => {
      if (!pulse || !scope.current) return;
      const selector = `.react-flow__node[data-id="${pulse.serviceId}"]`;
      const frame = requestAnimationFrame(() => {
        pulseNode(scope.current?.querySelector(selector) ?? null);
      });
      return () => cancelAnimationFrame(frame);
    },
    { scope, dependencies: [pulse?.at] },
  );

  const handleNodeClick: NodeMouseHandler = (_event, node) => {
    onSelect?.(node.id);
  };

  return (
    <div ref={scope} className="relative h-full w-full">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_28%_38%,rgba(99,102,241,0.07),transparent_58%),radial-gradient(ellipse_at_78%_68%,rgba(16,185,129,0.05),transparent_55%)]"
      />
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        onNodeClick={handleNodeClick}
        fitView
        fitViewOptions={{ padding: compact ? 0.18 : 0.22 }}
        proOptions={{ hideAttribution: false }}
        nodesDraggable={!compact}
        nodesConnectable={false}
        elementsSelectable={!compact}
        panOnDrag={!compact}
        zoomOnScroll={!compact}
        zoomOnDoubleClick={!compact}
        preventScrolling={!compact}
        minZoom={0.55}
        maxZoom={1.4}
        className="[&_.react-flow__pane]:cursor-default"
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="rgba(255,255,255,0.10)" />
      </ReactFlow>
    </div>
  );
}
