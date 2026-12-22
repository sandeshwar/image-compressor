// PixelShrink app logic. Runs entirely on the device; there are no network calls here.
import {
    MAX_DIMENSION,
    buildZip,
    computeTargetSize,
    downloadName,
    formatBytes,
    formatLabel,
    isLossy,
    normalizeMime,
    percentSmaller,
    qualityRatio,
    resolveOutputType,
    uniqueFilename
} from './lib.js?v=20261229';

const EXTENSION_TYPES = new Map([
    ['jpg', 'image/jpeg'],
    ['jpeg', 'image/jpeg'],
    ['png', 'image/png'],
    ['webp', 'image/webp'],
    ['gif', 'image/gif']
]);

const STATUS_LABELS = {
    queued: 'Queued',
    working: 'Compressing',
    done: 'Done',
    error: 'Failed'
};

const state = {
    items: [],
    rows: new Map(),
    compressing: false,
    preparingZip: false,
    cancelRequested: false,
    nextId: 1,
    dragDepth: 0,
    preview: null,
    compareMode: 'split',
    lastSettingsKey: null
};

let els = null;

function init() {
    els = {
        dropzone: document.getElementById('dropzone'),
        dropzoneTitle: document.getElementById('dropzone-title'),
        heroSelectBtn: document.getElementById('hero-select-btn'),
        trySampleBtn: document.getElementById('try-sample-btn'),
        dragOverlay: document.getElementById('drag-overlay'),
        fileInput: document.getElementById('file-input'),
        workspace: document.getElementById('workspace'),
        settingsFieldset: document.getElementById('settings-fieldset'),
        qualityField: document.getElementById('quality-field'),
        qualityRangeWrap: document.getElementById('quality-range-wrap'),
        quality: document.getElementById('quality'),
        qualityValue: document.getElementById('quality-value'),
        qualityHint: document.getElementById('quality-hint'),
        presetButtons: Array.from(document.querySelectorAll('.preset-btn[data-quality]')),
        formatGroup: document.getElementById('format-group'),
        formatHint: document.getElementById('format-hint'),
        resizeGroup: document.getElementById('resize-group'),
        customSize: document.getElementById('custom-size'),
        customWidth: document.getElementById('custom-width'),
        customHeight: document.getElementById('custom-height'),
        staleNote: document.getElementById('stale-note'),
        compressButton: document.getElementById('compress-button'),
        compressButtonLabel: document.getElementById('compress-button-label'),
        cancelButton: document.getElementById('cancel-button'),
        cancelButtonLabel: document.getElementById('cancel-button-label'),
        clearButton: document.getElementById('clear-button'),
        addButton: document.getElementById('add-button'),
        queueCount: document.getElementById('queue-count'),
        queueNotice: document.getElementById('queue-notice'),
        queueNoticeText: document.getElementById('queue-notice-text'),
        progressRegion: document.getElementById('progress-region'),
        progressLabel: document.getElementById('progress-label'),
        progressCount: document.getElementById('progress-count'),
        progress: document.getElementById('progress'),
        status: document.getElementById('status'),
        statusText: document.getElementById('status-text'),
        statusIcon: document.querySelector('#status .status-icon use'),
        summary: document.getElementById('summary'),
        summaryPct: document.getElementById('summary-pct'),
        summaryText: document.getElementById('summary-text'),
        summarySub: document.getElementById('summary-sub'),
        summaryMeterFill: document.getElementById('summary-meter-fill'),
        summaryIcon: document.querySelector('#summary .summary-icon use'),
        downloadAll: document.getElementById('download-all'),
        fileList: document.getElementById('file-list'),
        previewDialog: document.getElementById('preview-dialog'),
        previewTitle: document.getElementById('preview-title'),
        previewImage: document.getElementById('preview-image'),
        previewOriginalSplit: document.getElementById('preview-original-split'),
        previewResultSplit: document.getElementById('preview-result-split'),
        previewOriginalSide: document.getElementById('preview-original-side'),
        previewResultSide: document.getElementById('preview-result-side'),
        sideOriginalSize: document.getElementById('side-original-size'),
        sideResultSize: document.getElementById('side-result-size'),
        compareSplitView: document.getElementById('compare-split-view'),
        compareSideView: document.getElementById('compare-side-view'),
        compareSingleView: document.getElementById('compare-single-view'),
        compareScrubber: document.getElementById('compare-scrubber'),
        compareModes: document.getElementById('compare-modes'),
        compareModeButtons: Array.from(document.querySelectorAll('[data-compare-mode]')),
        previewStatOriginal: document.getElementById('preview-stat-original'),
        previewStatCompressed: document.getElementById('preview-stat-compressed'),
        previewStatSaved: document.getElementById('preview-stat-saved'),
        previewStatDims: document.getElementById('preview-stat-dims'),
        previewMeta: document.getElementById('preview-meta'),
        previewNote: document.getElementById('preview-note'),
        previewDownload: document.getElementById('preview-download'),
        rowTemplate: document.getElementById('file-row-template')
    };

    if (!els.dropzone || !els.fileInput || !els.workspace || !els.fileList || !els.rowTemplate) {
        return;
    }

    els.customWidth.max = String(MAX_DIMENSION);
    els.customHeight.max = String(MAX_DIMENSION);

    bindEvents();
    updateQualityUI();
    updateFormatUI();
    updateResizeFields();
    setCompareMode(state.compareMode);
    updateUI();
}

