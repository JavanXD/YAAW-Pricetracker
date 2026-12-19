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
    return $.ajax({
        url: path + endpoint,
        method: 'POST',
        contentType: 'application/json; charset=utf-8',
        dataType: 'json',
        data: JSON.stringify(body)
    });
}

var boot = yaawSession.bootstrapFromUrl();
var email = boot.email;
var urlIntent = boot.productUrl;
var pendingActions = boot.pending;

if (!email || !isValidEmailAddress(email)) {
    window.location.href = 'index.html';
}

function refreshAccountUi() {
    var el = document.getElementById('yaaw-account-email');
    if (el) {
        el.textContent = email;
    }
}

function yaawChangeEmail() {
    var next = window.prompt('Neue E-Mail-Adresse für YAAW:', email);
    if (!next) {
        return;
    }
    if (!isValidEmailAddress(next)) {
        alert('Bitte eine gültige E-Mail-Adresse eingeben.');
        return;
    }
    yaawSession.setEmail(next);
    email = next;
    refreshAccountUi();
    loadProductList();
}

function yaawForgetMe() {
    if (!window.confirm('Alle lokalen Einstellungen auf diesem Gerät löschen und zur Startseite?')) {
        return;
    }
    yaawSession.clearSession();
    window.location.href = 'index.html';
}

if (urlIntent) {
    $('#product_url').val(urlIntent);
    $('html, body').animate({ scrollTop: $(document).height() }, 'slow');
}

function addProduct(form, event) {
    event.preventDefault();

    var productLink = form.product_url.value;
    var priceAlarm = form.price.value;

    $('input[name=product_url]').removeClass('is-invalid');
    $('input[name=price]').removeClass('is-invalid');

    if (productLink === '') {
        $('input[name=product_url]').addClass('is-invalid');
        alert('Produkt-URL eingeben.');
    } else {
        if (yaaw_price_alarm_is_invalid_client(priceAlarm)) {
            $('input[name=price]').addClass('is-invalid');
            alert('Ungültiger Wunschpreis.');
            return false;
        }
        var payload = { product_url: productLink };
        if (priceAlarm !== '') {
            payload.priceAlarm = priceAlarm;
        }
        yaawApiPost('addProduct.php', payload)
            .done(function (response) {
                if (response && typeof response.error !== 'undefined') {
                    alert(response.error);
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
                    alert(response.info);
                }
            })
            .fail(function (xhr) {
                var msg = 'Speichern fehlgeschlagen. Bitte Eingaben prüfen.';
                try {
                    var parsed = JSON.parse(xhr.responseText);
                    if (parsed && parsed.error) {
                        msg = parsed.error;
                    } else if (xhr.status === 0) {
                        msg = 'Preisquelle oder Server nicht erreichbar. Ist APIFY_TOKEN in core/secrets.php gesetzt?';
                    }
                } catch (e) {
                    // keep default
                }
                alert(msg);
            });
    }

    return false;
}

function removeProduct(TrackID) {
    if (!window.confirm('Möchtest du die Überwachung wirklich beenden und das Produkt aus der Liste entfernen?')) {
        return;
    }
    yaawApiPost('removeProduct.php', { TrackID: TrackID })
        .done(function () {
            loadProductList();
        })
        .fail(function () {
            console.error('error: removeProduct');
        });
}

