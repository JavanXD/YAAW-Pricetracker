/**
 * YAAW start page — login, quick add, optional native share (no inline handlers).
 */
(function () {
    function listProducts(form) {
        var email = form.email.value;
        if (email !== '' && document.getElementById('email').checkValidity()) {
            yaawSession.setEmail(email);
            window.location.href = 'list.html';
            return false;
        }
        return false;
    }

    function goQuickAdd() {
        var input = document.getElementById('index_product_url');
        if (!input) {
            return;
        }
        if (window.yaawAmazonUrl && typeof window.yaawAmazonUrl.applyToInput === 'function') {
            window.yaawAmazonUrl.applyToInput(input);
        }
        var raw = input.value.trim();
        if (raw === '') {
            input.focus();
            input.classList.add('is-invalid');
            return;
        }
        var url =
            window.yaawAmazonUrl && typeof window.yaawAmazonUrl.extractAmazonUrl === 'function'
                ? window.yaawAmazonUrl.extractAmazonUrl(raw) || raw
                : raw;
        yaawSession.setPendingProductUrl(url);
        window.location.href = 'list.html#add';
    }

    document.addEventListener('DOMContentLoaded', function () {
        var form = document.querySelector('.yaaw-login-form');
        if (form) {
            form.addEventListener('submit', function (e) {
                e.preventDefault();
                listProducts(form);
            });
        }
        var remembered = yaawSession.getEmail();
        if (remembered) {
            var emailInput = document.getElementById('email');
            if (emailInput) {
                emailInput.value = remembered;
            }
        }

        var quickBtn = document.getElementById('index-go-add');
        if (quickBtn) {
            quickBtn.addEventListener('click', goQuickAdd);
        }
        var quickInput = document.getElementById('index_product_url');
        if (quickInput) {
            quickInput.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    goQuickAdd();
                }
            });
            quickInput.addEventListener('input', function () {
                quickInput.classList.remove('is-invalid');
            });
        }

        if (window.yaawAmazonUrl && typeof window.yaawAmazonUrl.bindPasteButtons === 'function') {
            window.yaawAmazonUrl.bindPasteButtons();
        }

        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            var shareWrap = document.getElementById('yaaw-native-share-wrap');
            var shareBtn = document.getElementById('yaaw-native-share');
            if (shareWrap && shareBtn) {
                shareWrap.classList.remove('d-none');
                shareBtn.addEventListener('click', function () {
                    var title =
                        window.yaawI18n && window.yaawI18n.t
                            ? window.yaawI18n.t('index.shareNativeTitle')
                            : 'YAAW';
                    var text =
                        window.yaawI18n && window.yaawI18n.t
                            ? window.yaawI18n.t('index.shareNativeText')
                            : 'https://www.yaaw.de';
                    navigator.share({ title: title, text: text, url: 'https://www.yaaw.de/' }).catch(
                        function () {
                            // user cancelled
                        }
                    );
                });
            }
        }
    });
})();