function bindEvents() {
    els.dropzone.addEventListener('click', function () {
        els.fileInput.click();
    });

    if (els.heroSelectBtn) {
        els.heroSelectBtn.addEventListener('click', function () {
            els.fileInput.click();
        });
    }

    if (els.trySampleBtn) {
        els.trySampleBtn.addEventListener('click', loadSampleImage);
    }

    els.addButton.addEventListener('click', function () {
        els.fileInput.click();
    });

    els.fileInput.addEventListener('change', function () {
        const files = els.fileInput.files ? Array.from(els.fileInput.files) : [];
        els.fileInput.value = '';
        addFiles(files);
    });

    els.quality.addEventListener('input', function () {
        updateQualityUI();
        updateStaleState();
    });

    els.presetButtons.forEach(function (button) {
        button.addEventListener('click', function () {
            if (els.quality.disabled) return;
            els.quality.value = button.dataset.quality;
            updateQualityUI();
            updateStaleState();
        });
    });

    if (els.formatGroup) {
        els.formatGroup.addEventListener('change', function () {
            updateFormatUI();
            updateQualityUI();
            updateStaleState();
            syncGroupThumb(els.formatGroup);
        });
    }

    if (els.resizeGroup) {
        els.resizeGroup.addEventListener('change', function () {
            updateResizeFields();
            updateStaleState();
            syncGroupThumb(els.resizeGroup);
        });
    }

    els.customWidth.addEventListener('input', updateStaleState);
    els.customHeight.addEventListener('input', updateStaleState);

    els.compressButton.addEventListener('click', startCompression);
    els.cancelButton.addEventListener('click', requestCancel);
    els.clearButton.addEventListener('click', clearAll);
    els.downloadAll.addEventListener('click', downloadAll);
    els.fileList.addEventListener('click', onFileListClick);

    els.compareModeButtons.forEach(function (button) {
        button.addEventListener('click', function () {
            setCompareMode(button.dataset.compareMode || 'split');
        });
    });

    if (els.compareScrubber) {
        els.compareScrubber.addEventListener('input', function () {
            if (els.compareSplitView) {
                els.compareSplitView.style.setProperty('--split', els.compareScrubber.value + '%');
            }
        });
    }

    if (els.previewDialog) {
        els.previewDialog.addEventListener('close', cleanupPreview);
        els.previewDialog.addEventListener('click', function (event) {
            if (event.target === els.previewDialog) {
                els.previewDialog.close();
            }
        });

        els.previewDialog.querySelectorAll('[data-close]').forEach(function (button) {
            button.addEventListener('click', function () {
                els.previewDialog.close();
            });
        });

        if (els.previewDownload) {
            els.previewDownload.addEventListener('click', function () {
                if (state.preview) {
                    downloadItem(state.preview.item);
                }
            });
        }
    }

    document.addEventListener('dragenter', handleDragEnter);
    document.addEventListener('dragover', handleDragOver);
    document.addEventListener('dragleave', handleDragLeave);
    document.addEventListener('drop', handleDrop);
    document.addEventListener('paste', handlePaste);
    window.addEventListener('pagehide', handlePageHide);

    if ('launchQueue' in window && typeof window.launchQueue.setConsumer === 'function') {
        window.launchQueue.setConsumer(async function (launchParams) {
            if (!launchParams || !Array.isArray(launchParams.files) || !launchParams.files.length) return;
            const launchedFiles = [];
            for (let i = 0; i < launchParams.files.length; i += 1) {
                try {
                    const file = await launchParams.files[i].getFile();
                    if (file) launchedFiles.push(file);
                } catch (error) {
                    // Ignore unreadable file handles without stopping the rest.
                }
            }
            if (launchedFiles.length) {
                addFiles(launchedFiles);
            }
        });
    }

    try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('demo') === '1') {
            params.delete('demo');
            const qs = params.toString();
            const nextUrl = window.location.pathname + (qs ? '?' + qs : '') + window.location.hash;
            window.history.replaceState(null, '', nextUrl);
            loadSampleImage();
        }
    } catch (error) {
        // Ignore malformed query parameters.
    }
}

function isBusy() {
    return state.compressing || state.preparingZip;
}

function nextFrame() {
    return new Promise(function (resolve) {
        if (typeof window.requestAnimationFrame === 'function') {
            window.requestAnimationFrame(function () {
                resolve();
            });
        } else {
            window.setTimeout(resolve, 0);
        }
    });
}

