// Seconds of visible playback. Both the renderer and tests sample this clock.
export const duration = 7;
function smooth(t, start, end) {
  const x = Math.max(0, Math.min(1, (t-start)/(end-start)));
  return x*x*x*(10+x*(6*x-15));
}

export function reveal(t) {
  return {
    light: .18 + .82 * smooth(t, 0, 2.45),
    lamps: smooth(t, .8, 1.8),
    distance: 1 + .095 * (1-smooth(t, 1.35, 4.65)),
    arc: -.245 * (1-smooth(t, 2.75, duration)),
    rise: .085 * (1-smooth(t, 1, 6.5)),
    done: t >= duration
  };
}

export function playback() {
  let last = null;
  let paused = false;
  let visible = true;
  let state = 'SHOWROOM_IDLE';
  return {
    get state() { return !visible ? 'OFFSCREEN' : paused ? 'PAUSED' : state; },
    get active() { return visible && !paused; },
    get paused() { return paused; },
    enter(next) { state = next; last = null; paused = false; },
    phase(next) { state = next; },
    pause(value) { paused = value; last = null; },
    visibility(value) { visible = value; last = null; },
    delta(now, interval) {
      if (!this.active) return null;
      const ms = last === null ? 0 : now-last;
      if (last !== null && ms < interval-1) return null;
      last = now;
      return ms/1000;
    }
  };
}
