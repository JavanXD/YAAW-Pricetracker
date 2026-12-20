import { t } from './i18n';

export function showToast(message: string, variant: 'info' | 'error' = 'info'): void {
  const el = document.createElement('div');
  const kind = variant === 'error' ? 'error' : 'info';
  el.className = `yaaw-app-toast yaaw-app-toast-${kind}`;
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
        <button type="button" class="secondary" id="yaaw-app-dialog-cancel">${t('dialog.cancel')}</button>
        <button type="button" class="primary" id="yaaw-app-dialog-ok">${t('dialog.ok')}</button>
      </div>`;
    document.body.appendChild(root);
  }
  return root;
}

export function promptDialog(options: {
  title: string;
  label: string;
  defaultValue?: string;
  inputType?: string;
}): Promise<string | null> {
  const root = ensureDialog();
  const title = root.querySelector('#yaaw-app-dialog-title')!;
  const body = root.querySelector('#yaaw-app-dialog-body')!;
  const input = root.querySelector<HTMLInputElement>('#yaaw-app-dialog-input')!;
  const ok = root.querySelector<HTMLButtonElement>('#yaaw-app-dialog-ok')!;
  const cancel = root.querySelector<HTMLButtonElement>('#yaaw-app-dialog-cancel')!;
  title.textContent = options.title;
  body.textContent = options.label;
  input.type = options.inputType ?? 'text';
  input.value = options.defaultValue ?? '';
  input.classList.remove('hidden');
  ok.className = 'primary';
  ok.textContent = t('dialog.save');
  root.classList.add('open');
  input.focus();
  input.select();
  return new Promise((resolve) => {
    const done = (value: string | null) => {
      root.classList.remove('open');
      input.classList.add('hidden');
      ok.removeEventListener('click', onOk);
      cancel.removeEventListener('click', onCancel);
      resolve(value);
    };
    const onOk = () => done(input.value.trim());
    const onCancel = () => done(null);
    ok.addEventListener('click', onOk);
    cancel.addEventListener('click', onCancel);
  });
}

export function confirmDialog(message: string, options?: { title?: string; danger?: boolean }): Promise<boolean> {
  const root = ensureDialog();
  const title = root.querySelector('#yaaw-app-dialog-title')!;
  const body = root.querySelector('#yaaw-app-dialog-body')!;
  const input = root.querySelector<HTMLInputElement>('#yaaw-app-dialog-input')!;
  const ok = root.querySelector<HTMLButtonElement>('#yaaw-app-dialog-ok')!;
  const cancel = root.querySelector<HTMLButtonElement>('#yaaw-app-dialog-cancel')!;
  title.textContent = options?.title ?? t('dialog.confirm');
  body.textContent = message;
  input.classList.add('hidden');
  ok.className = options?.danger ? 'danger' : 'primary';
  ok.textContent = t('dialog.confirm');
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