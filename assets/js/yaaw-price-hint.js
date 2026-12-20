/**
 * Debounced price quote + discount chips for target price.
 */
(function (global) {
    function hintText(key) {
        return global.yaawI18n && global.yaawI18n.t
            ? global.yaawI18n.t('priceHint.' + key)
            : key;
    }

    var debounceTimer = null;
    var lastQuotedUrl = '';
    var currentPrice = 0;
    var currentCurrency = 'EUR';
    var selectedDiscountPct = 10;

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

    function normalizeUrlField() {
        var input = document.getElementById('product_url');
        if (input && global.yaawAmazonUrl && typeof global.yaawAmazonUrl.applyToInput === 'function') {
            global.yaawAmazonUrl.applyToInput(input);
        }
    }

    function productUrlValue() {
        normalizeUrlField();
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

    function alarmFromDiscount(pct) {
        if (currentPrice <= 0) {
            return 0;
        }
        var factor = 1 - pct / 100;
        var alarm = Math.round(currentPrice * factor * 100) / 100;
        if (currentCurrency === 'JPY') {
            alarm = Math.round(alarm);
        }
        return alarm;
    }

    function setActiveChip(pct) {
        selectedDiscountPct = pct;
        document.querySelectorAll('.yaaw-discount-chip').forEach(function (btn) {
            var chipPct = parseInt(btn.getAttribute('data-discount-pct'), 10);
            btn.classList.toggle('active', chipPct === pct);
            btn.setAttribute('aria-pressed', chipPct === pct ? 'true' : 'false');
        });
    }

    function updateTargetPriceFromChip() {
        var priceInput = document.getElementById('yaaw-alarm-price');
        if (!priceInput || currentPrice <= 0) {
            return;
        }
        if (document.activeElement === priceInput) {
            return;
        }
        var alarm = alarmFromDiscount(selectedDiscountPct);
        priceInput.value =
            currentCurrency === 'JPY' ? String(alarm) : alarm.toFixed(2);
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
                    data.code === 'no_price' ? hintText('noPrice') : hintText('loadFailed');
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
            status.textContent = data.cached ? hintText('cached') : hintText('fetched');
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
        setActiveChip(10);
        updateTargetPriceFromChip();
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
        normalizeUrlField();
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
        var priceInput = document.getElementById('yaaw-alarm-price');
        if (urlInput) {
            urlInput.addEventListener('input', onUrlInput);
            urlInput.addEventListener('change', onUrlInput);
            urlInput.addEventListener('paste', function () {
                setTimeout(onUrlInput, 0);
            });
        }
        document.querySelectorAll('.yaaw-discount-chip').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var pct = parseInt(btn.getAttribute('data-discount-pct'), 10);
                if (Number.isNaN(pct)) {
                    return;
                }
                setActiveChip(pct);
                updateTargetPriceFromChip();
            });
        });
        if (priceInput) {
            ['input', 'change', 'paste', 'keyup'].forEach(function (evt) {
                priceInput.addEventListener(evt, function () {
                    normalizeAlarmPriceInput(priceInput);
                });
            });
        }
        syncHintWithUrlField();
        if (global.yaawAmazonUrl && typeof global.yaawAmazonUrl.bindPasteButtons === 'function') {
            global.yaawAmazonUrl.bindPasteButtons();
        }
    }

    global.yaawPriceHint = {
        reset: function () {
            currentPrice = 0;
            currentCurrency = 'EUR';
            lastQuotedUrl = '';
            selectedDiscountPct = 10;
            setHintVisible(false);
            var urlInput = document.getElementById('product_url');
            var priceInput = document.getElementById('yaaw-alarm-price');
            if (urlInput) {
                urlInput.value = '';
            }
            if (priceInput) {
                priceInput.value = '';
            }
            setActiveChip(10);
        },
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bind);
    } else {
        bind();
    }
})(window);