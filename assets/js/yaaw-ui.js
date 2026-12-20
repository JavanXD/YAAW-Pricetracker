/**
 * Accessible toasts and dialogs (replaces alert/confirm/prompt).
 */
(function (global) {
    var toastStack = null;
    var dialogRoot = null;

    function ensureToastStack() {
        if (toastStack) {
            return toastStack;
        }
        toastStack = document.createElement('div');
        toastStack.className =
            'toast-container position-fixed top-0 start-50 translate-middle-x p-3 yaaw-toast-stack';
        toastStack.setAttribute('aria-live', 'polite');
        toastStack.setAttribute('aria-atomic', 'true');
        document.body.appendChild(toastStack);
        return toastStack;
    }

    function toast(message, variant) {
        var text = message == null ? '' : String(message);
        if (text === '') {
            return;
        }
        var stack = ensureToastStack();
        var el = document.createElement('div');
        var kind = variant === 'danger' ? 'yaaw-toast-danger' : variant === 'success' ? 'yaaw-toast-success' : '';
        el.className = 'toast yaaw-toast align-items-center border-0 shadow ' + kind;
        el.setAttribute('role', 'alert');
        el.setAttribute('aria-live', 'assertive');
        el.setAttribute('aria-atomic', 'true');

        var flex = document.createElement('div');
        flex.className = 'd-flex';

        var body = document.createElement('div');
        body.className = 'toast-body';
        body.textContent = text;

        var close = document.createElement('button');
        close.type = 'button';
        close.className = 'btn-close me-2 m-auto';
        close.setAttribute('data-bs-dismiss', 'toast');
        close.setAttribute(
            'aria-label',
            global.yaawI18n && global.yaawI18n.t ? global.yaawI18n.t('toast.close') : 'Schließen'
        );

        flex.appendChild(body);
        flex.appendChild(close);
        el.appendChild(flex);
        stack.appendChild(el);

        if (global.bootstrap && global.bootstrap.Toast) {
            var instance = global.bootstrap.Toast.getOrCreateInstance(el, {
                delay: 6500,
                animation: true,
            });
            el.addEventListener('hidden.bs.toast', function () {
                el.remove();
            });
            instance.show();
        } else {
            el.classList.add('show');
            setTimeout(function () {
                el.remove();
            }, 6500);
        }
    }

    var DIALOG_MARKUP =
        '<div class="modal yaaw-modal" id="yaawConfirmModal" tabindex="-1" aria-hidden="true">' +
        '  <div class="modal-dialog modal-dialog-centered">' +
        '    <div class="modal-content yaaw-dialog-content">' +
        '      <div class="modal-header border-0 pb-0">' +
        '        <h2 class="modal-title h5" id="yaawConfirmTitle">Bestätigen</h2>' +
        '        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Schließen"></button>' +
        '      </div>' +
        '      <div class="modal-body pt-2" id="yaawConfirmBody"></div>' +
        '      <div class="modal-footer border-0 pt-0">' +
        '        <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal" id="yaawConfirmCancel">Abbrechen</button>' +
        '        <button type="button" class="btn yaaw-btn-primary" id="yaawConfirmOk">OK</button>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '</div>' +
        '<div class="modal yaaw-modal" id="yaawPromptModal" tabindex="-1" aria-hidden="true">' +
        '  <div class="modal-dialog modal-dialog-centered">' +
        '    <div class="modal-content yaaw-dialog-content">' +
        '      <div class="modal-header border-0 pb-0">' +
        '        <h2 class="modal-title h5" id="yaawPromptTitle">Eingabe</h2>' +
        '        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Schließen"></button>' +
        '      </div>' +
        '      <div class="modal-body pt-2">' +
        '        <label class="form-label" for="yaawPromptInput" id="yaawPromptLabel"></label>' +
        '        <input type="text" class="form-control" id="yaawPromptInput" autocomplete="off" />' +
        '      </div>' +
        '      <div class="modal-footer border-0 pt-0">' +
        '        <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Abbrechen</button>' +
        '        <button type="button" class="btn yaaw-btn-primary" id="yaawPromptOk">Speichern</button>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '</div>';

    function ensureDialogRoot() {
        if (dialogRoot) {
            return dialogRoot;
        }
        if (!document.getElementById('yaawConfirmModal')) {
            document.body.insertAdjacentHTML('beforeend', DIALOG_MARKUP);
        }
        dialogRoot = document.body;
        return dialogRoot;
    }

    function showModal(modalEl) {
        if (global.bootstrap && global.bootstrap.Modal) {
            var m = global.bootstrap.Modal.getOrCreateInstance(modalEl, { animation: false });
            m.show();
            return m;
        }
        modalEl.classList.add('show');
        modalEl.style.display = 'block';
        modalEl.removeAttribute('aria-hidden');
        return null;
    }

    function hideModal(modalEl, instance) {
        if (instance && instance.hide) {
            instance.hide();
            return;
        }
        modalEl.classList.remove('show');
        modalEl.style.display = 'none';
        modalEl.setAttribute('aria-hidden', 'true');
    }

    function confirm(options) {
        options = options || {};
        ensureDialogRoot();
        var modalEl = document.getElementById('yaawConfirmModal');
        var titleEl = document.getElementById('yaawConfirmTitle');
        var bodyEl = document.getElementById('yaawConfirmBody');
        var okBtn = document.getElementById('yaawConfirmOk');
        var cancelBtn = document.getElementById('yaawConfirmCancel');

        var i18n = global.yaawI18n;
        titleEl.textContent =
            options.title || (i18n && i18n.t ? i18n.t('dialog.confirm') : 'Bestätigen');
        bodyEl.textContent = options.message || '';
        okBtn.textContent =
            options.confirmLabel || (i18n && i18n.t ? i18n.t('dialog.confirm') : 'Bestätigen');
        cancelBtn.textContent =
            options.cancelLabel || (i18n && i18n.t ? i18n.t('dialog.cancel') : 'Abbrechen');
        okBtn.className =
            options.danger === true ? 'btn btn-danger' : 'btn yaaw-btn-primary';

        return new Promise(function (resolve) {
            var settled = false;
            function finish(value) {
                if (settled) {
                    return;
                }
                settled = true;
                okBtn.removeEventListener('click', onOk);
                cancelBtn.removeEventListener('click', onCancel);
                modalEl.removeEventListener('hidden.bs.modal', onCancel);
                hideModal(modalEl, instance);
                resolve(value);
            }
            function onOk() {
                finish(true);
            }
            function onCancel() {
                finish(false);
            }
            okBtn.addEventListener('click', onOk);
            cancelBtn.addEventListener('click', onCancel);
            modalEl.addEventListener('hidden.bs.modal', onCancel, { once: true });
            var instance = showModal(modalEl);
            okBtn.focus();
        });
    }

    function promptDialog(options) {
        options = options || {};
        ensureDialogRoot();
        var modalEl = document.getElementById('yaawPromptModal');
        var titleEl = document.getElementById('yaawPromptTitle');
        var labelEl = document.getElementById('yaawPromptLabel');
        var inputEl = document.getElementById('yaawPromptInput');
        var okBtn = document.getElementById('yaawPromptOk');

        titleEl.textContent =
            options.title || (global.yaawI18n && global.yaawI18n.t
                ? global.yaawI18n.t('dialog.promptTitle')
                : 'Eingabe');
        labelEl.textContent = options.label || options.message || '';
        inputEl.type = options.inputType || 'text';
        inputEl.value = options.defaultValue == null ? '' : String(options.defaultValue);

        return new Promise(function (resolve) {
            var settled = false;
            function finish(value) {
                if (settled) {
                    return;
                }
                settled = true;
                okBtn.removeEventListener('click', onOk);
                modalEl.removeEventListener('hidden.bs.modal', onCancel);
                hideModal(modalEl, instance);
                resolve(value);
            }
            function onOk() {
                finish(inputEl.value.trim());
            }
            function onCancel() {
                finish(null);
            }
            okBtn.addEventListener('click', onOk);
            modalEl.addEventListener('hidden.bs.modal', onCancel, { once: true });
            var instance = showModal(modalEl);
            inputEl.focus();
            inputEl.select();
        });
    }

    global.yaawUi = {
        toast: toast,
        toastInfo: function (msg) {
            toast(msg, 'info');
        },
        toastError: function (msg) {
            toast(msg, 'danger');
        },
        toastSuccess: function (msg) {
            toast(msg, 'success');
        },
        confirm: confirm,
        prompt: promptDialog,
    };
})(window);