function extensionOf(file) {
    const name = String(file.name || '');
    const dot = name.lastIndexOf('.');
    return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

function resolveSourceType(file) {
    const type = normalizeMime(file.type);
    if (type === 'image/jpeg' || type === 'image/png' || type === 'image/webp' || type === 'image/gif') {
        return type;
    }
    return EXTENSION_TYPES.get(extensionOf(file)) || '';
}

function isImageFile(file) {
    const type = normalizeMime(file.type);
    if (type && type !== 'application/octet-stream' && type !== 'binary/octet-stream') {
        return type === 'image/jpeg' || type === 'image/png' || type === 'image/webp' || type === 'image/gif';
    }
    return Boolean(resolveSourceType(file));
}

function statusIconForType(type) {
    if (type === 'success') return 'check';
    if (type === 'warning' || type === 'error') return 'alert';
    return 'info';
}

function statusIconForState(status) {
    if (status === 'working') return 'loader';
    if (status === 'done') return 'check';
    if (status === 'error') return 'alert';
    return 'clock';
}

function setStatus(message, type) {
    if (!els || !els.status) return;
    els.statusText.textContent = message || '';
    els.status.hidden = !message;
    if (els.statusIcon) {
        els.statusIcon.setAttribute('href', '#icon-' + statusIconForType(type));
    }
    if (message && type) {
        els.status.dataset.type = type;
    } else {
        els.status.removeAttribute('data-type');
    }
}

function setQueueNotice(files) {
    if (!els || !els.queueNotice) return;

    if (!files || !files.length) {
        els.queueNotice.hidden = true;
        els.queueNoticeText.textContent = '';
        return;
    }

    const names = files.slice(0, 3).map(function (file) {
        return file.name || 'file';
    });
    const extra = files.length > 3 ? ' and ' + (files.length - 3) + ' more' : '';

    els.queueNoticeText.textContent = 'Skipped ' + files.length + ' file' + (files.length === 1 ? '' : 's') +
        ': ' + names.join(', ') + extra + '. Use JPEG, PNG, WebP, or GIF.';
    els.queueNotice.hidden = false;
}

function syncGroupThumb(groupEl) {
    if (!groupEl || !window.PixelShrinkMotion) return;
    const radios = Array.from(groupEl.querySelectorAll('input[type="radio"]'));
    const idx = Math.max(0, radios.findIndex(function (radio) {
        return radio.checked;
    }));
    window.PixelShrinkMotion.moveThumb(groupEl, idx);
}

function loadSampleImage() {
    if (isBusy()) {
        setStatus('Wait for the current task to finish before loading a sample.', 'warning');
        return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1400;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        setStatus('Canvas is unavailable in this browser.', 'error');
        return;
    }

    // Generate a richly shaded alpine photo locally so real compression shows strong savings.
    const sky = ctx.createLinearGradient(0, 0, 0, 620);
    sky.addColorStop(0, '#0f274c');
    sky.addColorStop(0.52, '#2d62a8');
    sky.addColorStop(1, '#f49a6b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const sun = ctx.createRadialGradient(980, 290, 20, 980, 290, 260);
    sun.addColorStop(0, '#fff4cc');
    sun.addColorStop(0.28, '#ff7d47');
    sun.addColorStop(1, 'rgba(255, 125, 71, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(680, 0, 600, 620);

    // Subtle film-grain pixel variance so lossless PNG is large while JPEG/WebP compresses dramatically.
    for (let i = 0; i < 420; i += 1) {
        const x = (i * 197) % canvas.width;
        const y = (i * 89) % 520;
        const w = 18 + (i % 40);
        const h = 4 + (i % 9);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.035)';
        ctx.fillRect(x, y, w, h);
    }

    const drawPeak = function (points, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i += 1) {
            ctx.lineTo(points[i][0], points[i][1]);
        }
        ctx.closePath();
        ctx.fill();
    };

    drawPeak([[0, 960], [280, 440], [560, 690], [880, 320], [1180, 620], [1400, 480], [1400, 960]], '#1d2d46');
    drawPeak([[880, 320], [990, 450], [875, 435], [770, 470]], '#e8eef7');
    drawPeak([[280, 440], [360, 520], [278, 510], [210, 535]], '#dbe4f0');
    drawPeak([[0, 960], [180, 560], [490, 740], [740, 510], [1080, 770], [1400, 600], [1400, 960]], '#131d2f');
    drawPeak([[0, 960], [0, 760], [390, 670], [790, 810], [1200, 690], [1400, 750], [1400, 960]], '#0b111c');

    const water = ctx.createLinearGradient(0, 810, 0, 960);
    water.addColorStop(0, '#101827');
    water.addColorStop(1, '#05080f');
    ctx.fillStyle = water;
    ctx.fillRect(0, 810, canvas.width, 150);

    for (let j = 0; j < 26; j += 1) {
        const y = 824 + j * 5;
        ctx.fillStyle = 'rgba(255, 162, 110, ' + (0.28 - j * 0.008).toFixed(3) + ')';
        ctx.fillRect(880 + (j % 3) * 14, y, Math.max(30, 190 - j * 5), 2);
    }

    canvas.toBlob(function (blob) {
        if (!blob) {
            setStatus('Could not generate the sample image.', 'error');
            return;
        }
        const sampleFile = new File([blob], 'sample-alpine-sunset.png', { type: 'image/png' });
        const fmtWebp = document.querySelector('input[name="format"][value="image/webp"]');
        if (fmtWebp) {
            fmtWebp.checked = true;
            updateFormatUI();
            updateQualityUI();
            syncGroupThumb(els.formatGroup);
        }
        addFiles([sampleFile]);
        if (state.items.length && !isBusy()) {
            startCompression();
        }
    }, 'image/png');
}

function getFormatValue() {
    const checked = document.querySelector('input[name="format"]:checked');
    return checked ? checked.value : 'auto';
}

function getResizeValue() {
    const checked = document.querySelector('input[name="resize"]:checked');
    return checked ? checked.value : 'original';
}

function qualityTierLabel(value) {
    if (value <= 45) return 'Tiny';
    if (value <= 68) return 'Smaller';
    if (value <= 85) return 'Balanced';
    if (value <= 95) return 'High';
    return 'Max';
}

function updateQualityUI() {
    const lossless = getFormatValue() === 'image/png';
    const value = Number(els.quality.value);
    const min = Number(els.quality.min) || 10;
    const max = Number(els.quality.max) || 100;
    const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));

    if (els.qualityRangeWrap) {
        els.qualityRangeWrap.style.setProperty('--range-pct', pct.toFixed(2) + '%');
    }

    if (els.qualityField) {
        els.qualityField.classList.toggle('is-disabled', lossless);
    }

    els.quality.disabled = lossless;
    els.presetButtons.forEach(function (button) {
        const presetValue = Number(button.dataset.quality);
        button.disabled = lossless;
        button.classList.toggle('is-active', !lossless && presetValue === value);
    });

    if (lossless) {
        els.qualityValue.textContent = 'Lossless · Ignored';
        if (els.qualityHint) {
            els.qualityHint.textContent = 'PNG is lossless, so quality does not apply.';
        }
    } else {
        els.qualityValue.textContent = value + '% · ' + qualityTierLabel(value);
        if (els.qualityHint) {
            els.qualityHint.textContent = 'Lower quality makes smaller files. Applies to JPEG and WebP.';
        }
    }
}

function updateFormatUI() {
    const value = getFormatValue();
    if (value === 'image/png') {
        els.formatHint.textContent = 'PNG is lossless. Transparency is preserved, and files can be larger.';
    } else if (value === 'image/jpeg') {
        els.formatHint.textContent = 'JPEG is small and widely supported. Transparency is filled with white.';
    } else if (value === 'image/webp') {
        els.formatHint.textContent = 'WebP is usually smaller and supports transparency. Quality applies.';
    } else {
        els.formatHint.textContent = 'Keeps the source format. GIFs are saved as PNG. Transparency is preserved unless you choose JPEG.';
    }
}

function updateResizeFields() {
    const isCustom = getResizeValue() === 'custom';
    els.customSize.hidden = !isCustom;
}

function readSettings() {
    const dimension = function (value) {
        const number = Number(value);
        return Number.isFinite(number) && number > 0 ? Math.floor(number) : null;
    };

    return {
        quality: Number(els.quality.value),
        format: getFormatValue(),
        resize: getResizeValue(),
        customWidth: dimension(els.customWidth.value),
        customHeight: dimension(els.customHeight.value)
    };
}

function settingsKey(settings) {
    return JSON.stringify([
        settings.quality,
        settings.format,
        settings.resize,
        settings.customWidth || null,
        settings.customHeight || null
    ]);
}

function hasCompletedItems() {
    return state.items.some(function (item) {
        return item.status === 'done' && item.result;
    });
}

function isSettingsStale() {
    return Boolean(
        !state.compressing &&
        state.lastSettingsKey &&
        hasCompletedItems() &&
        settingsKey(readSettings()) !== state.lastSettingsKey
    );
}

function updateStaleState() {
    const stale = isSettingsStale();
    if (els.staleNote) {
        els.staleNote.hidden = !stale;
    }
    if (!state.compressing && els.compressButtonLabel) {
        const count = state.items.length;
        const verb = stale ? 'Re-compress ' : 'Compress ';
        els.compressButtonLabel.textContent = verb + count + ' image' + (count === 1 ? '' : 's');
    }
}

