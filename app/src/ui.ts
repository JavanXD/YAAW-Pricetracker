export function showToast(message: string, variant: 'info' | 'error' = 'info'): void {
  const el = document.createElement('div');
  el.className = `yaaw-app-toast yaaw-app-toast-${variant}`;
  el.setAttribute('role', 'alert');
  el.textContent = message;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('visible'));
  window.setTimeout(() => {
    el.classList.remove('visible');
    window.setTimeout(() => el.remove(), 300);
  }, 6000);
}

function ensureDialog(): HTMLDivElement {
  let root = document.querySelector<HTMLDivElement>('#yaaw-app-dialog-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'yaaw-app-dialog-root';
    root.innerHTML = `
      <h2 id="yaaw-app-dialog-title"></h2>
      <p id="yaaw-app-dialog-body"></p>
      <input type="text" id="yaaw-app-dialog-input" class="hidden" />
      <div class="yaaw-app-dialog-actions">
        <button type="button" class="secondary" id="yaaw-app-dialog-cancel">Abbrechen</button>
        <button type="button" class="primary" id="yaaw-app-dialog-ok">OK</button>
      </div>`;
    document.body.appendChild(root);
  }
  return root;
}

export function confirmDialog(message: string, options?: { title?: string; danger?: boolean }): Promise<boolean> {
  const root = ensureDialog();
  const title = root.querySelector('#yaaw-app-dialog-title')!;
  const body = root.querySelector('#yaaw-app-dialog-body')!;
  const input = root.querySelector<HTMLInputElement>('#yaaw-app-dialog-input')!;
  const ok = root.querySelector<HTMLButtonElement>('#yaaw-app-dialog-ok')!;
  const cancel = root.querySelector<HTMLButtonElement>('#yaaw-app-dialog-cancel')!;
  title.textContent = options?.title ?? 'Bestätigen';
  body.textContent = message;
  input.classList.add('hidden');
  ok.className = options?.danger ? 'danger' : 'primary';
  ok.textContent = 'Bestätigen';
  root.classList.add('open');
  return new Promise((resolve) => {
    const done = (value: boolean) => {
      root.classList.remove('open');
      ok.removeEventListener('click', onOk);
      cancel.removeEventListener('click', onCancel);
      resolve(value);
    };
    const onOk = () => done(true);
    const onCancel = () => done(false);
    ok.addEventListener('click', onOk);
    cancel.addEventListener('click', onCancel);
  });
}