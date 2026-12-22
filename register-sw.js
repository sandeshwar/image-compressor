// Registers the app-shell service worker, install prompt, offline status, and update toast.
// Same-origin files only; no network data or user images are stored or transmitted.
(function () {
    var deferredPrompt = null;
    var userRequestedReload = false;
    var reloading = false;
    var toastTimer = null;

    function isStandalone() {
        return Boolean(
            (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
            window.navigator.standalone === true
        );
    }

    function installButtons() {
        return Array.prototype.slice.call(document.querySelectorAll('[data-install-app]'));
    }

    function setInstallButtonsVisible(visible) {
        installButtons().forEach(function (button) {
            button.hidden = !visible;
        });
    }

    function removeToast() {
        if (toastTimer) {
            window.clearTimeout(toastTimer);
            toastTimer = null;
        }
        var existing = document.getElementById('pwa-toast');
        if (existing && existing.parentNode) {
            existing.parentNode.removeChild(existing);
        }
    }

    function showToast(message, actionLabel, onAction, autoHideMs) {
        if (!document.body) return;
        removeToast();

        var toast = document.createElement('div');
        toast.id = 'pwa-toast';
        toast.className = 'pwa-toast';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');

        var text = document.createElement('span');
        text.className = 'pwa-toast-text';
        text.textContent = message;
        toast.appendChild(text);

        var actions = document.createElement('div');
        actions.className = 'pwa-toast-actions';

        if (actionLabel && typeof onAction === 'function') {
            var actionBtn = document.createElement('button');
            actionBtn.type = 'button';
            actionBtn.className = 'pwa-toast-btn pwa-toast-btn-primary';
            actionBtn.textContent = actionLabel;
            actionBtn.addEventListener('click', function () {
                onAction();
            });
            actions.appendChild(actionBtn);
        }

        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'pwa-toast-btn';
        closeBtn.textContent = actionLabel ? 'Later' : 'OK';
        closeBtn.setAttribute('aria-label', 'Dismiss notification');
        closeBtn.addEventListener('click', removeToast);
        actions.appendChild(closeBtn);

        toast.appendChild(actions);
        document.body.appendChild(toast);

        if (autoHideMs) {
            toastTimer = window.setTimeout(removeToast, autoHideMs);
        }
    }

    function updateConnectionPill() {
        var pill = document.getElementById('connection-pill');
        if (!pill) return;
        var label = pill.querySelector('.live-label');
        var online = navigator.onLine !== false;
        pill.classList.toggle('is-offline', !online);
        if (label) {
            label.textContent = online ? 'Local' : 'Offline ready';
        }
        pill.title = online
            ? 'All image processing stays local in this tab'
            : 'No internet connection. Local compression still works offline.';
    }

    function bindInstallUI() {
        installButtons().forEach(function (button) {
            button.addEventListener('click', function () {
                if (!deferredPrompt) return;
                var promptEvent = deferredPrompt;
                deferredPrompt = null;
                setInstallButtonsVisible(false);
                promptEvent.prompt();
                if (promptEvent.userChoice && typeof promptEvent.userChoice.then === 'function') {
                    promptEvent.userChoice.then(function (choice) {
                        if (choice && choice.outcome !== 'accepted') {
                            deferredPrompt = null;
                        }
                    }).catch(function () {
                        // Ignore prompt dismissal errors.
                    });
                }
            });
        });

        window.addEventListener('beforeinstallprompt', function (event) {
            if (isStandalone()) return;
            event.preventDefault();
            deferredPrompt = event;
            setInstallButtonsVisible(true);
        });

        window.addEventListener('appinstalled', function () {
            deferredPrompt = null;
            setInstallButtonsVisible(false);
            showToast('PixelShrink installed. Ready for offline use.', null, null, 4500);
        });

        if (isStandalone()) {
            setInstallButtonsVisible(false);
        }
    }

    function notifyUpdateWaiting(worker) {
        if (!worker) return;
        showToast('New version ready.', 'Reload', function () {
            userRequestedReload = true;
            worker.postMessage({ type: 'SKIP_WAITING' });
        }, 0);
    }

    function registerServiceWorker() {
        if (!('serviceWorker' in navigator)) return;

        var localHosts = ['localhost', '127.0.0.1', '[::1]'];
        var isSecure = location.protocol === 'https:' || localHosts.indexOf(location.hostname) !== -1;
        if (!isSecure) return;

        navigator.serviceWorker.addEventListener('controllerchange', function () {
            if (!userRequestedReload || reloading) return;
            reloading = true;
            window.location.reload();
        });

        navigator.serviceWorker.register('./sw.js').then(function (registration) {
            if (registration.waiting && navigator.serviceWorker.controller) {
                notifyUpdateWaiting(registration.waiting);
            }

            registration.addEventListener('updatefound', function () {
                var installing = registration.installing;
                if (!installing) return;
                installing.addEventListener('statechange', function () {
                    if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                        notifyUpdateWaiting(installing);
                    }
                });
            });
        }).catch(function () {
            // The app works without the service worker; offline support is optional.
        });
    }

    function initPwa() {
        updateConnectionPill();
        window.addEventListener('online', updateConnectionPill);
        window.addEventListener('offline', updateConnectionPill);
        bindInstallUI();
        registerServiceWorker();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPwa, { once: true });
    } else {
        initPwa();
    }
})();
