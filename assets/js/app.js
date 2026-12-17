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

    $('input[name=product_url]').parent().removeClass('has-danger');
    $('input[name=price]').parent().removeClass('has-danger');

    if (productLink === '') {
        $('input[name=product_url]').parent().addClass('has-danger');
        alert('Produkt-URL eingeben.');
    } else {
        if (yaaw_price_alarm_is_invalid_client(priceAlarm)) {
            $('input[name=price]').parent().addClass('has-danger');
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
        'Preishoch: <strong>' + escapeHtml(product.Max) + '</strong> <i class="fa fa-long-arrow-up text-danger" aria-hidden="true"></i><br class="d-sm-none" /> '
        + ' Preistief: <strong>' + escapeHtml(product.Min) + '</strong> <i class="fa fa-long-arrow-down text-success" aria-hidden="true"></i><br class="d-sm-none" /> '
        + ' Preismittel: <strong>' + escapeHtml(product.AVG) + '</strong> <b class="text-warning" aria-hidden="true">Ø</b> ';

    var card =
        '<div class="card-header" role="tab" id="heading_' + trackId + '"><h5 class="mb-0 text-truncate notranslate">'
        + '<button type="button" title="Beobachtung beenden" class="btn btn-sm btn-outline-secondary fa fa-remove" onclick="removeProduct(' + trackId + ')"></button> '
        + '<button type="button" title="Favorit markieren" class="btn btn-sm btn-outline-secondary ' + favColor + ' fa fa-heart" onclick="favoriteTrack(' + trackId + ')"></button> '
        + '<button type="button" title="E-Mail Benachrichtigung (de)aktivieren" class="btn btn-sm btn-outline-secondary ' + muteColor + ' fa" onclick="muteTrack(' + trackId + ')"></button> '
        + '<a data-bs-toggle="collapse" data-bs-parent="#accordion" href="#collapse_' + trackId + '" aria-expanded="false" aria-controls="collapse_' + trackId + '" class="text-decoration-none">'
        + title
        + '</a></h5></div>'
        + '<div id="collapse_' + trackId + '" class="collapse" role="tabpanel" aria-labelledby="heading_' + trackId + '"><div class="card-body">'
        + '<img src="' + img + '" alt="" class="float-start amazon-image me-2 mb-2" />'
        + '<a href="' + productUrl + '" target="_blank" rel="noreferrer noopener" class="text-muted">' + title + '</a>'
        + '<p><i class="fa fa-play" aria-hidden="true"></i> Preis gestartet bei <strong>' + escapeHtml(product.PriceStarted) + ' ' + code + '</strong> '
        + '<br /><i class="fa fa-bell" aria-hidden="true"></i> Benachrichtigung bei <strong>' + escapeHtml(product.PriceAlarm) + ' ' + code + '</strong></p>'
        + '<a href="' + productUrl + '" target="_blank" rel="noreferrer" class="btn btn-outline-secondary text-success float-end"><i class="fa fa-shopping-cart" aria-hidden="true"></i> Zum Angebot</a>'
        + '<p>' + priceInfo + '</p>'
        + '<button type="button" onclick="loadChart(' + productId + ', ' + trackId + ');$(this).hide();" class="btn btn-outline-secondary text-warning"><i class="fa fa-line-chart" aria-hidden="true"></i> Preisverlauf anzeigen</button>'
        + '<div id="chart_' + trackId + '" class="chart"></div>'
        + '</div></div>';

    $('#accordion').append('<div class="card mb-2" id="card_' + trackId + '">' + card + '</div>');
}

function loadProductList() {
    yaawApiPost('getProductList.php', {})
        .done(function (response) {
            if (typeof response.error !== 'undefined') {
                if (response.error === 'Empty.') {
                    $('#accordion .card').remove();
                }
            } else if (Array.isArray(response)) {
                $('#accordion .card').remove();
                response.forEach(function (item) {
                    addProductToLayout(item);
                });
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

$(document).on({
    ajaxStart: function () {
        $('.loader').show();
    },
    ajaxStop: function () {
        $('.loader').hide('slow');
    }
});