function addFiles(files) {
    if (isBusy()) {
        setStatus('Wait for the current task to finish before adding more.', 'warning');
        return;
    }

    const input = Array.from(files || []);
    if (!input.length) return;

    const accepted = [];
    const skipped = [];

    input.forEach(function (file) {
        if (isImageFile(file)) {
            accepted.push(file);
        } else {
            skipped.push(file);
        }
    });

    if (!accepted.length) {
        if (state.items.length) {
            setQueueNotice(skipped);
        }
        setStatus(
            'Skipped ' + skipped.length + ' unsupported file' + (skipped.length === 1 ? '' : 's') +
            '. Use JPEG, PNG, WebP, or GIF.',
            'warning'
        );
        return;
    }

    const wasEmpty = state.items.length === 0;
    const added = [];

    accepted.forEach(function (file) {
        let thumbUrl;
        try {
            thumbUrl = URL.createObjectURL(file);
        } catch (error) {
            skipped.push(file);
            return;
        }

        const sourceType = resolveSourceType(file);
        const item = {
            id: 'file-' + state.nextId,
            file: file,
            name: file.name || 'image',
            sourceType: sourceType,
            isGif: sourceType === 'image/gif',
            status: 'queued',
            result: null,
            error: '',
            thumbUrl: thumbUrl
        };

        state.nextId += 1;
        state.items.push(item);
        createRow(item);
        added.push(item);
    });

    if (!added.length) {
        setStatus('Those files could not be opened. Try different images.', 'error');
        return;
    }

    updateUI();

    const addedText = 'Added ' + added.length + ' image' + (added.length === 1 ? '' : 's') + '.';
    const skippedText = skipped.length
        ? ' Skipped ' + skipped.length + ' unsupported file' + (skipped.length === 1 ? '' : 's') +
          '. Use JPEG, PNG, WebP, or GIF.'
        : '';
    setStatus(addedText + skippedText, skipped.length ? 'warning' : 'success');
    setQueueNotice(skipped);

    if (wasEmpty) {
        if (window.PixelShrinkMotion) {
            window.PixelShrinkMotion.enterWorkspace(els.workspace);
        }
        window.requestAnimationFrame(function () {
            els.workspace.scrollIntoView({ block: 'start' });
        });
    } else {
        const last = added[added.length - 1];
        window.requestAnimationFrame(function () {
            const refs = state.rows.get(last.id);
            if (refs) refs.row.scrollIntoView({ block: 'nearest' });
        });
    }
}

function createRow(item) {
    const fragment = els.rowTemplate.content.cloneNode(true);
    const row = fragment.querySelector('.file-row');
    const thumb = fragment.querySelector('.file-thumb');
    const placeholder = fragment.querySelector('.file-thumb-placeholder');
    const image = fragment.querySelector('.file-thumb img');
    const name = fragment.querySelector('.file-name');
    const status = fragment.querySelector('.file-status');
    const statusLabel = fragment.querySelector('.file-status .status-label');
    const statusIcon = fragment.querySelector('.file-status-icon use');
    const meta = fragment.querySelector('.file-meta');
    const error = fragment.querySelector('.file-error');
    const original = fragment.querySelector('.file-original');
    const result = fragment.querySelector('.file-result');
    const meter = fragment.querySelector('.file-meter');
    const meterFill = fragment.querySelector('.file-meter-fill');
    const saving = fragment.querySelector('.file-saving');
    const preview = fragment.querySelector('[data-action="preview"].icon-btn');
    const download = fragment.querySelector('[data-action="download"]');
    const remove = fragment.querySelector('[data-action="remove"]');

    const showThumbnailFallback = function () {
        image.hidden = true;
        if (placeholder) placeholder.hidden = false;
        if (thumb) thumb.classList.add('is-error');
    };

    row.dataset.id = item.id;
    image.addEventListener('error', showThumbnailFallback);
    if (item.thumbUrl) {
        image.src = item.thumbUrl;
    } else {
        showThumbnailFallback();
    }
    image.alt = '';
    image.title = item.name;
    name.textContent = item.name;
    name.title = item.name;
    meta.textContent = formatItemMeta(item);
    statusLabel.textContent = 'Queued';
    statusIcon.setAttribute('href', '#icon-clock');
    error.hidden = true;
    original.textContent = formatBytes(item.file.size);
    result.textContent = 'Pending';
    saving.textContent = '';

    preview.setAttribute('aria-label', 'Preview ' + item.name);
    preview.title = 'Preview ' + item.name;
    download.setAttribute('aria-label', 'Download ' + item.name);
    download.title = 'Download ' + item.name;
    remove.setAttribute('aria-label', 'Remove ' + item.name);
    remove.title = 'Remove ' + item.name;

    preview.disabled = true;
    download.disabled = true;
    remove.disabled = isBusy();

    els.fileList.append(fragment);
    if (window.PixelShrinkMotion) {
        window.PixelShrinkMotion.enterRow(row);
    }
    state.rows.set(item.id, {
        row: row,
        thumb: thumb,
        image: image,
        name: name,
        status: status,
        statusLabel: statusLabel,
        statusIcon: statusIcon,
        meta: meta,
        error: error,
        original: original,
        result: result,
        meter: meter,
        meterFill: meterFill,
        saving: saving,
        preview: preview,
        download: download,
        remove: remove
    });

    updateRow(item);
}

function formatItemMeta(item) {
    const parts = [];
    if (item.result) {
        if (item.result.sourceWidth && item.result.sourceHeight &&
            (item.result.sourceWidth !== item.result.width || item.result.sourceHeight !== item.result.height)) {
            parts.push(item.result.sourceWidth + ' × ' + item.result.sourceHeight + ' → ' + item.result.width + ' × ' + item.result.height);
        } else {
            parts.push(item.result.width + ' × ' + item.result.height);
        }
    }
    parts.push(formatLabel(item.result ? item.result.type : item.sourceType));
    if (item.result && item.result.keptOriginal) {
        parts.push('original kept');
    }
    if (item.isGif) {
        parts.push('first frame');
    }
    return parts.join(' · ');
}

