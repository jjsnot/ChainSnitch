import type {
  CaseEvent, CaseSnapshot, CaseSummary, CreateCase, DossierExport, Evidence, HealthResponse,
  PresetCase, ReplayInfo, SteerRequest,
} from "./contract.ts";

const events = {
  case_started: true, thought: true, tool_call: true, tool_result: true,
  evidence: true, graph_patch: true, steer: true, question: true, report: true,
  case_finished: true, error: true,
} satisfies Record<CaseEvent["type"], true>;

async function request<T>(url: string, data?: CreateCase | SteerRequest, headers?: Record<string, string>): Promise<T> {
  const response = await fetch(url, data && {
    method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error(`ChainSnitch HTTP ${response.status}: ${await response.text()}`);
  return response.status === 202 ? undefined as T : response.json();
}

export function caseApi(base = "/api") {
  const path = (id: string) => `${base}/cases/${encodeURIComponent(id)}`;
  return {
    health: () => request<HealthResponse>(base + "/health"),
    presets: () => request<PresetCase[]>(base + "/presets"),
    list: () => request<CaseSummary[]>(base + "/cases"),
    // grokKey: the investigator's own xAI key, used for this case only (X-XAI-Key header).
    // Without it the backend uses XAI_API_KEY from its .env.
    create: (input: CreateCase, grokKey?: string) =>
      request<{ case_id: string }>(base + "/cases", input, grokKey ? { "X-XAI-Key": grokKey } : undefined),
    snapshot: (id: string) => request<CaseSnapshot>(path(id)),
    evidence: (id: string, ev: string) => request<Evidence>(path(id) + "/evidence/" + encodeURIComponent(ev)),
    steer: (id: string, input: SteerRequest) => request<void>(path(id) + "/steer", input),
    dossier: (id: string) => request<DossierExport>(path(id) + "/dossier"),
    replays: () => request<ReplayInfo[]>(base + "/replays"),
    replay: (name: string) => request<CaseEvent[]>(base + "/replays/" + encodeURIComponent(name)),
    stream(id: string, receive: (event: CaseEvent) => void, disconnected?: () => void) {
      const source = new EventSource(path(id) + "/stream");
      const close = () => source.close();
      for (const name of Object.keys(events)) {
        source.addEventListener(name, message => {
          // Native network errors and SSE events named "error" are distinct.
          if (!(message instanceof MessageEvent)) {
            disconnected?.();
            return;
          }
          const event: CaseEvent = JSON.parse(message.data);
          if (event.type !== name || event.case_id !== id) {
            close();
            throw new Error("Unexpected SSE envelope");
          }
          if (event.type === "case_finished") close();
          receive(event);
        });
      }
      return close;
    },
  };
}
