// ChainSnitch event contract: backend -> UI over SSE, and UI -> backend over HTTP.
// Copy this file into the frontend as-is. The backend mirrors it with Pydantic models.
// Amounts in wei are decimal strings: JSON numbers lose precision above 2^53.

export type ChainId = 1 | 43114; // Ethereum, Avalanche C-Chain

// ---------- graph ----------

export interface GraphNode {
  id: string;                 // "<chain>:<lowercase address>", e.g. "1:0x9fae…533f"
  chain: ChainId;
  address: string;
  label?: string;             // e.g. "Ronin Bridge Exploiter"
  label_source?: string;      // where the label comes from
  role: "seed" | "suspect" | "hop" | "exchange" | "unknown";
  status: "open" | "pruned" | "done";
  note?: string;              // Grok's short note, shown on hover
}

export interface GraphEdge {
  id: string;                 // "<ev_id>" for transfers, unique otherwise
  from: string;               // GraphNode.id
  to: string;                 // GraphNode.id
  chain: ChainId;
  // The six fields below come from the evidence record. They are absent on an
  // edge Grok drew without one (ev_ids empty).
  tx_hash?: string;
  block?: number;
  timestamp?: string;         // ISO 8601, UTC
  asset?: string;             // "ETH", "AVAX"
  amount_wei?: string;        // exact integer as string
  amount?: string;            // display string, e.g. "500 ETH"
  kind: "fact" | "hypothesis"; // UI: solid vs dashed
  reason?: "mixed_funds" | "unknown_balance" | string;
  ev_ids: string[];           // empty => Grok drew it without a record: UI renders it grey
  note?: string;
}

// graph_patch always carries complete objects. Grok never sends them: it calls
// update_graph with an ev_id, and the backend copies addresses, hash, block,
// time and amount from that evidence record (see docs/backend.md).
export type GraphOp =
  | { op: "upsert_node"; node: GraphNode }
  | { op: "upsert_edge"; edge: GraphEdge }
  | { op: "remove_node"; id: string }
  | { op: "remove_edge"; id: string };

// ---------- evidence ----------

export interface Evidence {
  ev_id: string;              // "EV-01", assigned by the backend, never by Grok
  kind: "transfer" | "balance" | "label" | "page";
  chain: ChainId;
  title: string;              // one line for the inspector header
  summary: Record<string, string | number>; // human-readable key facts
  sources: { url: string; fetched_at: string; sha256?: string }[];
  raw: unknown;               // original API responses, untouched
}

// ---------- SSE events ----------

interface Base<T extends string, D> {
  seq: number;                // strictly increasing per case
  t_ms: number;               // ms since case start, used for replay pacing
  case_id: string;
  type: T;
  data: D;
}

export type CaseEvent =
  | Base<"case_started", { chain: ChainId; seed: { tx_hash: string }; goal: string; model: string; mode: "live" | "replay" }>
  | Base<"thought", { step: number; text: string }>
  | Base<"tool_call", { step: number; call_id: string; tool: string; args: Record<string, unknown> }>
  | Base<"tool_result", { step: number; call_id: string; tool: string; ok: boolean; summary: string; ev_ids: string[]; error?: string }>
  | Base<"evidence", Evidence>
  | Base<"graph_patch", { step: number; actor: "agent" | "investigator"; ops: GraphOp[] }>
  | Base<"steer", SteerRequest>
  | Base<"question", { question_id: string; text: string; options?: string[] }>
  | Base<"report", { markdown: string; citations: { ev_id: string; ok: boolean }[] }>
  | Base<"case_finished", { status: "done" | "stopped" | "error"; steps: number; duration_ms: number; tokens?: number; cost_usd?: number }>
  | Base<"error", { message: string; recoverable: boolean }>;

// ---------- HTTP ----------

// POST /api/cases                         body CreateCase        -> { case_id }
// GET  /api/cases/{id}                    full snapshot          -> CaseSnapshot
// GET  /api/cases/{id}/stream             SSE: past events, then live (event: <type>, data: CaseEvent)
// GET  /api/cases/{id}/evidence/{ev_id}   one record with raw    -> Evidence
// POST /api/cases/{id}/steer              body SteerRequest      -> 202, echoed as a "steer" event
// GET  /api/replays                       recorded live runs     -> ReplayInfo[]
// GET  /api/replays/{name}                one recorded run       -> CaseEvent[]

export interface ReplayInfo {
  name: string;               // file name in recordings/, e.g. "ronin"
  title: string;
  chain: ChainId;
  seed_tx: string;
  recorded_at: string;        // ISO 8601
  model: string;
  steps: number;
}

export interface CreateCase {
  chain: ChainId;
  tx_hash: string;
  goal?: string;
  replay?: string;            // e.g. "ronin": stream a recorded live run instead of calling Grok
}

export interface SteerRequest {
  action: "message" | "deep_dive" | "prune" | "pin" | "answer" | "stop";
  node_id?: string;
  edge_id?: string;
  ev_id?: string;
  question_id?: string;
  text?: string;
}

export interface CaseSnapshot {
  case_id: string;
  status: "running" | "waiting" | "done" | "stopped" | "error";
  nodes: GraphNode[];
  edges: GraphEdge[];
  evidence: Pick<Evidence, "ev_id" | "kind" | "title">[];
  events: CaseEvent[];
  report?: string;
}