function updateRow(item) {
    const refs = state.rows.get(item.id);
    if (!refs) return;

    const busy = isBusy();
    const label = STATUS_LABELS[item.status] || 'Queued';
    let statusClass = 'file-status';

    if (item.status === 'working') statusClass += ' is-working';
    if (item.status === 'done') statusClass += ' is-done';
    if (item.status === 'error') statusClass += ' is-error';

    refs.statusLabel.textContent = label;
    refs.statusIcon.setAttribute('href', '#icon-' + statusIconForState(item.status));
    refs.status.className = statusClass;
    if (item.error) {
        refs.status.title = item.error;
    } else {
        refs.status.removeAttribute('title');
    }

    refs.meta.textContent = formatItemMeta(item);
    refs.original.textContent = formatBytes(item.file.size);
    refs.result.textContent = item.result ? formatBytes(item.result.size) : (item.status === 'error' ? 'Failed' : 'Pending');
    refs.error.hidden = !item.error;
    refs.error.textContent = item.error || '';

    let savingText = '';
    let savingClass = 'file-saving';

    if (item.result) {
        const percent = percentSmaller(item.file.size, item.result.size);
        if (percent > 0) {
            savingText = '-' + percent + '% · smaller';
            savingClass += ' is-smaller';
        } else if (percent < 0) {
            savingText = '+' + Math.abs(percent) + '% · larger';
            savingClass += ' is-larger';
        } else {
            savingText = 'Same size';
        }
        if (refs.meter && refs.meterFill) {
            refs.meter.hidden = false;
            refs.meter.classList.toggle('is-larger', percent < 0);
            const barPct = percent > 0 ? Math.min(100, Math.max(4, percent)) : (percent < 0 ? 100 : 0);
            refs.meterFill.style.setProperty('--meter-pct', barPct + '%');
        }
    } else if (refs.meter) {
        refs.meter.hidden = true;
    }

    const canPreview = Boolean(item.result) && !busy;
    refs.saving.textContent = savingText;
    refs.saving.className = savingClass;
    refs.preview.disabled = !canPreview;
    if (refs.thumb) {
        refs.thumb.disabled = !canPreview;
        refs.thumb.dataset.clickable = String(canPreview);
        refs.thumb.setAttribute('aria-label', 'Preview ' + item.name);
        if (canPreview) {
            refs.thumb.title = 'Compare ' + item.name;
        } else {
            refs.thumb.removeAttribute('title');
        }
    }
    refs.download.disabled = !item.result || busy;
    refs.remove.disabled = busy;
    refs.row.dataset.status = item.status;
    refs.row.setAttribute('aria-busy', String(item.status === 'working'));
}

function updateUI() {
    const count = state.items.length;
    const hasItems = count > 0;
    const busy = isBusy();
    const done = state.items.filter(function (item) {
        return item.status === 'done' && item.result;
    }).length;
    const failed = state.items.filter(function (item) {
        return item.status === 'error';
    }).length;
    const waiting = state.items.filter(function (item) {
        return item.status === 'queued';
    }).length;

    els.workspace.hidden = !hasItems;
    els.dropzone.classList.toggle('is-compact', hasItems);
    els.dropzoneTitle.textContent = hasItems ? 'Add more images' : 'Drop images here';

    els.dropzone.disabled = busy;
    els.addButton.disabled = busy;
    els.fileInput.disabled = busy;
    els.clearButton.disabled = !hasItems || busy;
    els.compressButton.disabled = !hasItems || busy;
    els.compressButton.setAttribute('aria-busy', String(state.compressing));

    els.cancelButton.hidden = !state.compressing;
    els.cancelButton.disabled = state.cancelRequested;
    els.cancelButtonLabel.textContent = state.cancelRequested ? 'Cancelling…' : 'Cancel';
    els.settingsFieldset.disabled = state.compressing;
    updateQualityUI();
    updateStaleState();
    if (state.compressing) {
        els.compressButtonLabel.textContent = 'Compressing…';
    }
    els.progressRegion.hidden = !state.compressing;
    els.fileList.setAttribute('aria-busy', String(busy));

    const countParts = [count + ' image' + (count === 1 ? '' : 's')];
    if (state.compressing) {
        countParts.push('compressing');
    } else if (state.preparingZip) {
        countParts.push('preparing ZIP');
    } else {
        if (done) countParts.push(done + ' done');
        if (failed) countParts.push(failed + ' failed');
        if (waiting) countParts.push(waiting + ' waiting');
    }
    els.queueCount.textContent = countParts.join(' · ');

    state.items.forEach(updateRow);
    updateSummary();
}

function updateSummary() {
    if (state.compressing) {
        els.summary.hidden = true;
        els.downloadAll.disabled = true;
        return;
    }

    const doneItems = state.items.filter(function (item) {
        return item.status === 'done' && item.result;
    });
    const failed = state.items.filter(function (item) {
        return item.status === 'error';
    }).length;
    const waiting = state.items.filter(function (item) {
        return item.status === 'queued';
    }).length;

    els.summary.classList.toggle('has-errors', failed > 0);
    els.summary.classList.toggle('has-pending', failed === 0 && waiting > 0);
    els.summaryIcon.setAttribute('href', '#icon-' + (failed > 0 ? 'alert' : waiting > 0 ? 'clock' : 'check'));

    if (!doneItems.length) {
        els.summary.hidden = true;
        els.summaryText.textContent = '';
        els.summarySub.textContent = '';
        els.downloadAll.disabled = true;
        return;
    }

    const original = doneItems.reduce(function (total, item) {
        return total + item.file.size;
    }, 0);
    const compressed = doneItems.reduce(function (total, item) {
        return total + item.result.size;
    }, 0);
    const percent = percentSmaller(original, compressed);
    const saving = percent > 0
        ? percent + '% smaller'
        : percent < 0
            ? Math.abs(percent) + '% larger'
            : 'same size';

    const allDone = doneItems.length === state.items.length;
    const labelParts = [
        allDone
            ? doneItems.length + ' image' + (doneItems.length === 1 ? '' : 's') + ' compressed'
            : doneItems.length + ' of ' + state.items.length + ' compressed'
    ];
    if (failed) labelParts.push(failed + ' failed');
    if (waiting) labelParts.push(waiting + ' waiting');

    const savedBytes = original - compressed;
    const savedDetail = savedBytes > 0
        ? ' · ' + formatBytes(savedBytes) + ' saved (' + saving + ')'
        : ' · ' + saving;

    if (els.summaryPct) {
        if (window.PixelShrinkMotion) {
            window.PixelShrinkMotion.countPercent(els.summaryPct, percent);
            window.PixelShrinkMotion.pulseSummary(els.summary);
        } else {
            els.summaryPct.textContent = (percent > 0 ? '-' + percent : percent < 0 ? '+' + Math.abs(percent) : '0') + '%';
        }
    }
    els.summaryText.textContent = labelParts.join(' · ');
    els.summarySub.textContent = formatBytes(original) + ' → ' + formatBytes(compressed) + savedDetail;
    if (els.summaryMeterFill) {
        const meterPct = percent > 0 ? Math.min(100, Math.max(4, percent)) : (percent < 0 ? 100 : 0);
        els.summaryMeterFill.style.setProperty('--meter-pct', meterPct + '%');
    }
    els.summary.hidden = false;
    els.downloadAll.disabled = isBusy() || doneItems.length === 0;
}

