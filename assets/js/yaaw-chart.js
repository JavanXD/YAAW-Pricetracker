/**
 * Lightweight inline SVG price charts (sparkline + detail view).
 */
(function (global) {
    var SVG_NS = 'http://www.w3.org/2000/svg';

    function cssVar(name, fallback) {
        var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return v || fallback;
    }

    function formatPrice(value, suffix) {
        if (value == null || Number.isNaN(value)) {
            return '—';
        }
        var s = Number(value).toFixed(2).replace('.', ',');
        return suffix ? s + ' ' + suffix : s;
    }

    function formatDate(ts) {
        try {
            return new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ts));
        } catch (e) {
            return String(ts);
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

    function linePath(values, width, height, pad) {
        if (!values.length) {
            return '';
        }
        var min = Math.min.apply(null, values);
        var max = Math.max.apply(null, values);
        if (min === max) {
            max += 1;
            min -= 1;
        }
        var innerW = width - pad * 2;
        var innerH = height - pad * 2;
        return values
            .map(function (v, i) {
                var x = pad + (values.length === 1 ? innerW / 2 : (i / (values.length - 1)) * innerW);
                var y = pad + (1 - (v - min) / (max - min)) * innerH;
                return (i === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
            })
            .join(' ');
    }

    function renderSparkline(svg, values) {
        while (svg.firstChild) {
            svg.removeChild(svg.firstChild);
        }
        if (!values || !values.length) {
            svg.setAttribute('aria-hidden', 'true');
            return;
        }
        var w = 96;
        var h = 28;
        svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
        svg.setAttribute('width', String(w));
        svg.setAttribute('height', String(h));
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', 'Kurzverlauf der letzten Preise');
        var path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', linePath(values, w, h, 2));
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
                badges.appendChild(badge('Tief: ' + formatPrice(st.min, currency), 'text-bg-success'));
            }
            if (st.max != null) {
                badges.appendChild(badge('Hoch: ' + formatPrice(st.max, currency), 'text-bg-danger'));
            }
            if (st.avg != null) {
                badges.appendChild(badge('Ø ' + formatPrice(st.avg, currency), 'text-bg-secondary'));
            }
            if (st.latest != null && st.max != null && st.max > 0) {
                var savePct = Math.round((1 - st.latest / st.max) * 100);
                if (savePct > 0) {
                    badges.appendChild(badge('Ersparnis −' + savePct + ' %', 'text-bg-warning'));
                }
            }
            if (st.latest != null && st.min != null && st.latest <= st.min) {
                badges.appendChild(badge('Allzeittief', 'text-bg-info'));
            }
            wrap.appendChild(badges);

            var rangeRow = document.createElement('div');
            rangeRow.className = 'btn-group btn-group-sm mb-2';
            rangeRow.setAttribute('role', 'group');
            rangeRow.setAttribute('aria-label', 'Zeitraum');
            [
                { label: '30 T', days: 30 },
                { label: '90 T', days: 90 },
                { label: 'Alle', days: 0 },
            ].forEach(function (item) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className =
                    'btn btn-outline-secondary' + (rangeDays === item.days ? ' active' : '');
                btn.textContent = item.label;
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
            svg.setAttribute(
                'aria-label',
                'Preisverlauf mit ' + series.length + ' Messpunkten'
            );

            var width = 640;
            var height = 160;
            var pad = 12;
            svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
            svg.setAttribute('preserveAspectRatio', 'none');

            if (!series.length) {
                var empty = document.createElement('p');
                empty.className = 'small text-muted mb-0';
                empty.textContent = 'Noch keine Preisdaten für den Chart.';
                wrap.appendChild(empty);
                container.appendChild(wrap);
                return;
            }

            var prices = series.map(function (pt) {
                return pt.p;
            });
            var minP = Math.min.apply(null, prices);
            var maxP = Math.max.apply(null, prices);
            if (hasTarget) {
                minP = Math.min(minP, target);
                maxP = Math.max(maxP, target);
            }
            if (minP === maxP) {
                maxP += 1;
                minP -= 1;
            }

            var grid = document.createElementNS(SVG_NS, 'line');
            grid.setAttribute('x1', String(pad));
            grid.setAttribute('x2', String(width - pad));
            grid.setAttribute('y1', String(height - pad));
            grid.setAttribute('y2', String(height - pad));
            grid.setAttribute('stroke', cssVar('--yaaw-chart-grid', '#ced4da'));
            svg.appendChild(grid);

            if (hasTarget) {
                var yTarget =
                    pad + (1 - (target - minP) / (maxP - minP)) * (height - pad * 2);
                var targetLine = document.createElementNS(SVG_NS, 'line');
                targetLine.setAttribute('x1', String(pad));
                targetLine.setAttribute('x2', String(width - pad));
                targetLine.setAttribute('y1', yTarget.toFixed(2));
                targetLine.setAttribute('y2', yTarget.toFixed(2));
                targetLine.setAttribute('stroke', cssVar('--yaaw-chart-target', '#6c757d'));
                targetLine.setAttribute('stroke-dasharray', '4 4');
                svg.appendChild(targetLine);
            }

            var path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('d', linePath(prices, width, height, pad));
            path.setAttribute('fill', 'none');
            path.setAttribute('stroke', cssVar('--yaaw-chart-line', '#ff9f0e'));
            path.setAttribute('stroke-width', '2');
            svg.appendChild(path);

            series.forEach(function (pt, i) {
                var x =
                    pad +
                    (series.length === 1
                        ? (width - pad * 2) / 2
                        : (i / (series.length - 1)) * (width - pad * 2));
                var y =
                    pad + (1 - (pt.p - minP) / (maxP - minP)) * (height - pad * 2);
                var dot = document.createElementNS(SVG_NS, 'circle');
                dot.setAttribute('cx', x.toFixed(2));
                dot.setAttribute('cy', y.toFixed(2));
                dot.setAttribute('r', '3');
                dot.setAttribute('fill', cssVar('--yaaw-chart-line', '#ff9f0e'));
                dot.setAttribute('tabindex', '0');
                var title = document.createElementNS(SVG_NS, 'title');
                title.textContent = formatDate(pt.t) + ': ' + formatPrice(pt.p, currency);
                dot.appendChild(title);
                svg.appendChild(dot);
            });

            wrap.appendChild(svg);
            container.appendChild(wrap);
        }

        draw();
    }

    global.yaawChart = {
        pointsFromPayload: pointsFromPayload,
        renderSparkline: renderSparkline,
        mountDetail: mountDetail,
        stats: stats,
    };
})(window);