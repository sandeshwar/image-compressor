// In-session theme switcher for PixelShrink. No storage or network calls.
(function () {
    const root = document.documentElement;
    const button = document.getElementById('theme-toggle');
    if (!button) return;

    const darkQuery = typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    function isDark() {
        if (root.dataset.theme === 'dark') return true;
        if (root.dataset.theme === 'light') return false;
        return Boolean(darkQuery && darkQuery.matches);
    }

    function syncButton() {
        const dark = isDark();
        const label = dark
            ? 'Switch to light theme for this visit'
            : 'Switch to dark theme for this visit';
        button.setAttribute('aria-label', label);
        button.title = label;
        button.setAttribute('aria-pressed', String(dark));

        const metaLight = document.querySelector('meta[name="theme-color"][media*="light"]');
        const metaDark = document.querySelector('meta[name="theme-color"][media*="dark"]');
        if (root.dataset.theme === 'dark') {
            if (metaLight) metaLight.setAttribute('content', '#090c12');
            if (metaDark) metaDark.setAttribute('content', '#090c12');
        } else if (root.dataset.theme === 'light') {
            if (metaLight) metaLight.setAttribute('content', '#f6f7f9');
            if (metaDark) metaDark.setAttribute('content', '#f6f7f9');
        }
    }

    button.addEventListener('click', function () {
        root.dataset.theme = isDark() ? 'light' : 'dark';
        syncButton();
    });

    if (darkQuery && typeof darkQuery.addEventListener === 'function') {
        darkQuery.addEventListener('change', function () {
            if (!root.dataset.theme) syncButton();
        });
    }

    syncButton();
})();