function requestCancel() {
    if (!state.compressing || state.cancelRequested) return;
    state.cancelRequested = true;
    els.cancelButton.disabled = true;
    els.cancelButtonLabel.textContent = 'Cancelling…';
    setStatus('Finishing the current image, then stopping.', 'info');
}

async function startCompression() {
    if (isBusy() || !state.items.length) return;

    const settings = readSettings();
    const items = state.items;
    const total = items.length;

    items.forEach(function (item) {
        item.result = null;
        item.error = '';
        item.status = 'queued';
    });

    state.compressing = true;
    state.cancelRequested = false;
    state.lastSettingsKey = settingsKey(settings);

    els.progress.max = total;
    els.progress.value = 0;
    els.progressLabel.textContent = 'Preparing…';
    els.progressLabel.removeAttribute('title');
    els.progressCount.textContent = '0% · 0 / ' + total;

    updateUI();
    setStatus('Compressing ' + total + ' image' + (total === 1 ? '' : 's') + ' on your device…', 'info');

    let completed = 0;
    let failed = 0;
    let cancelled = false;
    let unexpected = false;

    try {
        for (let index = 0; index < total; index += 1) {
            if (state.cancelRequested) {
                cancelled = true;
                break;
            }

            const item = items[index];
            item.status = 'working';
            item.error = '';
            updateRow(item);
            els.progressLabel.textContent = 'Compressing ' + item.name;
            els.progressLabel.title = item.name;
            els.progressCount.textContent = Math.round((index / total) * 100) + '% · ' + index + ' / ' + total;

            await nextFrame();

            try {
                const result = await compressFile(item.file, settings);
                item.result = result;
                item.status = 'done';
                completed += 1;
            } catch (error) {
                item.status = 'error';
                item.error = friendlyError(error);
                failed += 1;
            }

            updateRow(item);
            els.progress.value = index + 1;
            els.progressCount.textContent = Math.round(((index + 1) / total) * 100) + '% · ' + (index + 1) + ' / ' + total;
            await nextFrame();
        }
    } catch (error) {
        unexpected = true;
    } finally {
        state.compressing = false;
        state.cancelRequested = false;
        state.items.forEach(function (item) {
            if (item.status === 'working') {
                item.status = 'queued';
            }
        });
        els.progressLabel.textContent = 'Compressing images…';
        els.progressLabel.removeAttribute('title');
        updateUI();
    }

    if (unexpected) {
        setStatus('Compression stopped unexpectedly. Try again or use a different image.', 'error');
    } else if (cancelled) {
        const finished = completed
            ? ' ' + completed + ' finished image' + (completed === 1 ? ' is' : 's are') + ' ready to download.'
            : '';
        setStatus('Compression cancelled.' + finished, 'warning');
    } else if (completed > 0 && failed > 0) {
        setStatus('Compressed ' + completed + ' of ' + total + '. ' + failed + ' failed.', 'warning');
    } else if (completed > 0) {
        setStatus('Compressed ' + completed + ' image' + (completed === 1 ? '' : 's') + '.', 'success');
    } else if (failed > 0) {
        setStatus('No images were compressed. Check the errors in the queue.', 'error');
    } else {
        setStatus('Nothing to compress.', 'info');
    }
}

async function compressFile(file, settings) {
    const sourceType = resolveSourceType(file) || 'image/png';
    const requestedType = resolveOutputType(sourceType, settings.format);
    const decoded = await decodeImage(file);
    let canvas = null;

    try {
        const target = computeTargetSize(decoded.width, decoded.height, settings);
        canvas = document.createElement('canvas');
        canvas.width = target.width;
        canvas.height = target.height;

        const context = canvas.getContext('2d', { alpha: requestedType !== 'image/jpeg' });
        if (!context) {
            throw new Error('Canvas is unavailable.');
        }

        if (requestedType === 'image/jpeg') {
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, target.width, target.height);
        }

        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        context.drawImage(decoded.source, 0, 0, target.width, target.height);

        const quality = isLossy(requestedType) ? qualityRatio(settings.quality) : undefined;
        const blob = await encodeCanvas(canvas, requestedType, quality);
        const actualType = normalizeMime(blob.type || requestedType);
        const sameFormat = actualType === normalizeMime(sourceType);
        const sameDimensions = target.width === decoded.width && target.height === decoded.height;

        if (sameFormat && sameDimensions && blob.size >= file.size) {
            return {
                blob: file,
                size: file.size,
                sourceWidth: decoded.width,
                sourceHeight: decoded.height,
                width: target.width,
                height: target.height,
                type: normalizeMime(sourceType),
                requestedType: requestedType,
                limited: target.limited,
                keptOriginal: true
            };
        }

        return {
            blob: blob,
            size: blob.size,
            sourceWidth: decoded.width,
            sourceHeight: decoded.height,
            width: target.width,
            height: target.height,
            type: actualType,
            requestedType: requestedType,
            limited: target.limited,
            keptOriginal: false
        };
    } finally {
        try {
            decoded.close();
        } catch (error) {
            // Nothing to clean up.
        }
        if (canvas) {
            canvas.width = 0;
            canvas.height = 0;
        }
    }
}

async function decodeImage(file) {
    if (typeof createImageBitmap === 'function') {
        try {
            const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
            if (!bitmap.width || !bitmap.height) {
                bitmap.close();
                throw new Error('Image dimensions are invalid.');
            }
            return {
                source: bitmap,
                width: bitmap.width,
                height: bitmap.height,
                close: function () {
                    bitmap.close();
                }
            };
        } catch (error) {
            // Fall through to the image element path.
        }
    }

    const url = URL.createObjectURL(file);
    const image = new Image();
    image.decoding = 'async';

    try {
        if (typeof image.decode === 'function') {
            image.src = url;
            await image.decode();
        } else {
            await new Promise(function (resolve, reject) {
                image.onload = resolve;
                image.onerror = function () {
                    reject(new Error('Could not decode this image.'));
                };
                image.src = url;
            });
        }

        if (!image.naturalWidth || !image.naturalHeight) {
            throw new Error('Image dimensions are invalid.');
        }

        return {
            source: image,
            width: image.naturalWidth,
            height: image.naturalHeight,
            close: function () {
                URL.revokeObjectURL(url);
            }
        };
    } catch (error) {
        URL.revokeObjectURL(url);
        throw new Error('Could not decode this image.');
    }
}

