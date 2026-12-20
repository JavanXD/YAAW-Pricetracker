/**
 * YAAW UI i18n (de/en): catalog, DOM bindings, language switcher.
 */
(function (global) {
    var STORAGE_KEY = 'yaaw_lang';
    var catalog = {};
    var lang = 'de';
    var listeners = [];

    function detectLang() {
        try {
            var stored = localStorage.getItem(STORAGE_KEY);
            if (stored === 'de' || stored === 'en') {
                return stored;
            }
        } catch (e) {
            // ignore
        }
        var langs = global.navigator.languages || [global.navigator.language || ''];
        for (var i = 0; i < langs.length; i++) {
            var tag = String(langs[i] || '').toLowerCase();
            if (tag.indexOf('de') === 0) {
                return 'de';
            }
            if (tag.indexOf('en') === 0) {
                return 'en';
            }
        }
        return 'en';
    }

    function resolveBasePath() {
        var scripts = document.getElementsByTagName('script');
        for (var i = 0; i < scripts.length; i++) {
            var src = scripts[i].src || '';
            if (src.indexOf('yaaw-i18n.js') !== -1) {
                return src.replace(/\/js\/yaaw-i18n\.js.*$/, '/locales/');
            }
        }
        return 'assets/locales/';
    }

    function loadCatalogSync(nextLang) {
        var base = resolveBasePath();
        var xhr = new XMLHttpRequest();
        xhr.open('GET', base + nextLang + '.json', false);
        try {
            xhr.send(null);
        } catch (err) {
            return null;
        }
        if (xhr.status >= 200 && xhr.status < 300 && xhr.responseText) {
            try {
                return JSON.parse(xhr.responseText);
            } catch (parseErr) {
                return null;
            }
        }
        return null;
    }

    function getPath(obj, path) {
        var parts = path.split('.');
        var cur = obj;
        for (var i = 0; i < parts.length; i++) {
            if (cur == null || typeof cur !== 'object' || !(parts[i] in cur)) {
                return null;
            }
            cur = cur[parts[i]];
        }
        return typeof cur === 'string' ? cur : null;
    }

    function interpolate(template, params) {
        if (!params) {
            return template;
        }
        return String(template).replace(/\{(\w+)\}/g, function (_m, key) {
            if (Object.prototype.hasOwnProperty.call(params, key)) {
                return String(params[key]);
            }
            return '{' + key + '}';
        });
    }

    function t(key, params) {
        var msg = getPath(catalog, key);
        if (msg == null) {
            msg = getPath(loadCatalogSync('de') || {}, key) || key;
        }
        return interpolate(msg, params);
    }

    function apiCode(code, params) {
        return t('api.' + code, params) || t('api.info.' + code, params) || code;
    }

    function intlLocale() {
        return lang === 'en' ? 'en-GB' : 'de-DE';
    }

    function applyMeta() {
        var titleKey = document.documentElement.getAttribute('data-yaaw-title-key');
        if (titleKey) {
            document.title = t(titleKey);
        }
        var desc = document.querySelector('meta[name="description"]');
        var descKey = desc && desc.getAttribute('data-i18n-content');
        if (desc && descKey) {
            desc.setAttribute('content', t(descKey));
        }
    }

    function applyDom() {
        document.querySelectorAll('[data-i18n]').forEach(function (el) {
            var key = el.getAttribute('data-i18n');
            if (key) {
                el.textContent = t(key);
            }
        });
        document.querySelectorAll('option[data-i18n]').forEach(function (el) {
            var optKey = el.getAttribute('data-i18n');
            if (optKey) {
                el.textContent = t(optKey);
            }
        });
        document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
            var pKey = el.getAttribute('data-i18n-placeholder');
            if (pKey) {
                el.setAttribute('placeholder', t(pKey));
            }
        });
        document.querySelectorAll('[data-i18n-aria-label]').forEach(function (el) {
            var aKey = el.getAttribute('data-i18n-aria-label');
            if (aKey) {
                el.setAttribute('aria-label', t(aKey));
            }
        });
        document.querySelectorAll('[data-i18n-title]').forEach(function (el) {
            var tKey = el.getAttribute('data-i18n-title');
            if (tKey) {
                el.setAttribute('title', t(tKey));
            }
        });
        document.querySelectorAll('[data-i18n-lang]').forEach(function (el) {
            var blockLang = el.getAttribute('data-i18n-lang');
            el.classList.toggle('d-none', blockLang !== lang);
        });
        document.querySelectorAll('[data-yaaw-lang]').forEach(function (btn) {
            var btnLang = btn.getAttribute('data-yaaw-lang');
            var active = btnLang === lang;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        applyMeta();
    }

    function notify() {
        listeners.forEach(function (cb) {
            try {
                cb(lang);
            } catch (e) {
                // ignore
            }
        });
    }

    function setLang(next, persist) {
        if (next !== 'de' && next !== 'en') {
            return;
        }
        var loaded = loadCatalogSync(next);
        if (loaded) {
            catalog = loaded;
        }
        lang = next;
        document.documentElement.lang = lang;
        if (persist !== false) {
            try {
                localStorage.setItem(STORAGE_KEY, lang);
            } catch (e) {
                // ignore
            }
        }
        applyDom();
        notify();
    }

    function onChange(cb) {
        if (typeof cb === 'function') {
            listeners.push(cb);
        }
    }

    function bindSwitcher() {
        document.addEventListener('click', function (event) {
            var btn = event.target.closest('[data-yaaw-lang]');
            if (!btn) {
                return;
            }
            event.preventDefault();
            setLang(btn.getAttribute('data-yaaw-lang'), true);
        });
    }

    function init() {
        lang = detectLang();
        document.documentElement.lang = lang;
        var loaded = loadCatalogSync(lang);
        if (!loaded && lang !== 'de') {
            loaded = loadCatalogSync('de');
            if (loaded) {
                lang = 'de';
                document.documentElement.lang = lang;
            }
        }
        catalog = loaded || {};
        bindSwitcher();
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', applyDom);
        } else {
            applyDom();
        }
    }

    init();

    global.yaawI18n = {
        getLang: function () {
            return lang;
        },
        setLang: setLang,
        t: t,
        apiCode: apiCode,
        applyDom: applyDom,
        intlLocale: intlLocale,
        onChange: onChange,
    };
})(window);