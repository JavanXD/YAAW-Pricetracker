/**
 * Bootstrap 5.3 theme: prefers-color-scheme default, localStorage override.
 */
(function (global) {
    var STORAGE_KEY = 'yaaw_theme';

    function resolveAuto() {
        return global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    function apply(theme) {
        var next = theme === 'dark' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-bs-theme', next);
        try {
            localStorage.setItem(STORAGE_KEY, next);
        } catch (e) {
            // ignore
        }
        document.querySelectorAll('[data-yaaw-theme-toggle]').forEach(function (btn) {
            var isDark = next === 'dark';
            btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
            btn.setAttribute('aria-label', isDark ? 'Helles Design aktivieren' : 'Dunkles Design aktivieren');
            var icon = btn.querySelector('[data-yaaw-theme-icon]');
            if (icon) {
                icon.className = isDark ? 'fa fa-sun-o' : 'fa fa-moon-o';
            }
        });
    }

    function init() {
        var stored = null;
        try {
            stored = localStorage.getItem(STORAGE_KEY);
        } catch (e) {
            stored = null;
        }
        apply(stored === 'dark' || stored === 'light' ? stored : resolveAuto());

        document.addEventListener('click', function (event) {
            var btn = event.target.closest('[data-yaaw-theme-toggle]');
            if (!btn) {
                return;
            }
            event.preventDefault();
            var current = document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light';
            apply(current === 'dark' ? 'light' : 'dark');
        });

        if (global.matchMedia) {
            global.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
                try {
                    if (!localStorage.getItem(STORAGE_KEY)) {
                        apply(resolveAuto());
                    }
                } catch (e) {
                    apply(resolveAuto());
                }
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})(window);