function encodeCanvas(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
        if (typeof canvas.toBlob !== 'function') {
            reject(new Error('The browser cannot encode this image.'));
            return;
        }

        try {
            const callback = function (blob) {
                if (blob && blob.size > 0) {
                    resolve(blob);
                } else {
                    reject(new Error('The browser could not encode this image.'));
                }
            };

            if (quality === undefined) {
                canvas.toBlob(callback, type);
            } else {
                canvas.toBlob(callback, type, quality);
            }
        } catch (error) {
            reject(error);
        }
    });
}

function friendlyError(error) {
    const message = String(error && error.message ? error.message : error).toLowerCase();
    if (message.indexOf('decode') !== -1 || message.indexOf('read') !== -1) {
        return 'Could not read this image.';
    }
    if (message.indexOf('encode') !== -1 || message.indexOf('canvas') !== -1 || message.indexOf('blob') !== -1) {
        return 'Could not compress this image.';
    }
    if (message.indexOf('too large') !== -1 || message.indexOf('memory') !== -1) {
        return 'This image is too large for the browser to process.';
    }
    return 'Could not process this image.';
}

function downloadItem(item) {
    if (!item || !item.result) return;
    const name = downloadName(item.file.name, item.result.type);
    downloadBlob(item.result.blob, name);
    setStatus('Download started.', 'success');
}

function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
        URL.revokeObjectURL(url);
    }, 60000);
}

function dateStamp() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return now.getFullYear() + '-' + month + '-' + day;
}

async function downloadAll() {
    if (isBusy()) return;

    const doneItems = state.items.filter(function (item) {
        return item.status === 'done' && item.result;
    });
    if (!doneItems.length) return;

    state.preparingZip = true;
    updateUI();
    setStatus('Building the ZIP on your device…', 'info');

    try {
        const used = new Set();
        const entries = doneItems.map(function (item) {
            return {
                name: uniqueFilename(downloadName(item.file.name, item.result.type), used),
                blob: item.result.blob
            };
        });
        const zip = await buildZip(entries);
        downloadBlob(zip, 'pixelshrink-images-' + dateStamp() + '.zip');
        setStatus('Downloaded a ZIP with ' + entries.length + ' image' + (entries.length === 1 ? '' : 's') + '.', 'success');
    } catch (error) {
        setStatus('Could not create the ZIP. Try downloading images individually.', 'error');
    } finally {
        state.preparingZip = false;
        updateUI();
    }
}

function onFileListClick(event) {
    if (!(event.target instanceof Element)) return;

    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const row = button.closest('.file-row');
    if (!row) return;

    const item = state.items.find(function (candidate) {
        return candidate.id === row.dataset.id;
    });
    if (!item) return;

    const action = button.dataset.action;
    if (action === 'remove') {
        removeItem(item.id);
    } else if (action === 'download') {
        downloadItem(item);
    } else if (action === 'preview') {
        openPreview(item);
    }
}

async function removeItem(id) {
    if (isBusy()) return;

    const index = state.items.findIndex(function (item) {
        return item.id === id;
    });
    if (index === -1) return;

    const item = state.items[index];
    if (item.removing) return;
    item.removing = true;

    if (state.preview && state.preview.item.id === id && els.previewDialog && els.previewDialog.open) {
        els.previewDialog.close();
    }

    const refs = state.rows.get(item.id);
    if (refs && window.PixelShrinkMotion) {
        await window.PixelShrinkMotion.exitRow(refs.row);
    }

    URL.revokeObjectURL(item.thumbUrl);

    if (refs) {
        refs.row.remove();
    }
    state.rows.delete(item.id);
    state.items.splice(index, 1);

    updateUI();
    setStatus('Image removed.', 'info');

    const next = state.items[index] || state.items[index - 1];
    if (next) {
        const nextRefs = state.rows.get(next.id);
        if (nextRefs) nextRefs.remove.focus();
    } else {
        els.dropzone.focus();
    }
}

function clearAll() {
    if (isBusy()) return;

    if (els.previewDialog && els.previewDialog.open) {
        els.previewDialog.close();
    }

    state.items.forEach(function (item) {
        URL.revokeObjectURL(item.thumbUrl);
    });

    state.items = [];
    state.rows.clear();
    state.lastSettingsKey = null;
    els.fileList.replaceChildren();
    els.fileInput.value = '';
    setQueueNotice(null);

    updateUI();
    setStatus('All images cleared.', 'info');
    els.dropzone.focus();
}

function setCompareMode(mode) {
    const valid = mode === 'side' || mode === 'single' ? mode : 'split';
    state.compareMode = valid;
    const order = ['split', 'side', 'single'];
    els.compareModeButtons.forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.dataset.compareMode === valid));
    });
    if (els.compareModes && window.PixelShrinkMotion) {
        window.PixelShrinkMotion.moveThumb(els.compareModes, Math.max(0, order.indexOf(valid)));
    }
    if (els.compareSplitView) els.compareSplitView.hidden = valid !== 'split';
    if (els.compareSideView) els.compareSideView.hidden = valid !== 'side';
    if (els.compareSingleView) els.compareSingleView.hidden = valid !== 'single';
}

