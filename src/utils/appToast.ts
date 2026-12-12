/** بازخورد یکدست — بنر کوتاه سراسری */
export type ToastKind = 'ok' | 'err' | 'info';

export type AppToast = {
  id: string;
  kind: ToastKind;
  text: string;
  at: number;
};

let listeners: Array<(t: AppToast | null) => void> = [];
let current: AppToast | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

export function subscribeToast(fn: (t: AppToast | null) => void): () => void {
  listeners.push(fn);
  return () => {
    listeners = listeners.filter((x) => x !== fn);
  };
}

export function showToast(text: string, kind: ToastKind = 'info', ms = 2800): void {
  current = { id: `t-${Date.now()}`, kind, text, at: Date.now() };
  listeners.forEach((fn) => fn(current));
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    current = null;
    listeners.forEach((fn) => fn(null));
  }, ms);
}
