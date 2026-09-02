/* Renders the price-history bar chart from the #chart-config data island. */
(function () {
  'use strict';

  const node = document.getElementById('chart-config');
  const canvas = document.getElementById('price-chart');
  if (!node || !canvas || typeof window.Chart === 'undefined') return;

  let config;
  try {
    config = JSON.parse(node.textContent);
  } catch (error) {
    return;
  }

  const COLORS = {
    buy: { bg: 'rgba(21, 128, 61, 0.75)', border: '#15803d' },
    sell: { bg: 'rgba(28, 91, 149, 0.75)', border: '#1c5b95' },
    transfer: { bg: 'rgba(200, 164, 92, 0.8)', border: '#a8873f' },
  };

  const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', {
    timeZone: 'Asia/Tehran',
    month: 'short',
    day: 'numeric',
  });
  const fullFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', {
    timeZone: 'Asia/Tehran',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const numberFormatter = new Intl.NumberFormat('fa-IR');

  const parse = function (value) {
    return new Date(String(value).replace(' ', 'T') + 'Z');
  };

  const timestamps = [];
  Object.keys(config.series).forEach(function (type) {
    config.series[type].forEach(function (point) {
      if (timestamps.indexOf(point.t) === -1) timestamps.push(point.t);
    });
  });
  timestamps.sort();

  const datasets = Object.keys(config.series)
    .filter(function (type) { return config.series[type].length > 0; })
    .map(function (type) {
      const lookup = {};
      config.series[type].forEach(function (point) { lookup[point.t] = point.price; });
      const color = COLORS[type] || COLORS.sell;
      return {
        label: (config.labels && config.labels[type]) || type,
        data: timestamps.map(function (t) { return Object.prototype.hasOwnProperty.call(lookup, t) ? lookup[t] : null; }),
        backgroundColor: color.bg,
        borderColor: color.border,
        borderWidth: 1,
        borderRadius: 4,
        maxBarThickness: 34,
      };
    });

  new window.Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: timestamps.map(function (t) { return dateFormatter.format(parse(t)); }),
      datasets: datasets,
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      layout: { padding: 4 },
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          rtl: true,
          textDirection: 'rtl',
          labels: { usePointStyle: true, boxWidth: 10, font: { family: 'Vazirmatn' } },
        },
        tooltip: {
          rtl: true,
          textDirection: 'rtl',
          bodyFont: { family: 'Vazirmatn' },
          titleFont: { family: 'Vazirmatn' },
          callbacks: {
            title: function (items) {
              if (!items.length) return '';
              return fullFormatter.format(parse(timestamps[items[0].dataIndex]));
            },
            label: function (item) {
              if (item.raw === null) return item.dataset.label + ': ثبت نشده';
              return item.dataset.label + ': ' + numberFormatter.format(item.raw) + ' ' + (config.unit || 'تومان');
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { family: 'Vazirmatn', size: 11 }, maxRotation: 0, autoSkipPadding: 16 },
        },
        y: {
          position: 'right',
          beginAtZero: false,
          grid: { color: 'rgba(22, 38, 60, 0.07)' },
          ticks: {
            font: { family: 'Vazirmatn', size: 11 },
            callback: function (value) { return numberFormatter.format(value); },
          },
          title: {
            display: true,
            text: 'قیمت (' + (config.unit || 'تومان') + ')',
            font: { family: 'Vazirmatn', size: 12 },
          },
        },
      },
    },
  });
})();
