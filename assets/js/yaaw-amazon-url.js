/**
 * Extract Amazon product URLs from share text and normalize inputs (web + list).
 */
(function (global) {
    var SHORT_HOST =
        /^(?:www\.)?(?:amzn\.(?:eu|to|com|asia)|a\.co)$/i;
    var AMAZON_HOST =
        /^(?:www\.|smile\.)?amazon\.[a-z0-9.-]+$/i;

    function trimTrailingPunct(url) {
        return String(url).replace(/[.,;:!?)}\]'"\u201d\u2019]+$/g, '');
    }

    function isAmazonRelatedHost(hostname) {
        var host = String(hostname || '').toLowerCase();
        if (host === '') {
            return false;
        }
        if (SHORT_HOST.test(host)) {
            return true;
        }
        return AMAZON_HOST.test(host);
    }

    function extractAmazonUrl(sharedText) {
        if (sharedText == null || typeof sharedText !== 'string') {
            return null;
        }
        var text = sharedText.trim();
        if (text === '') {
            return null;
        }
        var re = /https?:\/\/[^\s<>"']+/gi;
        var match;
        while ((match = re.exec(text)) !== null) {
            var candidate = trimTrailingPunct(match[0]);
            try {
                var u = new URL(candidate);
                if (u.protocol !== 'http:' && u.protocol !== 'https:') {
                    continue;
                }
                if (isAmazonRelatedHost(u.hostname)) {
                    return candidate;
                }
            } catch (e) {
                // skip invalid URL
            }
        }
        return null;
    }

    function applyToInput(input) {
        if (!input || typeof input.value !== 'string') {
            return;
        }
        var raw = input.value.trim();
        if (raw === '') {
            return;
        }
        var extracted = extractAmazonUrl(raw);
        if (extracted) {
            input.value = extracted;
            return;
        }
        if (raw.indexOf('http') !== -1) {
            var tail = raw.split('http').slice(1).join('http');
            input.value = trimTrailingPunct('http' + tail.split(/\s/)[0]);
        }
    }

    function clipboardSupported() {
        return (
            typeof navigator !== 'undefined' &&
            navigator.clipboard &&
            typeof navigator.clipboard.readText === 'function'
        );
    }

    function bindPasteButtons() {
        if (!clipboardSupported()) {
            return;
        }
        document.querySelectorAll('[data-yaaw-paste-url]').forEach(function (btn) {
            btn.classList.remove('d-none');
            if (btn.getAttribute('data-yaaw-paste-bound') === '1') {
                return;
            }
            btn.setAttribute('data-yaaw-paste-bound', '1');
            var targetId = btn.getAttribute('data-yaaw-paste-for');
            btn.addEventListener('click', function () {
                navigator.clipboard.readText().then(
                    function (text) {
                        var input = targetId
                            ? document.getElementById(targetId)
                            : btn.closest('.input-group, .yaaw-url-group, form') &&
                              btn.parentElement &&
                              btn.parentElement.querySelector('[name=product_url], #product_url');
                        if (!input) {
                            return;
                        }
                        var url = extractAmazonUrl(text) || text.trim();
                        if (url) {
                            input.value = url;
                            applyToInput(input);
                            input.dispatchEvent(new Event('input', { bubbles: true }));
                            input.focus();
                        }
                    },
                    function () {
                        // clipboard denied — ignore
                    }
                );
            });
        });
    }

    global.yaawAmazonUrl = {
        extractAmazonUrl: extractAmazonUrl,
        applyToInput: applyToInput,
        bindPasteButtons: bindPasteButtons,
        clipboardSupported: clipboardSupported,
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindPasteButtons);
    } else {
        bindPasteButtons();
    }
})(window);