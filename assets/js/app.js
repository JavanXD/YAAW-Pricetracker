/**
 * YAAW.de list page — AJAX via POST JSON (email never in URLs).
 */

function yaawApiBase() {
    var cfg = window.YAAW_CONFIG || {};
    var base = cfg.API_BASE != null ? String(cfg.API_BASE) : '';
    return base.replace(/\/$/, '');
}

function yaawControlPath() {
    return yaawApiBase() === '' ? 'core/control/' : yaawApiBase() + '/core/control/';
}

var path = yaawControlPath();

function yaawT(key, params) {
    if (window.yaawI18n && typeof window.yaawI18n.t === 'function') {
        return window.yaawI18n.t(key, params);
    }
    return key;
}

function yaawApiErrorFromResponse(response) {
    if (response && response.code && window.yaawI18n && window.yaawI18n.apiCode) {
        var localized = window.yaawI18n.apiCode(response.code);
        if (localized && localized !== response.code) {
            return localized;
        }
    }
    return response && response.error ? String(response.error) : '';
}

function yaaw_price_alarm_is_invalid_client(value) {
    if (value === '' || value == null) {
        return false;
    }
    var n = parseFloat(String(value).replace(',', '.'));
    return Number.isNaN(n) || n < 0;
}

function isValidEmailAddress(emailAddress) {
    var pattern = /^([a-z\d!#$%&'*+\-\/=?^_`{|}~\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF]+(\.[a-z\d!#$%&'*+\-\/=?^_`{|}~\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF]+)*|"((([ \t]*\r\n)?[ \t]+)?([\x01-\x08\x0b\x0c\x0e-\x1f\x7f\x21\x23-\x5b\x5d-\x7e\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF]|\\[\x01-\x09\x0b\x0c\x0d-\x7f\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF]))*(([ \t]*\r\n)?[ \t]+)?")@(([a-z\d\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF]|[a-z\d\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF][a-z\d\-._~\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF]*[a-z\d\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF])\.)+([a-z\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF]|[a-z\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF][a-z\d\-._~\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF]*[a-z\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF])\.?$/i;
    return pattern.test(emailAddress);
}

function escapeHtml(text) {
    if (text == null) {
        return '';
    }
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Decode common HTML entities for textContent display (never parses HTML / XSS-safe).
 */
function yaawPlainText(text) {
    if (text == null) {
        return '';
    }
    var s = String(text);
    s = s.replace(/&nbsp;/gi, ' ').replace(/\u00a0/g, ' ');
    s = s.replace(/&amp;/gi, '&');
    s = s.replace(/&quot;/gi, '"');
    s = s.replace(/&#0*39;/gi, "'").replace(/&apos;/gi, "'");
    s = s.replace(/&lt;/gi, '<').replace(/&gt;/gi, '>');
    s = s.replace(/&#x([0-9a-f]+);/gi, function (_m, hex) {
        var cp = parseInt(hex, 16);
        if (!Number.isFinite(cp) || cp < 0 || cp > 0x10ffff) {
            return '';
        }
        try {
            return String.fromCodePoint(cp);
        } catch (e) {
            return '';
        }
    });
    s = s.replace(/&#(\d+);/g, function (_m, dec) {
        var cp = parseInt(dec, 10);
        if (!Number.isFinite(cp) || cp < 0 || cp > 0x10ffff) {
            return '';
        }
        try {
            return String.fromCodePoint(cp);
        } catch (e) {
            return '';
        }
    });
    return s;
}

function yaawFormatMoney(amount, code) {
    if (window.yaawMoney && typeof window.yaawMoney.format === 'function') {
        return window.yaawMoney.format(amount, code);
    }
    if (amount == null || Number.isNaN(Number(amount))) {
        return '—';
    }
    return String(amount);
}

function yaawSafeHttpsUrl(raw) {
    if (raw == null || raw === '') {
        return null;
    }
    var value = String(raw);
    if (value.indexOf('%') !== -1) {
        try {
            value = decodeURIComponent(value);
        } catch (e) {
            return null;
        }
    }
    try {
        var u = new URL(value);
        if (u.protocol !== 'https:') {
            return null;
        }
        if (u.username || u.password) {
            return null;
        }
        if (u.port && u.port !== '443') {
            return null;
        }
        var lower = u.href.toLowerCase();
        if (lower.indexOf('javascript:') === 0 || lower.indexOf('data:') === 0) {
            return null;
        }
        return u.href;
    } catch (err) {
        return null;
    }
}

function yaawApiPost(endpoint, payload) {
    var body = payload || {};
    if (typeof email !== 'undefined' && email) {
        body.email = email;
    }
    var headers = {};
    if (window.yaawI18n && typeof window.yaawI18n.getLang === 'function') {
        headers['Accept-Language'] = window.yaawI18n.getLang();
    }
    return $.ajax({
        url: path + endpoint,
        method: 'POST',
        contentType: 'application/json; charset=utf-8',
        dataType: 'json',
        headers: headers,
        data: JSON.stringify(body)
    });
}

var boot = yaawSession.bootstrapFromUrl();
var email = boot.email;
var urlIntent = boot.productUrl;
var pendingActions = boot.pending;
var yaawAllProducts = [];
var yaawListFilter = 'all';
var yaawListSort = 'default';

var yaawHasStoredEmail = !!(email && isValidEmailAddress(email));
if (!yaawHasStoredEmail) {
    email = '';
}

function refreshAccountUi() {
    var el = document.getElementById('yaaw-account-email');
    var panel = document.getElementById('yaaw-account-panel');
    if (el) {
        el.textContent = email;
    }
    if (panel) {
        panel.classList.toggle('d-none', !email || !isValidEmailAddress(email));
    }
}

function yaawEnsureEmailBeforeSave(done) {
    if (email && isValidEmailAddress(email)) {
        done();
        return;
    }
    yaawUi.prompt({
        title: yaawT('dialog.firstSaveEmailTitle'),
        label: yaawT('dialog.firstSaveEmailLabel'),
        defaultValue: '',
        inputType: 'email'
    }).then(function (next) {
        if (!next) {
            return;
        }
        if (!isValidEmailAddress(next)) {
            yaawUi.toastError(yaawT('toast.invalidEmail'));
            return;
        }
        yaawSession.setEmail(next);
        email = next;
        refreshAccountUi();
        done();
    });
}

function yaawChangeEmail() {
    yaawUi.prompt({
        title: yaawT('dialog.changeEmailTitle'),
        label: yaawT('dialog.changeEmailLabel'),
        defaultValue: email,
        inputType: 'email'
    }).then(function (next) {
        if (!next) {
            return;
        }
        if (!isValidEmailAddress(next)) {
            yaawUi.toastError(yaawT('toast.invalidEmail'));
            return;
        }
        yaawSession.setEmail(next);
        email = next;
        refreshAccountUi();
        loadProductList();
        yaawUi.toastSuccess(yaawT('toast.emailUpdated'));
    });
}

function yaawForgetMe() {
    yaawUi.confirm({
        title: yaawT('dialog.forgetTitle'),
        message: yaawT('dialog.forgetMessage'),
        confirmLabel: yaawT('dialog.forgetConfirm'),
        cancelLabel: yaawT('dialog.cancel'),
        danger: true
    }).then(function (ok) {
        if (!ok) {
            return;
        }
        yaawSession.clearSession();
        window.location.href = 'index.html';
    });
}

if (urlIntent) {
    $('#product_url').val(urlIntent);
    var urlIntentInput = document.getElementById('product_url');
    if (urlIntentInput) {
        urlIntentInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    $('html, body').animate({ scrollTop: $(document).height() }, 'slow');
}

var yaawAddProductInFlight = false;

function addProduct(form, event) {
    event.preventDefault();
    if (yaawAddProductInFlight) {
        return false;
    }

    var productLink = form.product_url.value;
    var priceAlarm = form.price.value;
    var submitBtn = form.querySelector('button[type="submit"]');

    $('input[name=product_url]').removeClass('is-invalid');
    $('input[name=price]').removeClass('is-invalid');

    if (productLink === '') {
        $('input[name=product_url]').addClass('is-invalid');
        yaawUi.toastError(yaawT('toast.enterProductUrl'));
        return false;
    }
    if (yaaw_price_alarm_is_invalid_client(priceAlarm)) {
        $('input[name=price]').addClass('is-invalid');
        yaawUi.toastError(yaawT('toast.invalidTargetPrice'));
        return false;
    }
    var payload = { product_url: productLink };
    if (priceAlarm !== '') {
        payload.priceAlarm = priceAlarm;
    }
    yaawEnsureEmailBeforeSave(function () {
        yaawAddProductInFlight = true;
        if (submitBtn) {
            submitBtn.disabled = true;
        }
        yaawApiPost('addProduct.php', payload)
        .done(function (response) {
            if (response && typeof response.error !== 'undefined') {
                yaawUi.toastError(
                    yaawApiErrorFromResponse(response) || yaawT('toast.saveFailed')
                );
                return;
            }
            loadProductList();
            if (window.yaawPriceHint && typeof window.yaawPriceHint.reset === 'function') {
                window.yaawPriceHint.reset();
            } else {
                form.product_url.value = '';
                form.price.value = '';
            }
            if (response && response.info) {
                yaawUi.toastInfo(response.info);
            } else {
                yaawUi.toastSuccess(yaawT('toast.productSaved'));
            }
        })
        .fail(function (xhr) {
            var msg = yaawT('toast.saveFailed');
            try {
                var parsed = JSON.parse(xhr.responseText);
                if (parsed && (parsed.error || parsed.code)) {
                    msg = yaawApiErrorFromResponse(parsed) || msg;
                } else if (xhr.status === 0) {
                    msg = yaawT('toast.connectionFailed');
                }
            } catch (e) {
                // keep default
            }
            yaawUi.toastError(msg);
        })
        .always(function () {
            yaawAddProductInFlight = false;
            if (submitBtn) {
                submitBtn.disabled = false;
            }
        });
    });

    return false;
}

function removeProduct(TrackID) {
    yaawUi.confirm({
        title: yaawT('dialog.removeTitle'),
        message: yaawT('dialog.removeMessage'),
        confirmLabel: yaawT('dialog.removeConfirm'),
        cancelLabel: yaawT('dialog.cancel'),
        danger: true
    }).then(function (ok) {
        if (!ok) {
            return;
        }
        yaawApiPost('removeProduct.php', { TrackID: TrackID })
            .done(function () {
                loadProductList();
                yaawUi.toastSuccess(yaawT('toast.productRemoved'));
            })
            .fail(function () {
                yaawUi.toastError(yaawT('toast.removeFailed'));
            });
    });
}

function yaawSetEmptyProductsVisible(show) {
    var el = document.getElementById('yaaw-empty-products');
    if (el) {
        el.classList.toggle('d-none', !show);
    }
}

function yaawToolbarVisible(show) {
    var bar = document.getElementById('yaaw-list-toolbar');
    if (bar) {
        bar.classList.toggle('d-none', !show);
    }
}

function yaawProductBelowAlarm(product) {
    var alarm = parseFloat(String(product.PriceAlarm).replace(',', '.'));
    var latest = parseFloat(String(product.LatestPrice || '').replace(',', '.'));
    return alarm > 0 && latest > 0 && latest <= alarm;
}

function yaawSortProducts(items) {
    var list = items.slice();
    list.sort(function (a, b) {
        if (yaawListSort === 'name') {
            var collate =
                window.yaawI18n && window.yaawI18n.intlLocale
                    ? window.yaawI18n.intlLocale()
                    : 'de';
            return String(a.ProductTitle || '').localeCompare(String(b.ProductTitle || ''), collate);
        }
        if (yaawListSort === 'price') {
            var pa = parseFloat(String(a.LatestPrice || '999999').replace(',', '.'));
            var pb = parseFloat(String(b.LatestPrice || '999999').replace(',', '.'));
            return pa - pb;
        }
        if (yaawListSort === 'favorites') {
            return (b.IsFavorite == 1) - (a.IsFavorite == 1);
        }
        if (yaawListSort === 'drop') {
            var dropA = yaawPriceDropRatio(a);
            var dropB = yaawPriceDropRatio(b);
            return dropB - dropA;
        }
        return 0;
    });
    return list;
}

function yaawPriceDropRatio(product) {
    var latest = parseFloat(String(product.LatestPrice || '').replace(',', '.'));
    var peak = parseFloat(String(product.Max || '').replace(',', '.'));
    if (!(peak > 0 && latest > 0)) {
        return 0;
    }
    return (peak - latest) / peak;
}

function yaawFilterProducts(items) {
    return items.filter(function (product) {
        if (yaawListFilter === 'favorites') {
            return product.IsFavorite == 1;
        }
        if (yaawListFilter === 'below') {
            return yaawProductBelowAlarm(product);
        }
        return true;
    });
}

function renderProductListFromCache() {
    $('#accordion .card').remove();
    if (!yaawAllProducts.length) {
        yaawSetEmptyProductsVisible(true);
        yaawToolbarVisible(false);
        return;
    }
    yaawToolbarVisible(true);
    yaawSetEmptyProductsVisible(false);
    var visible = yaawSortProducts(yaawFilterProducts(yaawAllProducts));
    visible.forEach(function (item) {
        addProductToLayout(item);
    });
    if (!visible.length) {
        yaawSetEmptyProductsVisible(true);
    }
}

function savePriceAlarm(trackId, rawValue) {
    if (yaaw_price_alarm_is_invalid_client(rawValue)) {
        yaawUi.toastError(yaawT('toast.invalidTargetPrice'));
        return;
    }
    var payload = { TrackID: trackId };
    if (rawValue !== '') {
        payload.priceAlarm = rawValue;
    } else {
        payload.priceAlarm = '';
    }
    yaawApiPost('updatePriceAlarm.php', payload)
        .done(function () {
            loadProductList();
            yaawUi.toastSuccess(yaawT('toast.alarmUpdated'));
        })
        .fail(function () {
            yaawUi.toastError(yaawT('toast.alarmSaveFailed'));
        });
}

function yaawAppendIconButton(parent, options) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = options.className;
    btn.title = options.title;
    btn.setAttribute('aria-label', options.title);
    if (options.trackId != null) {
        btn.setAttribute('data-track-id', String(options.trackId));
    }
    if (options.action) {
        btn.setAttribute('data-yaaw-action', options.action);
    }
    parent.appendChild(btn);
    return btn;
}

function addProductToLayout(product) {
    var trackId = parseInt(product.TrackID, 10);
    var productId = parseInt(product.ProductID, 10);
    if (Number.isNaN(trackId) || Number.isNaN(productId)) {
        return;
    }

    var titleText = yaawPlainText(product.ProductTitle == null ? '' : product.ProductTitle);
    var productUrl = yaawSafeHttpsUrl(product.ProductUrl);
    var imageUrl = yaawSafeHttpsUrl(product.ProductImage);
    var code = product.ProductCode == null ? 'EUR' : String(product.ProductCode);
    var latestVal = parseFloat(String(product.LatestPrice || '').replace(',', '.'));
    var maxVal = parseFloat(String(product.Max || '').replace(',', '.'));
    var startedVal = parseFloat(String(product.PriceStarted || '').replace(',', '.'));

    var card = document.createElement('div');
    card.className = 'card mb-2 yaaw-product-card';
    card.id = 'card_' + trackId;
    card.setAttribute('data-track-id', String(trackId));
    card.setAttribute('data-product-id', String(productId));
    card.setAttribute('data-price-alarm', String(product.PriceAlarm || '0'));
    card.setAttribute('data-currency', code);

    var header = document.createElement('div');
    header.className = 'card-header border-bottom-0';
    header.setAttribute('role', 'tab');
    header.id = 'heading_' + trackId;

    var headerInner = document.createElement('div');
    headerInner.className = 'yaaw-product-header notranslate';

    var titleWrap = document.createElement('div');
    titleWrap.className = 'yaaw-product-title-wrap';

    if (window.yaawChart && Array.isArray(product.Sparkline) && product.Sparkline.length > 0) {
        var spark = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        spark.className = 'yaaw-sparkline';
        window.yaawChart.renderSparkline(spark, product.Sparkline);
        titleWrap.appendChild(spark);
    }

    var titleLink = document.createElement('a');
    titleLink.className = 'yaaw-product-title';
    titleLink.setAttribute('data-bs-toggle', 'collapse');
    titleLink.setAttribute('data-bs-parent', '#accordion');
    titleLink.href = '#collapse_' + trackId;
    titleLink.setAttribute('aria-expanded', 'false');
    titleLink.setAttribute('aria-controls', 'collapse_' + trackId);
    titleLink.textContent = titleText;
    titleWrap.appendChild(titleLink);

    var actions = document.createElement('div');
    actions.className = 'yaaw-product-actions';
    yaawAppendIconButton(actions, {
        className: 'btn btn-sm btn-outline-secondary yaaw-icon-btn fa fa-remove',
        title: yaawT('product.stopWatching'),
        trackId: trackId,
        action: 'remove'
    });
    var favClass = product.IsFavorite == 1 ? 'btn btn-sm btn-outline-secondary yaaw-icon-btn text-danger fa fa-heart' : 'btn btn-sm btn-outline-secondary yaaw-icon-btn fa fa-heart';
    yaawAppendIconButton(actions, {
        className: favClass,
        title: yaawT('product.favorite'),
        trackId: trackId,
        action: 'favorite'
    });
    var muteClass = product.IsMuted == 1 ? 'btn btn-sm btn-outline-secondary yaaw-icon-btn fa-bell-slash fa' : 'btn btn-sm btn-outline-secondary yaaw-icon-btn fa-bell text-success fa';
    yaawAppendIconButton(actions, {
        className: muteClass,
        title: yaawT('product.toggleNotify'),
        trackId: trackId,
        action: 'mute'
    });

    headerInner.appendChild(titleWrap);
    headerInner.appendChild(actions);

    var priceRow = document.createElement('div');
    priceRow.className = 'yaaw-product-price-row';
    if (!Number.isNaN(latestVal) && latestVal > 0) {
        var priceLabel = document.createElement('span');
        priceLabel.className = 'yaaw-product-price';
        priceLabel.textContent = yaawFormatMoney(latestVal, code);
        priceRow.appendChild(priceLabel);
        if (!Number.isNaN(maxVal) && maxVal > latestVal) {
            var savePct = Math.round((1 - latestVal / maxVal) * 100);
            if (savePct > 0) {
                var saveBadge = document.createElement('span');
                saveBadge.className = 'badge rounded-pill text-bg-warning yaaw-save-badge';
                saveBadge.textContent = '−' + savePct + ' %';
                priceRow.appendChild(saveBadge);
            }
        }
    }

    var alarmRow = document.createElement('div');
    alarmRow.className = 'yaaw-alarm-inline';
    var alarmLabel = document.createElement('span');
    alarmLabel.className = 'small text-muted';
    alarmLabel.textContent = yaawT('product.targetPrice');
    var alarmInput = document.createElement('input');
    alarmInput.type = 'text';
    alarmInput.className = 'form-control form-control-sm';
    alarmInput.setAttribute('data-yaaw-alarm-input', String(trackId));
    alarmInput.setAttribute('aria-label', yaawT('product.targetPriceFor', { title: titleText }));
    alarmInput.value =
        product.PriceAlarm && parseFloat(String(product.PriceAlarm)) > 0
            ? String(product.PriceAlarm)
            : '';
    var alarmSave = document.createElement('button');
    alarmSave.type = 'button';
    alarmSave.className = 'btn btn-sm btn-outline-secondary yaaw-icon-btn fa fa-pencil';
    alarmSave.title = yaawT('product.editAlarm');
    alarmSave.setAttribute('aria-label', yaawT('product.editAlarm'));
    alarmSave.setAttribute('data-yaaw-action', 'edit-alarm');
    alarmSave.setAttribute('data-track-id', String(trackId));
    alarmRow.appendChild(alarmLabel);
    alarmRow.appendChild(alarmInput);
    alarmRow.appendChild(alarmSave);
    var startNote = document.createElement('span');
    startNote.className = 'small text-muted yaaw-start-price';
    if (!Number.isNaN(startedVal) && startedVal > 0) {
        startNote.textContent = yaawT('product.startPrice', {
            price: yaawFormatMoney(startedVal, code),
        });
    } else if (product.PriceStarted) {
        startNote.textContent = yaawT('product.startPrice', {
            price: yaawFormatMoney(product.PriceStarted, code),
        });
    }
    alarmRow.appendChild(startNote);

    header.appendChild(headerInner);
    if (priceRow.childNodes.length) {
        header.appendChild(priceRow);
    }
    header.appendChild(alarmRow);

    var collapse = document.createElement('div');
    collapse.id = 'collapse_' + trackId;
    collapse.className = 'collapse';
    collapse.setAttribute('role', 'tabpanel');
    collapse.setAttribute('aria-labelledby', 'heading_' + trackId);

    var body = document.createElement('div');
    body.className = 'card-body pt-2';

    var row = document.createElement('div');
    row.className = 'd-flex gap-2 align-items-start mb-2';

    if (imageUrl) {
        var img = document.createElement('img');
        img.src = imageUrl;
        img.alt = titleText;
        img.className = 'amazon-image flex-shrink-0';
        img.loading = 'lazy';
        row.appendChild(img);
    }

    if (productUrl) {
        var shopLink = document.createElement('a');
        shopLink.href = productUrl;
        shopLink.target = '_blank';
        shopLink.rel = 'noreferrer noopener';
        shopLink.className = 'small text-muted';
        shopLink.textContent = titleText;
        row.appendChild(shopLink);
    } else {
        var titleOnly = document.createElement('span');
        titleOnly.className = 'small text-muted';
        titleOnly.textContent = titleText;
        row.appendChild(titleOnly);
    }

    var btnRow = document.createElement('div');
    btnRow.className = 'd-flex flex-wrap gap-2';
    if (productUrl) {
        var offer = document.createElement('a');
        offer.href = productUrl;
        offer.target = '_blank';
        offer.rel = 'noreferrer';
        offer.className = 'btn btn-sm btn-outline-secondary text-success';
        var cartIcon = document.createElement('i');
        cartIcon.className = 'fa fa-shopping-cart';
        cartIcon.setAttribute('aria-hidden', 'true');
        offer.appendChild(cartIcon);
        offer.appendChild(document.createTextNode(' ' + yaawT('product.toOffer')));
        btnRow.appendChild(offer);
    }
    var chartBtn = document.createElement('button');
    chartBtn.type = 'button';
    chartBtn.className = 'btn btn-sm btn-outline-secondary text-warning';
    chartBtn.setAttribute('data-yaaw-action', 'chart');
    chartBtn.setAttribute('data-product-id', String(productId));
    chartBtn.setAttribute('data-track-id', String(trackId));
    var chartIcon = document.createElement('i');
    chartIcon.className = 'fa fa-line-chart';
    chartIcon.setAttribute('aria-hidden', 'true');
    chartBtn.appendChild(chartIcon);
    chartBtn.appendChild(document.createTextNode(' ' + yaawT('product.history')));
    btnRow.appendChild(chartBtn);

    var chartDiv = document.createElement('div');
    chartDiv.id = 'chart_' + trackId;
    chartDiv.className = 'chart';

    body.appendChild(row);
    body.appendChild(btnRow);
    body.appendChild(chartDiv);
    collapse.appendChild(body);

    card.appendChild(header);
    card.appendChild(collapse);

    var accordion = document.getElementById('accordion');
    if (accordion) {
        accordion.appendChild(card);
    }
}

function loadProductList() {
    if (!email || !isValidEmailAddress(email)) {
        yaawAllProducts = [];
        renderProductListFromCache();
        yaawToolbarVisible(false);
        return $.Deferred().resolve().promise();
    }
    return yaawApiPost('getProductList.php', {})
        .done(function (response) {
            if (typeof response.error !== 'undefined') {
                yaawAllProducts = [];
                renderProductListFromCache();
                if (response.code === 'empty') {
                    yaawSetEmptyProductsVisible(true);
                }
                return;
            }
            yaawAllProducts = Array.isArray(response) ? response : [];
            renderProductListFromCache();
        })
        .fail(function () {
            yaawUi.toastError(yaawT('toast.listLoadFailed'));
        });
}

function favoriteTrack(TrackID) {
    yaawApiPost('favoriteTrack.php', { TrackID: TrackID })
        .done(function () {
            loadProductList();
        })
        .fail(function () {
            yaawUi.toastError(yaawT('toast.favoriteFailed'));
        });
}

function muteTrack(TrackID) {
    yaawApiPost('muteTrack.php', { TrackID: TrackID })
        .done(function () {
            loadProductList();
        })
        .fail(function () {
            yaawUi.toastError(yaawT('toast.muteFailed'));
        });
}

function processPendingHashActions() {
    if (pendingActions.removeTrack) {
        removeProduct(parseInt(pendingActions.removeTrack, 10));
        pendingActions.removeTrack = null;
    }
    if (pendingActions.muteTrack) {
        var muteVal = pendingActions.mute === '1' ? 1 : 0;
        yaawApiPost('muteTrack.php', {
            TrackID: parseInt(pendingActions.muteTrack, 10),
            mute: muteVal
        }).done(function () {
            loadProductList();
        });
        pendingActions.muteTrack = null;
    }
}

function loadChart(ProductID, TrackID) {
    var host = document.getElementById('chart_' + TrackID);
    if (!host || !window.yaawChart) {
        return;
    }
    host.textContent = yaawT('chart.loading');
    yaawApiPost('getProductPrices.php', { ProductID: ProductID })
        .done(function (data) {
            if (data && data.error) {
                host.textContent = yaawT('chart.unavailable');
                return;
            }
            var card = document.getElementById('card_' + TrackID);
            var alarm = card ? card.getAttribute('data-price-alarm') : '0';
            var currency = card ? card.getAttribute('data-currency') : '';
            window.yaawChart.mountDetail(host, {
                points: window.yaawChart.pointsFromPayload(data),
                targetPrice: alarm,
                currency: currency,
                rangeDays: 90,
            });
        })
        .fail(function () {
            host.textContent = yaawT('chart.loadFailed');
        });
}

function yaawNormalizeAmazonUrlInput(input) {
    if (input && window.yaawAmazonUrl && typeof window.yaawAmazonUrl.applyToInput === 'function') {
        window.yaawAmazonUrl.applyToInput(input);
    }
}

$(function () {
    refreshAccountUi();
    loadProductList().always(function () {
        processPendingHashActions();
    });

    $('#accordion').on('click', '[data-yaaw-action]', function (event) {
        var action = this.getAttribute('data-yaaw-action');
        var trackId = parseInt(this.getAttribute('data-track-id'), 10);
        if (action === 'remove' || action === 'favorite' || action === 'mute') {
            event.stopPropagation();
        }
        if (action === 'remove' && !Number.isNaN(trackId)) {
            removeProduct(trackId);
        } else if (action === 'favorite' && !Number.isNaN(trackId)) {
            favoriteTrack(trackId);
        } else if (action === 'mute' && !Number.isNaN(trackId)) {
            muteTrack(trackId);
        } else if (action === 'chart') {
            var productId = parseInt(this.getAttribute('data-product-id'), 10);
            if (!Number.isNaN(productId) && !Number.isNaN(trackId)) {
                loadChart(productId, trackId);
                this.classList.add('d-none');
            }
        } else if (
            (action === 'save-alarm' || action === 'edit-alarm') &&
            !Number.isNaN(trackId)
        ) {
            event.stopPropagation();
            var cardEl = document.getElementById('card_' + trackId);
            var alarmInput = cardEl
                ? cardEl.querySelector('[data-yaaw-alarm-input="' + trackId + '"]')
                : null;
            var currentAlarm = alarmInput ? alarmInput.value.trim() : '';
            yaawUi.prompt({
                title: yaawT('dialog.editAlarmTitle'),
                label: yaawT('dialog.editAlarmLabel'),
                defaultValue: currentAlarm,
                inputType: 'text'
            }).then(function (next) {
                if (next == null) {
                    return;
                }
                savePriceAlarm(trackId, next.trim());
            });
        }
    });

    document.querySelectorAll('[data-yaaw-filter]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            yaawListFilter = btn.getAttribute('data-yaaw-filter') || 'all';
            document.querySelectorAll('[data-yaaw-filter]').forEach(function (b) {
                b.classList.toggle('active', b === btn);
            });
            renderProductListFromCache();
        });
    });
    var sortSelect = document.querySelector('[data-yaaw-sort]');
    if (sortSelect) {
        sortSelect.addEventListener('change', function () {
            yaawListSort = sortSelect.value || 'default';
            renderProductListFromCache();
        });
    }

    $(document).on('click', '[data-yaaw-action="change-email"]', function (e) {
        e.preventDefault();
        yaawChangeEmail();
    });
    $(document).on('click', '[data-yaaw-action="logout-forget"]', function (e) {
        e.preventDefault();
        yaawForgetMe();
        return false;
    });

    var addForm = document.querySelector('.yaaw-add-form');
    if (window.yaawI18n && typeof window.yaawI18n.onChange === 'function') {
        window.yaawI18n.onChange(function () {
            renderProductListFromCache();
        });
    }

    if (addForm) {
        addForm.addEventListener('submit', function (event) {
            var urlInput = addForm.querySelector('[name=product_url]');
            yaawNormalizeAmazonUrlInput(urlInput);
            return addProduct(addForm, event);
        });
        var urlField = addForm.querySelector('[name=product_url]');
        if (urlField) {
            ['change', 'keyup', 'paste', 'input'].forEach(function (evt) {
                urlField.addEventListener(evt, function () {
                    yaawNormalizeAmazonUrlInput(urlField);
                });
            });
        }
    }
});

function yaawSetPageLoading(loading) {
    var loader = document.querySelector('.loader');
    if (!loader) {
        return;
    }
    loader.classList.toggle('is-active', loading);
    loader.setAttribute('aria-busy', loading ? 'true' : 'false');
}

$(document).on({
    ajaxStart: function () {
        yaawSetPageLoading(true);
    },
    ajaxStop: function () {
        yaawSetPageLoading(false);
    }
});