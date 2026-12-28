// 자체 점검·실험 결과를 보여 주는 패널. 결과 글자는 복사해서 VERIFICATION.md나 실험 기록에 붙일 수 있다.

export function showResults(title: string, text: string): void {
  let panel = document.getElementById('results');
  if (!panel) {
    panel = document.createElement('section');
    panel.id = 'results';
    panel.innerHTML =
      '<header><b></b><span><button type="button" data-act="copy">복사</button>' +
      '<button type="button" data-act="close">닫기</button></span></header><pre></pre>';
    panel.addEventListener('pointerdown', (e) => e.stopPropagation());
    panel.addEventListener('click', async (e) => {
      const act = (e.target as HTMLElement).dataset.act;
      const p = document.getElementById('results');
      if (!p) return;
      if (act === 'close') p.classList.remove('show');
      if (act === 'copy') {
        const btn = e.target as HTMLButtonElement;
        try {
          await navigator.clipboard.writeText(p.querySelector('pre')?.textContent ?? '');
          btn.textContent = '복사됨';
        } catch {
          btn.textContent = '복사 실패';
        }
        setTimeout(() => (btn.textContent = '복사'), 1500);
      }
    });
    document.body.appendChild(panel);
  }
  const b = panel.querySelector('b');
  const pre = panel.querySelector('pre');
  if (b) b.textContent = title;
  if (pre) pre.textContent = text;
  panel.classList.add('show');
  console.log(`[${title}]\n${text}`);
}
