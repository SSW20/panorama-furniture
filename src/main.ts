import './style.css';
import { App } from './app';

function $<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`element not found: ${selector}`);
  return el;
}

const loading = $<HTMLElement>('#loading');

const app = new App({
  canvas: $<HTMLCanvasElement>('#app'),
  hud: $<HTMLElement>('#hud'),
  minimap: $<HTMLElement>('#minimap'),
  loading,
});

app.start().catch((err: unknown) => {
  console.error(err);
  loading.textContent = `불러오기 실패: ${err instanceof Error ? err.message : String(err)}`;
  loading.classList.remove('hidden');
});

// 브라우저 콘솔에서 상태를 들여다볼 수 있게 노출한다(디버깅용).
(window as unknown as { app: App }).app = app;
