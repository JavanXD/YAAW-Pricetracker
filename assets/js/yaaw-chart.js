/**
 * Lightweight inline SVG price charts (sparkline + detail view).
 */
(function (global) {
    var SVG_NS = 'http://www.w3.org/2000/svg';
    var detailOptionsByHost = new WeakMap();

    function chartT(key, params) {
        return global.yaawI18n && global.yaawI18n.t
            ? global.yaawI18n.t('chart.' + key, params)
            : key;
    }

    function intlLocale() {
        return global.yaawI18n && global.yaawI18n.intlLocale
            ? global.yaawI18n.intlLocale()
            : 'de-DE';
    }

    function cssVar(name, fallback) {
        var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return v || fallback;
    }

    function formatMoney(value, currency) {
        if (global.yaawMoney && typeof global.yaawMoney.format === 'function') {
            return global.yaawMoney.format(value, currency);
        }
        if (value == null || Number.isNaN(value)) {
            return '—';
        }
        return Number(value).toFixed(2).replace('.', ',');
    }

    function formatDate(ts) {
        try {
            return new Intl.DateTimeFormat(intlLocale(), {
                dateStyle: 'medium',
                timeStyle: 'short',
            }).format(new Date(ts));
        } catch (e) {
            return String(ts);
        }
    }

    function formatAxisDate(ts) {
        try {
            return new Intl.DateTimeFormat(intlLocale(), { month: 'short', day: 'numeric' }).format(
                new Date(ts)
            );
        } catch (e) {
            return '';
        }
    }

    function pointsFromPayload(json) {
        if (json && Array.isArray(json.points)) {
            return json.points
                .map(function (pt) {
                    return { t: Number(pt.t), p: Number(pt.p) };
                })
                .filter(function (pt) {
                    return !Number.isNaN(pt.t) && !Number.isNaN(pt.p);
                })
                .sort(function (a, b) {
                    return a.t - b.t;
                });
        }
        var rows = (json && json.rows) || [];
        var out = [];
        rows.forEach(function (row) {
            if (!row.c || row.c.length < 2) {
                return;
            }
            var rawT = row.c[0].v;
            var t = typeof rawT === 'number' ? rawT : parseInt(String(rawT).replace(/[^\d]/g, ''), 10);
            var p = parseFloat(row.c[1].v);
            if (!Number.isNaN(t) && !Number.isNaN(p)) {
                out.push({ t: t, p: p });
            }
        });
        return out.sort(function (a, b) {
            return a.t - b.t;
        });
    }

    function filterDays(points, days) {
        if (!days || days <= 0) {
            return points.slice();
        }
        var cutoff = Date.now() - days * 86400000;
        return points.filter(function (pt) {
            return pt.t >= cutoff;
        });
    }

    function stats(points) {
        if (!points.length) {
            return { min: null, max: null, avg: null, latest: null };
        }
        var min = points[0].p;
        var max = points[0].p;
        var sum = 0;
        points.forEach(function (pt) {
            min = Math.min(min, pt.p);
            max = Math.max(max, pt.p);
            sum += pt.p;
        });
        return {
            min: min,
            max: max,
            avg: sum / points.length,
            latest: points[points.length - 1].p,
        };
    }

    function yDomain(minP, maxP, target, paddingRatio) {
        var min = minP;
        var max = maxP;
        if (!Number.isNaN(target) && target > 0) {
            min = Math.min(min, target);
            max = Math.max(max, target);
        }
        var span = max - min;
        if (span <= 0) {
            var base = Math.max(Math.abs(min), 1);
            span = base * 0.2;
            min -= span / 2;
            max += span / 2;
        } else {
            var pad = span * (paddingRatio || 0.12);
            min -= pad;
            max += pad;
        }
        return { min: min, max: max };
    }

    function coordsForSeries(series, width, height, padX, padY, domain) {
        var innerW = width - padX * 2;
        var innerH = height - padY * 2;
        return series.map(function (pt, i) {
            var x =
                padX +
                (series.length === 1 ? innerW / 2 : (i / (series.length - 1)) * innerW);
            var y =
                padY + (1 - (pt.p - domain.min) / (domain.max - domain.min)) * innerH;
            return { x: x, y: y, t: pt.t, p: pt.p };
        });
    }

    function linePathFromCoords(coords) {
        return coords
            .map(function (c, i) {
                return (i === 0 ? 'M' : 'L') + c.x.toFixed(2) + ' ' + c.y.toFixed(2);
            })
            .join(' ');
    }

    function areaPathFromCoords(coords, height, padY) {
        if (!coords.length) {
            return '';
        }
        var baseY = height - padY;
        var line = linePathFromCoords(coords);
        var last = coords[coords.length - 1];
        var first = coords[0];
        return (
            line +
            ' L' +
            last.x.toFixed(2) +
            ' ' +
            baseY +
            ' L' +
            first.x.toFixed(2) +
            ' ' +
            baseY +
            ' Z'
        );
    }

    function renderSparkline(svg, values) {
        while (svg.firstChild) {
            svg.removeChild(svg.firstChild);
        }
        if (!values || !values.length) {
            svg.setAttribute('aria-hidden', 'true');
            return;
        }
        var w = 112;
        var h = 32;
        svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
        svg.setAttribute('width', String(w));
        svg.setAttribute('height', String(h));
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', chartT('sparklineAria'));
        var domain = yDomain(Math.min.apply(null, values), Math.max.apply(null, values), NaN, 0.15);
        var pts = values.map(function (v, i) {
            return { t: i, p: v };
        });
        var coords = coordsForSeries(pts, w, h, 2, 2, domain);
        var path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', linePathFromCoords(coords));
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', cssVar('--yaaw-chart-line', '#ff9f0e'));
        path.setAttribute('stroke-width', '1.5');
        path.setAttribute('stroke-linecap', 'round');
        svg.appendChild(path);
    }

    function badge(text, extraClass) {
        var span = document.createElement('span');
        span.className = 'badge rounded-pill yaaw-chart-badge ' + (extraClass || 'text-bg-secondary');
        span.textContent = text;
        return span;
    }

    function mountDetail(container, options) {
        detailOptionsByHost.set(container, options);
        var points = options.points || [];
        var rangeDays = options.rangeDays == null ? 90 : options.rangeDays;
        var currency = options.currency || '';
        var target = parseFloat(options.targetPrice);
        var hasTarget = !Number.isNaN(target) && target > 0;

        function draw() {
            container.textContent = '';
            var slice = filterDays(points, rangeDays);
            var st = stats(slice.length ? slice : points);
            var series = slice.length ? slice : points;

            var wrap = document.createElement('div');
            wrap.className = 'yaaw-chart-panel';

            var badges = document.createElement('div');
            badges.className = 'd-flex flex-wrap gap-1 mb-2 yaaw-chart-badges';
            if (st.min != null) {
                badges.appendChild(
                    badge(chartT('lowest', { price: formatMoney(st.min, currency) }), 'text-bg-success')
                );
            }
            if (st.max != null) {
                badges.appendChild(
                    badge(chartT('highest', { price: formatMoney(st.max, currency) }), 'text-bg-danger')
                );
            }
            if (st.avg != null) {
                badges.appendChild(
                    badge(chartT('average', { price: formatMoney(st.avg, currency) }), 'text-bg-secondary')
                );
            }
            if (st.latest != null && st.max != null && st.max > 0) {
                var savePct = Math.round((1 - st.latest / st.max) * 100);
                if (savePct > 0) {
                    badges.appendChild(
                        badge(chartT('savings', { pct: savePct }), 'text-bg-warning')
                    );
                }
            }
            if (st.latest != null && st.min != null && st.latest <= st.min) {
                badges.appendChild(badge(chartT('allTimeLow'), 'text-bg-info'));
            }
            wrap.appendChild(badges);

            var rangeRow = document.createElement('div');
            rangeRow.className = 'btn-group btn-group-sm mb-2';
            rangeRow.setAttribute('role', 'group');
            rangeRow.setAttribute('aria-label', chartT('rangeAria'));
            [
                { labelKey: 'range30', days: 30 },
                { labelKey: 'range90', days: 90 },
                { labelKey: 'rangeAll', days: 0 },
            ].forEach(function (item) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className =
                    'btn btn-outline-secondary' + (rangeDays === item.days ? ' active' : '');
                btn.textContent = chartT(item.labelKey);
                btn.addEventListener('click', function () {
                    options.rangeDays = item.days;
                    mountDetail(container, options);
                });
                rangeRow.appendChild(btn);
            });
            wrap.appendChild(rangeRow);

            var svg = document.createElementNS(SVG_NS, 'svg');
            svg.className = 'yaaw-chart-svg w-100';
            svg.setAttribute('role', 'img');
            svg.setAttribute('aria-label', chartT('detailAria', { count: series.length }));

            var width = 640;
            var height = 200;
            var padX = 36;
            var padY = 16;
            svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
            svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

            if (!series.length) {
                var empty = document.createElement('p');
                empty.className = 'small text-muted mb-0';
                empty.textContent = chartT('noData');
                wrap.appendChild(empty);
                container.appendChild(wrap);
                return;
            }

            var prices = series.map(function (pt) {
                return pt.p;
            });
            var domain = yDomain(
                Math.min.apply(null, prices),
                Math.max.apply(null, prices),
                hasTarget ? target : NaN,
                0.14
            );
            var coords = coordsForSeries(series, width, height, padX, padY, domain);

            var defs = document.createElementNS(SVG_NS, 'defs');
            var grad = document.createElementNS(SVG_NS, 'linearGradient');
            grad.setAttribute('id', 'yaaw-chart-fill-' + Math.random().toString(36).slice(2, 8));
            grad.setAttribute('x1', '0');
            grad.setAttribute('y1', '0');
            grad.setAttribute('x2', '0');
            grad.setAttribute('y2', '1');
            var stopA = document.createElementNS(SVG_NS, 'stop');
            stopA.setAttribute('offset', '0%');
            stopA.setAttribute('stop-color', cssVar('--yaaw-chart-line', '#ff9f0e'));
            stopA.setAttribute('stop-opacity', '0.28');
            var stopB = document.createElementNS(SVG_NS, 'stop');
            stopB.setAttribute('offset', '100%');
            stopB.setAttribute('stop-color', cssVar('--yaaw-chart-line', '#ff9f0e'));
            stopB.setAttribute('stop-opacity', '0');
            grad.appendChild(stopA);
            grad.appendChild(stopB);
            defs.appendChild(grad);
            svg.appendChild(defs);

            var gridColor = cssVar('--yaaw-chart-grid', '#ced4da');
            for (var g = 0; g < 4; g++) {
                var gy = padY + (g / 3) * (height - padY * 2);
                var grid = document.createElementNS(SVG_NS, 'line');
                grid.setAttribute('x1', String(padX));
                grid.setAttribute('x2', String(width - padX));
                grid.setAttribute('y1', gy.toFixed(2));
                grid.setAttribute('y2', gy.toFixed(2));
                grid.setAttribute('stroke', gridColor);
                grid.setAttribute('stroke-opacity', '0.45');
                svg.appendChild(grid);
            }

            if (hasTarget) {
                var yTarget =
                    padY + (1 - (target - domain.min) / (domain.max - domain.min)) * (height - padY * 2);
                var targetLine = document.createElementNS(SVG_NS, 'line');
                targetLine.setAttribute('x1', String(padX));
                targetLine.setAttribute('x2', String(width - padX));
                targetLine.setAttribute('y1', yTarget.toFixed(2));
                targetLine.setAttribute('y2', yTarget.toFixed(2));
                targetLine.setAttribute('stroke', cssVar('--yaaw-chart-target', '#6c757d'));
                targetLine.setAttribute('stroke-dasharray', '5 4');
                svg.appendChild(targetLine);
            }

            var area = document.createElementNS(SVG_NS, 'path');
            area.setAttribute('d', areaPathFromCoords(coords, height, padY));
            area.setAttribute('fill', 'url(#' + grad.getAttribute('id') + ')');
            svg.appendChild(area);

            var path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('d', linePathFromCoords(coords));
            path.setAttribute('fill', 'none');
            path.setAttribute('stroke', cssVar('--yaaw-chart-line', '#ff9f0e'));
            path.setAttribute('stroke-width', '2.25');
            path.setAttribute('stroke-linejoin', 'round');
            svg.appendChild(path);

            var dotR = series.length <= 3 ? 5 : 3.5;
            coords.forEach(function (c) {
                var dot = document.createElementNS(SVG_NS, 'circle');
                dot.setAttribute('cx', c.x.toFixed(2));
                dot.setAttribute('cy', c.y.toFixed(2));
                dot.setAttribute('r', String(dotR));
                dot.setAttribute('fill', cssVar('--yaaw-chart-line', '#ff9f0e'));
                dot.setAttribute('stroke', cssVar('--yaaw-chart-point-ring', '#fff'));
                dot.setAttribute('stroke-width', '1.5');
                dot.setAttribute('tabindex', '0');
                var title = document.createElementNS(SVG_NS, 'title');
                title.textContent = formatDate(c.t) + ': ' + formatMoney(c.p, currency);
                dot.appendChild(title);
                svg.appendChild(dot);
            });

            var tickCount = Math.min(4, series.length);
            for (var ti = 0; ti < tickCount; ti++) {
                var idx =
                    tickCount === 1
                        ? 0
                        : Math.round((ti / (tickCount - 1)) * (series.length - 1));
                var c = coords[idx];
                var text = document.createElementNS(SVG_NS, 'text');
                text.setAttribute('x', c.x.toFixed(2));
                text.setAttribute('y', String(height - 4));
                text.setAttribute('text-anchor', 'middle');
                text.setAttribute('class', 'yaaw-chart-axis-label');
                text.textContent = formatAxisDate(c.t);
                svg.appendChild(text);
            }

            wrap.appendChild(svg);
            container.appendChild(wrap);
        }

        draw();
    }

    if (global.yaawI18n && typeof global.yaawI18n.onChange === 'function') {
        global.yaawI18n.onChange(function () {
            document.querySelectorAll('.chart').forEach(function (host) {
                var opts = detailOptionsByHost.get(host);
                if (opts && host.querySelector('.yaaw-chart-panel')) {
                    mountDetail(host, opts);
                }
            });
        });
    }

    global.yaawChart = {
        pointsFromPayload: pointsFromPayload,
        renderSparkline: renderSparkline,
        mountDetail: mountDetail,
        stats: stats,
    };
})(window);