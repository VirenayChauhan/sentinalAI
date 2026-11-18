"use client";

import { useMemo } from "react";
import ReactFlow, {
  Background,
  BackgroundVariant,
  MarkerType,
  type Edge,
  type Node,
} from "reactflow";
import "reactflow/dist/style.css";

const COLORS: Record<string, string> = {
  idle: "#334155",
  attacking: "#f43f5e",
  degraded: "#f59e0b",
  patching: "#eab308",
  secure: "#34d399",
};

function ArenaNode({ data }: { data: Record<string, any> }) {
  return (
    <div className={`arena-node ${data.active ? "arena-node-active" : ""}`} style={{ borderColor: data.color }}>
      <div className="text-[9px] uppercase tracking-[0.22em]" style={{ color: data.color }}>
        {data.kind}
      </div>
      <div className="mt-1 text-[13px] font-semibold text-zinc-100">{data.label}</div>
      <div className="mt-0.5 text-[10px] text-zinc-500">{data.sub}</div>
      {data.badge ? (
        <div
          className="mt-2 inline-block border px-1.5 py-0.5 text-[9px] uppercase tracking-wider"
          style={{ borderColor: data.color, color: data.color }}
        >
          {data.badge}
        </div>
      ) : null}
    </div>
  );
}

const nodeTypes = { arena: ArenaNode };

export default function AttackGraph({
  nodeStates,
  technique,
}: {
  nodeStates: Record<string, string>;
  technique?: string;
}) {
  const redState = nodeStates.red ?? "idle";
  const apiState = nodeStates.api ?? "idle";
  const attacking = redState === "attacking";

  const nodes = useMemo<Node[]>(
    () => [
      {
        id: "red",
        type: "arena",
        position: { x: 0, y: 90 },
        data: {
          kind: "Adversary",
          label: "AGENT RED",
          sub: attacking ? "executing exploit chain" : "standing by",
          color: COLORS[redState] ?? COLORS.idle,
          active: attacking,
          badge: attacking ? technique : null,
        },
      },
      {
        id: "proxy",
        type: "arena",
        position: { x: 250, y: 90 },
        data: {
          kind: "Edge",
          label: "REVERSE PROXY",
          sub: "request inspection",
          color: attacking ? "#f59e0b" : COLORS.idle,
          active: attacking,
          badge: attacking ? "traffic" : null,
        },
      },
      {
        id: "api",
        type: "arena",
        position: { x: 500, y: 90 },
        data: {
          kind: "Workload",
          label: "TARGET API",
          sub: "fastapi · /api/v1",
          color: COLORS[apiState] ?? COLORS.idle,
          active: apiState === "degraded" || apiState === "patching",
          badge: apiState !== "idle" ? apiState : null,
        },
      },
      {
        id: "db",
        type: "arena",
        position: { x: 750, y: 90 },
        data: {
          kind: "Data",
          label: "FLAG STORE",
          sub: "sqlite · flags",
          color: apiState === "degraded" ? "#f43f5e" : apiState === "secure" ? "#34d399" : COLORS.idle,
          active: apiState === "degraded",
          badge: apiState === "degraded" ? "exfiltrated" : null,
        },
      },
    ],
    [redState, apiState, attacking, technique],
  );

  const edges = useMemo<Edge[]>(() => {
    const hot = "#f43f5e";
    const cold = "#3f3f46";
    const traffic = attacking ? hot : cold;
    return [
      {
        id: "red-proxy",
        source: "red",
        target: "proxy",
        animated: attacking,
        style: { stroke: traffic, strokeDasharray: "6 4" },
        markerEnd: { type: MarkerType.ArrowClosed, color: traffic },
      },
      {
        id: "proxy-api",
        source: "proxy",
        target: "api",
        animated: attacking,
        style: { stroke: traffic },
        markerEnd: { type: MarkerType.ArrowClosed, color: traffic },
      },
      {
        id: "api-db",
        source: "api",
        target: "db",
        animated: apiState === "degraded" || apiState === "secure",
        style: { stroke: apiState === "secure" ? "#34d399" : traffic },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: apiState === "secure" ? "#34d399" : traffic,
        },
      },
    ];
  }, [attacking, apiState]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      fitView
      fitViewOptions={{ padding: 0.25 }}
      proOptions={{ hideAttribution: true }}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      panOnDrag={false}
      zoomOnScroll={false}
      zoomOnPinch={false}
    >
      <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="#1c2430" />
    </ReactFlow>
  );
}
