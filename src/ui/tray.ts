// 화면 아래의 가구 트레이와, 가구를 골랐을 때 뜨는 회전·삭제 도구 막대.

export interface TrayItem {
  id: string;
  label: string;
}

export interface TrayHandlers {
  onArm(id: string | null): void;
  onRotate(dir: 1 | -1): void;
  onDelete(): void;
}

export class Tray {
  armed: string | null = null;
  private readonly bar = document.createElement('nav');
  private readonly tool = document.createElement('div');
  private readonly toolLabel = document.createElement('span');

  constructor(items: TrayItem[], private readonly h: TrayHandlers) {
    this.bar.id = 'tray';
    this.bar.className = 'tool';
    this.bar.setAttribute('aria-label', '가구');
    for (const it of items) this.addButton(it);
    document.body.appendChild(this.bar);

    this.tool.id = 'selection';
    this.tool.className = 'tool';
    this.tool.append(this.toolLabel);
    const mk = (text: string, title: string, fn: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.title = title;
      b.addEventListener('click', fn);
      this.tool.append(b);
    };
    mk('⟲ 15°', '왼쪽으로 15° (R 키는 반대)', () => h.onRotate(1));
    mk('⟳ 15°', '오른쪽으로 15° (R 키)', () => h.onRotate(-1));
    mk('삭제', '삭제 (Delete 키)', () => h.onDelete());
    document.body.appendChild(this.tool);
  }

  addButton(it: TrayItem): void {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = it.label;
    b.dataset.id = it.id;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => this.arm(this.armed === it.id ? null : it.id));
    this.bar.append(b);
  }

  arm(id: string | null): void {
    this.armed = id;
    for (const b of this.bar.querySelectorAll<HTMLButtonElement>('button')) {
      b.setAttribute('aria-pressed', String(b.dataset.id === id));
    }
    this.h.onArm(id);
  }

  showSelection(label: string | null): void {
    this.tool.classList.toggle('show', label !== null);
    this.toolLabel.textContent = label ?? '';
  }
}
