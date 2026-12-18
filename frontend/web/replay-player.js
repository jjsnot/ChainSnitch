// @ts-check
// Plays a recorded run in the browser, paced by t_ms at 1×, 2× or instantly.
// Steering follows the same rules as dev/replay.ts: stop always works, and
// while waiting only the recorded answer continues the run.

/** @typedef {import("/src/contract.ts").CaseEvent} CaseEvent */
/** @typedef {import("/src/contract.ts").SteerRequest} SteerRequest */

export class ReplayPlayer {
  /**
   * @param {CaseEvent[]} recording
   * @param {(event: CaseEvent) => void} emit
   */
  constructor(recording, emit) {
    this.recording = recording;
    this.emitEvent = emit;
    this.index = 0;          // next recording entry to play
    this.seq = 0;            // last emitted seq
    this.clock = 0;          // virtual ms since case start
    this.rate = 1;
    this.lastReal = performance.now();
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    this.timer = undefined;
    this.finished = false;
    this.waiting = false;
  }

  get caseId() {
    return this.recording[0]?.case_id ?? "replay";
  }

  /** Advance the virtual clock to now. */
  tick() {
    const now = performance.now();
    if (this.rate !== Infinity) this.clock += (now - this.lastReal) * this.rate;
    this.lastReal = now;
  }

  /** @param {CaseEvent} event */
  push(event) {
    this.seq = event.seq;
    if (event.type === "question") this.waiting = true;
    if (event.type === "steer" && event.data.question_id) this.waiting = false;
    if (event.type === "case_finished") this.finished = true;
    this.emitEvent(event);
  }

  schedule() {
    clearTimeout(this.timer);
    if (this.finished) return;
    const next = this.recording[this.index];
    if (!next) return;
    this.tick();
    const due = this.rate === Infinity ? 0 : Math.max(0, (next.t_ms - this.clock) / this.rate);
    this.timer = setTimeout(() => {
      this.tick();
      if (this.rate === Infinity) this.clock = Math.max(this.clock, next.t_ms);
      this.index++;
      this.push(next);
      this.schedule();
    }, due);
  }

  play() {
    this.lastReal = performance.now();
    this.schedule();
  }

  /** @param {number} rate 1, 2 or Infinity */
  setRate(rate) {
    this.tick();
    this.rate = rate;
    this.schedule();
  }

  /**
   * @param {SteerRequest} input
   * @returns {{ ok: true } | { ok: false, message: string }}
   */
  steer(input) {
    if (this.finished) return { ok: false, message: "The case has finished." };
    this.tick();
    const last = this.recording[this.index - 1];
    const next = this.recording[this.index];
    const t_ms = Math.max(last?.t_ms ?? 0, Math.round(this.clock));
    const base = { case_id: this.caseId, t_ms };

    if (input.action === "stop") {
      clearTimeout(this.timer);
      this.push({ ...base, seq: this.seq + 1, type: "steer", data: input });
      const steps = this.recording.slice(0, this.index).filter(e => e.type === "thought").length;
      this.push({ ...base, seq: this.seq + 1, type: "case_finished", data: { status: "stopped", steps, duration_ms: t_ms } });
      return { ok: true };
    }

    if (this.waiting && next?.type === "steer") {
      const dive = input.action === "deep_dive" && input.node_id === next.data.node_id;
      const answer = input.action === "answer" && input.text === next.data.text;
      if (dive || answer) {
        clearTimeout(this.timer);
        this.index++;
        this.push({ ...next, ...base, data: { ...input, question_id: next.data.question_id } });
        this.schedule();
        return { ok: true };
      }
    }
    return { ok: false, message: "A replay follows the recorded branch: use Stop, or the recorded answer while the agent waits." };
  }

  dispose() {
    clearTimeout(this.timer);
  }
}
