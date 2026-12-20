/**
 * Debounced price quote + optional alarm slider (German UI).
 */
(function (global) {
    var debounceTimer = null;
    var lastQuotedUrl = '';
    var currentPrice = 0;
    var currentCurrency = 'EUR';

    function formatMoney(value, code) {
        if (global.yaawMoney && typeof global.yaawMoney.format === 'function') {
            return global.yaawMoney.format(value, code);
        }
        return Number(value).toFixed(2).replace('.', ',');
    }

    function currencyGroupLabel(code) {
        if (global.yaawMoney && typeof global.yaawMoney.format === 'function') {
            return global.yaawMoney.format(0, code).replace(/[\d\s.,\u00a0−-]+/g, '').trim() || code;
        }
        return code;
    }

    function productUrlValue() {
        var input = document.getElementById('product_url');
        return input ? input.value.trim() : '';
    }

    function setHintVisible(show) {
        var panel = document.getElementById('yaaw-price-hint');
        if (!panel) {
            return;
        }
        if (show && productUrlValue() === '') {
            show = false;
        }
        panel.classList.toggle('d-none', !show);
    }

    function syncHintWithUrlField() {
        if (productUrlValue() === '') {
            lastQuotedUrl = '';
            currentPrice = 0;
            setHintVisible(false);
        }
    }

    function updateSliderUi() {
        var slider = document.getElementById('yaaw-alarm-slider');
        var pctEl = document.getElementById('yaaw-alarm-pct');
        var previewEl = document.getElementById('yaaw-alarm-preview');
        var priceInput = document.getElementById('yaaw-alarm-price');
        if (!slider || currentPrice <= 0) {
            return;
        }
        var pct = parseInt(slider.value, 10);
        slider.setAttribute('aria-valuenow', String(pct));
        var alarm = Math.round(currentPrice * (pct / 100) * 100) / 100;
        if (currentCurrency === 'JPY') {
            alarm = Math.round(alarm);
        }
        if (pctEl) {
            pctEl.textContent = String(pct);
        }
        if (previewEl) {
            previewEl.textContent = formatMoney(alarm, currentCurrency);
        }
        if (priceInput && document.activeElement !== priceInput) {
            priceInput.value = currentCurrency === 'JPY' ? String(alarm) : alarm.toFixed(2);
        }
    }

    function applyQuote(data) {
        if (productUrlValue() === '') {
            setHintVisible(false);
            return;
        }
        var status = document.getElementById('yaaw-price-hint-status');
        var currentEl = document.getElementById('yaaw-current-price');
        var currencyEl = document.getElementById('yaaw-current-currency');
        var groupCurrency = document.getElementById('basic-price');
        if (!data.ok) {
            setHintVisible(true);
            if (status) {
                status.textContent =
                    data.code === 'no_price'
                        ? 'Preis noch unbekannt — Speichern ist ohne Wunschpreis möglich.'
                        : 'Preis konnte nicht geladen werden.';
            }
            if (currentEl) {
                currentEl.textContent = '—';
            }
            currentPrice = 0;
            return;
        }
        currentPrice = parseFloat(data.current_price);
        currentCurrency =
            global.yaawMoney && global.yaawMoney.normalizeCode
                ? global.yaawMoney.normalizeCode(data.currency)
                : data.currency || 'EUR';
        setHintVisible(true);
        if (status) {
            status.textContent = data.cached
                ? 'Zuletzt bekannter Preis (aus Zwischenspeicher).'
                : 'Aktueller Preis wurde abgerufen.';
        }
        if (currentEl) {
            currentEl.textContent = formatMoney(currentPrice, currentCurrency);
        }
        if (currencyEl && data.currency) {
            currencyEl.textContent = currentCurrency;
        }
        if (groupCurrency) {
            groupCurrency.textContent = currencyGroupLabel(currentCurrency);
        }
        var slider = document.getElementById('yaaw-alarm-slider');
        if (slider) {
            slider.value = '90';
        }
        updateSliderUi();
    }

    function requestQuote(url) {
        if (typeof yaawApiPost !== 'function') {
            return;
        }
        yaawApiPost('suggestProductPrice.php', { product_url: url })
            .done(function (data) {
                applyQuote(data);
            })
            .fail(function () {
                applyQuote({ ok: false, code: 'no_price' });
            });
    }

    function onUrlInput() {
        var url = productUrlValue();
        if (url === '') {
            syncHintWithUrlField();
            return;
        }
        if (url === lastQuotedUrl) {
            return;
        }
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(function () {
            lastQuotedUrl = url;
            requestQuote(url);
        }, 600);
    }

    function normalizeAlarmPriceInput(input) {
        input.value = input.value.replace(',', '.').replace(/[^0-9.]+/g, '');
    }

    function bind() {
        var urlInput = document.getElementById('product_url');
        var slider = document.getElementById('yaaw-alarm-slider');
        var priceInput = document.getElementById('yaaw-alarm-price');
        if (urlInput) {
            urlInput.addEventListener('input', onUrlInput);
            urlInput.addEventListener('change', onUrlInput);
        }
        if (slider) {
            slider.addEventListener('input', updateSliderUi);
            slider.addEventListener('change', updateSliderUi);
        }
        if (priceInput) {
            ['input', 'change', 'paste', 'keyup'].forEach(function (evt) {
                priceInput.addEventListener(evt, function () {
                    normalizeAlarmPriceInput(priceInput);
                });
            });
        }
        syncHintWithUrlField();
    }

    global.yaawPriceHint = {
        reset: function () {
            currentPrice = 0;
            currentCurrency = 'EUR';
            lastQuotedUrl = '';
            setHintVisible(false);
            var urlInput = document.getElementById('product_url');
            var priceInput = document.getElementById('yaaw-alarm-price');
            if (urlInput) {
                urlInput.value = '';
            }
            if (priceInput) {
                priceInput.value = '';
            }
        },
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bind);
    } else {
        bind();
    }
})(window);