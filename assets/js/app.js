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

function addProductToLayout(product) {
    var favColor = product.IsFavorite == 1 ? 'text-danger' : '';
    var muteColor = product.IsMuted == 1 ? 'fa-bell-slash' : 'fa-bell text-success';
    var title = escapeHtml(product.ProductTitle);
    var img = escapeHtml(product.ProductImage);
    var productUrl = escapeHtml(decodeURIComponent(product.ProductUrl));
    var code = escapeHtml(product.ProductCode);
    var trackId = parseInt(product.TrackID, 10);
    var productId = parseInt(product.ProductID, 10);

    var priceInfo =
        'Hoch: <strong>' + escapeHtml(product.Max) + '</strong> <i class="fa fa-long-arrow-up text-danger" aria-hidden="true"></i> · '
        + 'Tief: <strong>' + escapeHtml(product.Min) + '</strong> <i class="fa fa-long-arrow-down text-success" aria-hidden="true"></i> · '
        + 'Ø <strong>' + escapeHtml(product.AVG) + '</strong>';

    var card =
        '<div class="card-header border-bottom-0" role="tab" id="heading_' + trackId + '">'
        + '<div class="yaaw-product-header notranslate">'
        + '<a data-bs-toggle="collapse" data-bs-parent="#accordion" href="#collapse_' + trackId + '" aria-expanded="false" aria-controls="collapse_' + trackId + '" class="yaaw-product-title">'
        + title
        + '</a>'
        + '<div class="yaaw-product-actions">'
        + '<button type="button" title="Beobachtung beenden" aria-label="Beobachtung beenden" class="btn btn-sm btn-outline-secondary yaaw-icon-btn fa fa-remove" onclick="event.stopPropagation();removeProduct(' + trackId + ')"></button>'
        + '<button type="button" title="Favorit markieren" aria-label="Favorit markieren" class="btn btn-sm btn-outline-secondary yaaw-icon-btn ' + favColor + ' fa fa-heart" onclick="event.stopPropagation();favoriteTrack(' + trackId + ')"></button>'
        + '<button type="button" title="E-Mail Benachrichtigung umschalten" aria-label="E-Mail Benachrichtigung umschalten" class="btn btn-sm btn-outline-secondary yaaw-icon-btn ' + muteColor + ' fa" onclick="event.stopPropagation();muteTrack(' + trackId + ')"></button>'
        + '</div></div>'
        + '<p class="yaaw-product-meta mb-0">'
        + '<i class="fa fa-bell" aria-hidden="true"></i> Wunschpreis <strong>' + escapeHtml(product.PriceAlarm) + ' ' + code + '</strong>'
        + ' · Start <strong>' + escapeHtml(product.PriceStarted) + ' ' + code + '</strong>'
        + '</p></div>'
        + '<div id="collapse_' + trackId + '" class="collapse" role="tabpanel" aria-labelledby="heading_' + trackId + '"><div class="card-body pt-2">'
        + '<div class="d-flex gap-2 align-items-start mb-2">'
        + '<img src="' + img + '" alt="' + title + '" class="amazon-image flex-shrink-0" loading="lazy" />'
        + '<a href="' + productUrl + '" target="_blank" rel="noreferrer noopener" class="small text-muted">' + title + '</a>'
        + '</div>'
        + '<p class="small mb-2">' + priceInfo + '</p>'
        + '<div class="d-flex flex-wrap gap-2">'
        + '<a href="' + productUrl + '" target="_blank" rel="noreferrer" class="btn btn-sm btn-outline-secondary text-success"><i class="fa fa-shopping-cart" aria-hidden="true"></i> Zum Angebot</a>'
        + '<button type="button" onclick="loadChart(' + productId + ', ' + trackId + ');$(this).hide();" class="btn btn-sm btn-outline-secondary text-warning"><i class="fa fa-line-chart" aria-hidden="true"></i> Verlauf</button>'
        + '</div>'
        + '<div id="chart_' + trackId + '" class="chart"></div>'
        + '</div></div>';

    $('#accordion').append('<div class="card mb-2 yaaw-product-card" id="card_' + trackId + '">' + card + '</div>');
}

function loadProductList() {
    yaawApiPost('getProductList.php', {})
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
        data: JSON.stringify({ ProductID: ProductID }),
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

$(function () {
    refreshAccountUi();
    loadProductList().always(function () {
        processPendingHashActions();
    });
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