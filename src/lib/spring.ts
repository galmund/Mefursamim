export type SpringConfig = { damping?: number; response?: number; velocity?: number };

export const SNAPPY: SpringConfig = { damping: 1, response: 0.3 };
export const MOMENTUM: SpringConfig = { damping: 0.82, response: 0.32 };

export const prefersReducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export class Spring {
  value: number;
  velocity = 0;
  private target: number;
  private stiffness = 0;
  private friction = 0;
  private frame = 0;
  private last = 0;
  private resolve: (() => void) | null = null;

  constructor(
    initial: number,
    private onUpdate: (value: number) => void,
  ) {
    this.value = initial;
    this.target = initial;
  }

  get animating() {
    return this.frame !== 0;
  }

  jump(value: number) {
    this.stop();
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.onUpdate(value);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.resolve?.();
    this.resolve = null;
  }

  to(target: number, { damping = 1, response = 0.35, velocity }: SpringConfig = {}): Promise<void> {
    this.stop();
    if (prefersReducedMotion()) {
      this.jump(target);
      return Promise.resolve();
    }
    this.target = target;
    if (velocity !== undefined) this.velocity = velocity;
    this.stiffness = (2 * Math.PI / response) ** 2;
    this.friction = (4 * Math.PI * damping) / response;
    this.last = performance.now();
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.frame = requestAnimationFrame(this.step);
    });
  }

  private step = (now: number) => {
    let dt = Math.min((now - this.last) / 1000, 1 / 30);
    this.last = now;
    while (dt > 0) {
      const h = Math.min(dt, 1 / 240);
      const force = -this.stiffness * (this.value - this.target) - this.friction * this.velocity;
      this.velocity += force * h;
      this.value += this.velocity * h;
      dt -= h;
    }
    if (Math.abs(this.velocity) < 2 && Math.abs(this.value - this.target) < 0.3) {
      this.value = this.target;
      this.velocity = 0;
      this.onUpdate(this.value);
      this.frame = 0;
      this.resolve?.();
      this.resolve = null;
      return;
    }
    this.onUpdate(this.value);
    this.frame = requestAnimationFrame(this.step);
  };
}

export function project(velocity: number, decelerationRate = 0.99) {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

export function rubberband(overshoot: number, dimension: number, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

export class VelocityTracker {
  private samples: { t: number; v: number }[] = [];

  reset() {
    this.samples = [];
  }

  add(value: number) {
    const t = performance.now();
    this.samples.push({ t, v: value });
    while (this.samples.length > 2 && t - this.samples[0].t > 100) this.samples.shift();
  }

  velocity() {
    if (this.samples.length < 2) return 0;
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    const dt = (last.t - first.t) / 1000;
    if (dt <= 0 || performance.now() - last.t > 80) return 0;
    return (last.v - first.v) / dt;
  }
}

export function haptic(pattern: number | number[] = 8) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
}
