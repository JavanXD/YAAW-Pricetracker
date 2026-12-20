/**
 * Currency formatting for multi-store Amazon products.
 */
(function (global) {
    var SYMBOL_FALLBACK = {
        EUR: '€',
        USD: '$',
        GBP: '£',
        JPY: '¥',
        CAD: 'CA$',
        AUD: 'A$',
        PLN: 'zł',
        SEK: 'kr',
    };

    function normalizeCode(code) {
        if (code == null || code === '') {
            return 'EUR';
        }
        var c = String(code).trim().toUpperCase();
        if (c === '€' || c === 'EURO') {
            return 'EUR';
        }
        if (c === '$' || c === 'US$') {
            return 'USD';
        }
        if (c === '£') {
            return 'GBP';
        }
        if (c.length === 3) {
            return c;
        }
        return 'EUR';
    }

    function format(amount, code) {
        var currency = normalizeCode(code);
        var value = Number(amount);
        if (Number.isNaN(value)) {
            return '—';
        }
        try {
            var locale =
                global.yaawI18n && typeof global.yaawI18n.intlLocale === 'function'
                    ? global.yaawI18n.intlLocale()
                    : 'de-DE';
            return new Intl.NumberFormat(locale, {
                style: 'currency',
                currency: currency,
                maximumFractionDigits: currency === 'JPY' ? 0 : 2,
            }).format(value);
        } catch (e) {
            var sym = SYMBOL_FALLBACK[currency] || currency;
            var digits = currency === 'JPY' ? 0 : 2;
            return sym + ' ' + value.toFixed(digits).replace('.', ',');
        }
    }

    global.yaawMoney = {
        normalizeCode: normalizeCode,
        format: format,
    };
})(window);