import { walk } from "../shared/echo.js";

// Rebuild movement from the last input actually simulated by the room.
// Clock units are simulation seconds. RTT is for diagnostics only.
export function prediction(map) {
  const log = [];
  let seq = 0,
    latest = 0,
    next = null,
    fresh = false,
    floor = 0;
  const offset = { x: 0, y: 0, z: 0 };
  function clear() {
    log.length = 0;
    next = null;
    offset.x = offset.y = offset.z = 0;
  }
  return {
    reset() {
      clear();
      latest = 0;
      seq = 0;
      floor = 0;
      fresh = true;
    },
    input(keys, time) {
      const input = { ...keys, seq: ++seq };
      log.push({ input, time });
      while (log.length > 120 || time - log[0].time > 4) log.shift();
      return input;
    },
    receive(state) {
      if (state.seq != null && (state.seq < latest || state.seq > seq)) return;
      latest = state.seq ?? 0;
      next = state;
    },
    reconcile(p, w, time) {
      if (!next) return;
      const state = next;
      next = null;
      const { seq: ack, held, ...base } = state;
      if (
        fresh ||
        base.cave !== p.cave ||
        base.warp !== p.warp ||
        !base.hero.hp
      ) {
        floor = seq;
        clear();
        fresh = false;
        Object.assign(p, base);
        return;
      }
      const index = log.findIndex((r) => r.input.seq === ack);
      // Don't replay movement from before a respawn. If the lag outlasts
      // our buffer, still accept authoritative updates without replay.
      if (index < 0 && ack != null && (ack <= floor || !log.length)) return;
      if (index > 0) log.splice(0, index);
      // A repeated acknowledgement has already consumed some of this keypress.
      if (index >= 0) {
        const start = log[0].time + held / 40;
        for (let i = 0; i < log.length; i++) {
          const r = log[i],
            t = Math.max(r.time, start);
          const length = (log[i + 1]?.time ?? time) - t;
          if (length <= 0) continue;
          const n = Math.ceil(length * 40);
          for (let j = 0; j < n; j++) {
            walk(
              map,
              w,
              base,
              {
                ...r.input,
                jump: i > 0 && j === 0 && r.time >= start && r.input.jump,
              },
              length / n,
            );
          }
        }
      }
      // Only the visual offset is smoothed. Physics stays authoritative.
      for (const k of ["x", "y", "z"]) offset[k] += p[k] - base[k];
      Object.assign(p, base);
    },
    display(p, dt, out) {
      const d = Math.hypot(offset.x, offset.y, offset.z);
      const scale = d > 0 ? Math.max(Math.exp(-10 * dt), 1 - (6 * dt) / d) : 0;
      for (const k of ["x", "y", "z"]) out[k] = p[k] + (offset[k] *= scale);
      return out;
    },
  };
}
