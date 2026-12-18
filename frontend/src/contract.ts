// One source of truth for both the browser and the local replay server.
export type * from "../../contract/types.ts";
import type { CaseEvent, CaseSnapshot, GraphOp } from "../../contract/types.ts";

// The header fields are placeholders until case_started fills them in.
export function emptyCase(case_id: string): CaseSnapshot {
  return {
    case_id, chain: 1, seed_tx: "", goal: "", model: "", mode: "live",
    status: "running", nodes: [], edges: [], evidence: [], events: [],
  };
}

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some(x => x.id === item.id)
    ? items.map(x => x.id === item.id ? item : x)
    : [...items, item];
}

function applyOperation(state: CaseSnapshot, op: GraphOp) {
  switch (op.op) {
    case "upsert_node":
      state.nodes = upsert(state.nodes, op.node);
      break;
    case "upsert_edge":
      state.edges = upsert(state.edges, op.edge);
      break;
    case "remove_edge":
      state.edges = state.edges.filter(edge => edge.id !== op.id);
      break;
    case "remove_node":
      state.nodes = state.nodes.filter(node => node.id !== op.id);
      state.edges = state.edges.filter(edge => edge.from !== op.id && edge.to !== op.id);
      break;
  }
}

// Safe to use with React's useReducer. Only graph_patch changes the graph,
// never a proposed update_graph call in the agent log.
export function applyEvent(previous: CaseSnapshot, event: CaseEvent): CaseSnapshot {
  if (event.case_id !== previous.case_id) throw new Error("Wrong case");
  const last = previous.events.at(-1);
  if (last && event.seq <= last.seq) return previous;
  if (last?.type === "case_finished") throw new Error("Case already finished");
  const state = { ...previous, events: [...previous.events, event] };
  switch (event.type) {
    case "case_started": {
      const { chain, seed, goal, model, mode } = event.data;
      Object.assign(state, { chain, seed_tx: seed.tx_hash, seed_address: seed.address, goal, model, mode });
      break;
    }
    case "evidence": {
      const { ev_id, kind, chain, title } = event.data;
      if (state.evidence.some(item => item.ev_id === ev_id)) throw new Error("Duplicate evidence");
      state.evidence = [...state.evidence, { ev_id, kind, chain, title }];
      break;
    }
    case "graph_patch":
      for (const op of event.data.ops) applyOperation(state, op);
      break;
    case "question":
      state.status = "waiting";
      state.pending_question = event.data;
      break;
    case "steer":
      if (event.data.question_id) {
        state.status = "running";
        delete state.pending_question;
      }
      break;
    case "report":
      state.report = event.data;
      break;
    case "error":
      if (!event.data.recoverable) state.status = "error";
      break;
    case "case_finished":
      state.status = event.data.status;
      delete state.pending_question;
      break;
  }
  return state;
}
