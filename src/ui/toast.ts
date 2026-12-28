// 화면 아래쪽에 잠깐 뜨는 안내 문구. 같은 문구는 한 번만 띄울 수 있게 once 옵션을 둔다.

const shown = new Set<string>();
let timer = 0;

export function toast(message: string, opts: { once?: boolean; ms?: number } = {}): void {
  if (opts.once) {
    if (shown.has(message)) return;
    shown.add(message);
  }
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  window.clearTimeout(timer);
  timer = window.setTimeout(() => el.classList.remove('show'), opts.ms ?? 2600);
}
