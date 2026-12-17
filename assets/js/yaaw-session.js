/**
 * YAAW client session — email and preferences in localStorage (never in query strings).
 */
var yaawSession = (function () {
    var EMAIL_KEY = 'yaaw_user_email';
    var PREFS_KEY = 'yaaw_user_prefs';

    function getEmail() {
        try {
            return localStorage.getItem(EMAIL_KEY) || '';
        } catch (e) {
            return '';
        }
    }

    function setEmail(value) {
        try {
            localStorage.setItem(EMAIL_KEY, value);
        } catch (e) {}
    }

    function clearSession() {
        try {
            localStorage.removeItem(EMAIL_KEY);
            localStorage.removeItem(PREFS_KEY);
        } catch (e) {}
    }

    function getPrefs() {
        try {
            var raw = localStorage.getItem(PREFS_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            return {};
        }
    }

    function setPrefs(prefs) {
        try {
            localStorage.setItem(PREFS_KEY, JSON.stringify(prefs || {}));
        } catch (e) {}
    }

    /**
     * One-time migration: ?email= query → localStorage, then strip from URL.
     * Hash #email=... (from email links) → localStorage, then strip hash params.
     * @returns {{email: string, productUrl: string, pending: object}}
     */
    function bootstrapFromUrl() {
        var pending = {};
        var productUrl = '';
        var url = new URL(window.location.href);

        if (url.searchParams.has('email')) {
            var qEmail = url.searchParams.get('email');
            if (qEmail) {
                setEmail(qEmail);
            }
            url.searchParams.delete('email');
            history.replaceState(null, document.title, url.pathname + (url.search || '') + url.hash);
        }

        if (window.location.hash && window.location.hash.length > 1) {
            var hash = window.location.hash.charAt(0) === '#' ? window.location.hash.slice(1) : window.location.hash;
            var params = new URLSearchParams(hash);
            if (params.has('email')) {
                setEmail(params.get('email'));
                params.delete('email');
            }
            if (params.has('product_url')) {
                productUrl = params.get('product_url');
                params.delete('product_url');
            }
            if (params.has('removeTrack')) {
                pending.removeTrack = params.get('removeTrack');
                params.delete('removeTrack');
            }
            if (params.has('muteTrack')) {
                pending.muteTrack = params.get('muteTrack');
                pending.mute = params.get('mute');
                params.delete('muteTrack');
                params.delete('mute');
            }
            var remaining = params.toString();
            history.replaceState(null, document.title, url.pathname + (url.search || '') + (remaining ? '#' + remaining : ''));
        }

        return {email: getEmail(), productUrl: productUrl, pending: pending};
    }

    return {
        getEmail: getEmail,
        setEmail: setEmail,
        clearSession: clearSession,
        getPrefs: getPrefs,
        setPrefs: setPrefs,
        bootstrapFromUrl: bootstrapFromUrl
    };
})();