function openPreview(item) {
    if (!item || !item.result) return;
    if (!els.previewDialog) return;
    if (els.previewDialog.open) return;

    cleanupPreview();

    const result = item.result;
    const percent = percentSmaller(item.file.size, result.size);
    const saving = percent > 0
        ? '-' + percent + '% (' + formatBytes(item.file.size - result.size) + ')'
        : percent < 0
            ? '+' + Math.abs(percent) + '%'
            : 'Same size';

    const url = URL.createObjectURL(result.blob);
    const originalUrl = item.thumbUrl || url;

    if (typeof els.previewDialog.showModal !== 'function') {
        openInNewTab(url);
        return;
    }

    els.previewTitle.textContent = item.name;
    els.previewImage.alt = item.name;
    els.previewImage.src = url;
    if (els.previewOriginalSplit) {
        els.previewOriginalSplit.alt = 'Original ' + item.name;
        els.previewOriginalSplit.src = originalUrl;
    }
    if (els.previewResultSplit) {
        els.previewResultSplit.alt = 'Compressed ' + item.name;
        els.previewResultSplit.src = url;
    }
    if (els.previewOriginalSide) {
        els.previewOriginalSide.alt = 'Original ' + item.name;
        els.previewOriginalSide.src = originalUrl;
    }
    if (els.previewResultSide) {
        els.previewResultSide.alt = 'Compressed ' + item.name;
        els.previewResultSide.src = url;
    }
    if (els.sideOriginalSize) {
        els.sideOriginalSize.textContent = formatBytes(item.file.size);
    }
    if (els.sideResultSize) {
        els.sideResultSize.textContent = formatBytes(result.size);
    }
    if (els.compareScrubber) {
        els.compareScrubber.value = '50';
    }
    if (els.compareSplitView) {
        els.compareSplitView.style.setProperty('--split', '50%');
    }
    setCompareMode(state.compareMode);

    if (els.previewStatOriginal) els.previewStatOriginal.textContent = formatBytes(item.file.size);
    if (els.previewStatCompressed) els.previewStatCompressed.textContent = formatBytes(result.size);
    if (els.previewStatSaved) els.previewStatSaved.textContent = saving;
    if (els.previewStatDims) els.previewStatDims.textContent = result.width + ' × ' + result.height;

    els.previewMeta.textContent = 'Output format: ' + formatLabel(result.type) +
        (result.keptOriginal ? ' · original kept' : '');

    const notes = [];
    if (result.keptOriginal) {
        notes.push('This file was already smaller, so the original was kept.');
    }
    if (item.isGif) {
        notes.push('GIF input is processed from its first frame.');
    }
    if (result.type === 'image/jpeg' &&
        (item.sourceType === 'image/png' || item.sourceType === 'image/webp' || item.sourceType === 'image/gif')) {
        notes.push('JPEG output does not support transparency; any transparent areas were filled with white.');
    }
    if (result.limited) {
        notes.push('This image was scaled down to fit the browser\'s canvas limits.');
    }
    els.previewNote.textContent = notes.join(' ');
    els.previewNote.hidden = notes.length === 0;
    els.previewDownload.setAttribute('aria-label', 'Download ' + item.name);

    state.preview = { item: item, url: url };
    els.previewDialog.showModal();
    if (window.PixelShrinkMotion) {
        window.PixelShrinkMotion.enterDialog(els.previewDialog);
    }
}

function cleanupPreview() {
    if (state.preview) {
        URL.revokeObjectURL(state.preview.url);
        state.preview = null;
    }
    if (!els) return;
    [
        els.previewImage,
        els.previewOriginalSplit,
        els.previewResultSplit,
        els.previewOriginalSide,
        els.previewResultSide
    ].forEach(function (img) {
        if (img) {
            img.removeAttribute('src');
            img.alt = '';
        }
    });
    if (els.previewTitle) els.previewTitle.textContent = 'Preview';
    if (els.previewMeta) els.previewMeta.textContent = '';
    if (els.previewStatOriginal) els.previewStatOriginal.textContent = '';
    if (els.previewStatCompressed) els.previewStatCompressed.textContent = '';
    if (els.previewStatSaved) els.previewStatSaved.textContent = '';
    if (els.previewStatDims) els.previewStatDims.textContent = '';
    if (els.sideOriginalSize) els.sideOriginalSize.textContent = '';
    if (els.sideResultSize) els.sideResultSize.textContent = '';
    if (els.previewNote) {
        els.previewNote.textContent = '';
        els.previewNote.hidden = true;
    }
    if (els.previewDownload) els.previewDownload.removeAttribute('aria-label');
}

function openInNewTab(url) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
        URL.revokeObjectURL(url);
    }, 60000);
}

function handleDragEnter(event) {
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    state.dragDepth += 1;
    els.dropzone.classList.add('is-dragover');
    if (els.dragOverlay && !isBusy()) {
        const wasHidden = els.dragOverlay.hidden;
        els.dragOverlay.hidden = false;
        if (wasHidden && window.PixelShrinkMotion) {
            window.PixelShrinkMotion.enterOverlay(els.dragOverlay);
        }
    }
}

function handleDragOver(event) {
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'copy';
    }
    els.dropzone.classList.add('is-dragover');
    if (els.dragOverlay && !isBusy()) {
        const wasHidden = els.dragOverlay.hidden;
        els.dragOverlay.hidden = false;
        if (wasHidden && window.PixelShrinkMotion) {
            window.PixelShrinkMotion.enterOverlay(els.dragOverlay);
        }
    }
}

function handleDragLeave() {
    if (!state.dragDepth && !els.dropzone.classList.contains('is-dragover')) return;
    state.dragDepth = Math.max(0, state.dragDepth - 1);
    if (!state.dragDepth) {
        els.dropzone.classList.remove('is-dragover');
        if (els.dragOverlay) els.dragOverlay.hidden = true;
    }
}

function handleDrop(event) {
    const files = event.dataTransfer && event.dataTransfer.files
        ? Array.from(event.dataTransfer.files)
        : [];

    state.dragDepth = 0;
    els.dropzone.classList.remove('is-dragover');
    if (els.dragOverlay) els.dragOverlay.hidden = true;

    if (!files.length) return;
    event.preventDefault();

    if (isBusy()) {
        setStatus('Wait for the current task to finish before adding more.', 'warning');
        return;
    }

    addFiles(files);
}

function handlePaste(event) {
    if (isEditableTarget(event.target)) return;

    const files = event.clipboardData && event.clipboardData.files
        ? Array.from(event.clipboardData.files)
        : [];

    if (!files.length) return;
    event.preventDefault();

    if (isBusy()) {
        setStatus('Wait for the current task to finish before adding more.', 'warning');
        return;
    }

    addFiles(files);
}

function hasFileDrag(event) {
    if (!event.dataTransfer || !event.dataTransfer.types) return false;
    return Array.from(event.dataTransfer.types).indexOf('Files') !== -1;
}

function isEditableTarget(target) {
    return target instanceof Element &&
        Boolean(target.closest('input, textarea, select, [contenteditable]'));
}

function handlePageHide(event) {
    if (event.persisted) return;
    state.items.forEach(function (item) {
        URL.revokeObjectURL(item.thumbUrl);
    });
    if (state.preview) {
        URL.revokeObjectURL(state.preview.url);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
    init();
}