function yaawSetEmptyProductsVisible(show) {
    var el = document.getElementById('yaaw-empty-products');
    if (el) {
        el.classList.toggle('d-none', !show);
    }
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

    var titleText = product.ProductTitle == null ? '' : String(product.ProductTitle);
    var productUrl = yaawSafeHttpsUrl(product.ProductUrl);
    var imageUrl = yaawSafeHttpsUrl(product.ProductImage);
    var code = product.ProductCode == null ? '' : String(product.ProductCode);

    var card = document.createElement('div');
    card.className = 'card mb-2 yaaw-product-card';
    card.id = 'card_' + trackId;

    var header = document.createElement('div');
    header.className = 'card-header border-bottom-0';
    header.setAttribute('role', 'tab');
    header.id = 'heading_' + trackId;

    var headerInner = document.createElement('div');
    headerInner.className = 'yaaw-product-header notranslate';

    var titleLink = document.createElement('a');
    titleLink.className = 'yaaw-product-title';
    titleLink.setAttribute('data-bs-toggle', 'collapse');
    titleLink.setAttribute('data-bs-parent', '#accordion');
    titleLink.href = '#collapse_' + trackId;
    titleLink.setAttribute('aria-expanded', 'false');
    titleLink.setAttribute('aria-controls', 'collapse_' + trackId);
    titleLink.textContent = titleText;

    var actions = document.createElement('div');
    actions.className = 'yaaw-product-actions';
    yaawAppendIconButton(actions, {
        className: 'btn btn-sm btn-outline-secondary yaaw-icon-btn fa fa-remove',
        title: 'Beobachtung beenden',
        trackId: trackId,
        action: 'remove'
    });
    var favClass = product.IsFavorite == 1 ? 'btn btn-sm btn-outline-secondary yaaw-icon-btn text-danger fa fa-heart' : 'btn btn-sm btn-outline-secondary yaaw-icon-btn fa fa-heart';
    yaawAppendIconButton(actions, {
        className: favClass,
        title: 'Favorit markieren',
        trackId: trackId,
        action: 'favorite'
    });
    var muteClass = product.IsMuted == 1 ? 'btn btn-sm btn-outline-secondary yaaw-icon-btn fa-bell-slash fa' : 'btn btn-sm btn-outline-secondary yaaw-icon-btn fa-bell text-success fa';
    yaawAppendIconButton(actions, {
        className: muteClass,
        title: 'E-Mail Benachrichtigung umschalten',
        trackId: trackId,
        action: 'mute'
    });

    headerInner.appendChild(titleLink);
    headerInner.appendChild(actions);

    var meta = document.createElement('p');
    meta.className = 'yaaw-product-meta mb-0';
    var metaIcon = document.createElement('i');
    metaIcon.className = 'fa fa-bell';
    metaIcon.setAttribute('aria-hidden', 'true');
    meta.appendChild(metaIcon);
    meta.appendChild(document.createTextNode(' Wunschpreis '));
    var alarmStrong = document.createElement('strong');
    alarmStrong.textContent = String(product.PriceAlarm) + ' ' + code;
    meta.appendChild(alarmStrong);
    meta.appendChild(document.createTextNode(' · Start '));
    var startStrong = document.createElement('strong');
    startStrong.textContent = String(product.PriceStarted) + ' ' + code;
    meta.appendChild(startStrong);

    header.appendChild(headerInner);
    header.appendChild(meta);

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

    var priceInfo = document.createElement('p');
    priceInfo.className = 'small mb-2';
    priceInfo.innerHTML =
        'Hoch: <strong>' + escapeHtml(product.Max) + '</strong> <i class="fa fa-long-arrow-up text-danger" aria-hidden="true"></i> · '
        + 'Tief: <strong>' + escapeHtml(product.Min) + '</strong> <i class="fa fa-long-arrow-down text-success" aria-hidden="true"></i> · '
        + 'Ø <strong>' + escapeHtml(product.AVG) + '</strong>';

    var btnRow = document.createElement('div');
    btnRow.className = 'd-flex flex-wrap gap-2';
    if (productUrl) {
        var offer = document.createElement('a');
        offer.href = productUrl;
        offer.target = '_blank';
        offer.rel = 'noreferrer';
        offer.className = 'btn btn-sm btn-outline-secondary text-success';
        offer.innerHTML = '<i class="fa fa-shopping-cart" aria-hidden="true"></i> Zum Angebot';
        btnRow.appendChild(offer);
    }
    var chartBtn = document.createElement('button');
    chartBtn.type = 'button';
    chartBtn.className = 'btn btn-sm btn-outline-secondary text-warning';
    chartBtn.setAttribute('data-yaaw-action', 'chart');
    chartBtn.setAttribute('data-product-id', String(productId));
    chartBtn.setAttribute('data-track-id', String(trackId));
    chartBtn.innerHTML = '<i class="fa fa-line-chart" aria-hidden="true"></i> Verlauf';
    btnRow.appendChild(chartBtn);

    var chartDiv = document.createElement('div');
    chartDiv.id = 'chart_' + trackId;
    chartDiv.className = 'chart';

    body.appendChild(row);
    body.appendChild(priceInfo);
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
    return yaawApiPost('getProductList.php', {})
        .done(function (response) {
            $('#accordion .card').remove();
            if (typeof response.error !== 'undefined') {
                if (response.error === 'Empty.') {
                    yaawSetEmptyProductsVisible(true);
                }
            } else if (Array.isArray(response)) {
                response.forEach(function (item) {
                    addProductToLayout(item);
                });
                yaawSetEmptyProductsVisible(response.length === 0);
            }
        })
        .fail(function () {
            console.error('error: loadProductList');
        });
}

function favoriteTrack(TrackID) {
    yaawApiPost('favoriteTrack.php', { TrackID: TrackID })
        .done(function () {
            loadProductList();
        })
        .fail(function () {
            console.error('error: favoriteTrack');
        });
}

function muteTrack(TrackID) {
    yaawApiPost('muteTrack.php', { TrackID: TrackID })
        .done(function () {
            loadProductList();
        })
        .fail(function () {
            console.error('error: muteTrack');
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
    var jsonData = $.ajax({
        url: path + 'getProductPrices.php',
        method: 'POST',
        contentType: 'application/json; charset=utf-8',
        dataType: 'json',
        data: JSON.stringify({ ProductID: ProductID, email: email }),
        async: false
    }).responseText;

    google.charts.load('current', { packages: ['corechart'] });
    google.charts.setOnLoadCallback(function () {
        drawChart(jsonData, ProductID, TrackID);
    });

    function drawChart(jsonData, ProductID, TrackID) {
        var data = new google.visualization.DataTable(jsonData);
        var options = {
            title: 'Preisverlauf',
            height: 100,
            legend: 'none',
            explorer: {
                axis: 'horizontal',
                keepInBounds: true,
                maxZoomIn: 4.0
            },
            colors: ['#FF9F0E']
        };
        var chart = new google.visualization.LineChart(document.getElementById('chart_' + TrackID));
        chart.draw(data, options);
    }

    $(window).on('resize', function () {
        var chartEl = document.getElementById('chart_' + TrackID);
        if (chartEl && chartEl.innerHTML.length > 10) {
            drawChart(jsonData, ProductID, TrackID);
        }
    });
}

function yaawNormalizeAmazonUrlInput(input) {
    if (!input) {
        return;
    }
    var str = input.value.split('http')[1];
    if (str !== undefined) {
        input.value = 'http' + str;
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
                $(this).hide();
            }
        }
    });

    $(document).on('click', '[data-yaaw-action="change-email"]', function (e) {
        e.preventDefault();
        yaawChangeEmail();
    });
    $(document).on('click', '[data-yaaw-action="forget-me"]', function (e) {
        e.preventDefault();
        yaawForgetMe();
    });
    $(document).on('click', '[data-yaaw-action="logout-forget"]', function (e) {
        e.preventDefault();
        yaawForgetMe();
        return false;
    });

    var addForm = document.querySelector('.yaaw-add-form');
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