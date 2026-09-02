/* Currency calculator: client-side validation + /api/convert lookup. */
(function () {
  'use strict';

  const form = document.querySelector('[data-calculator]');
  if (!form) return;

  const basePath = document.body.dataset.basePath || '';
  const amountInput = form.querySelector('[data-calc-amount]');
  const fromSelect = form.querySelector('[data-calc-from]');
  const toSelect = form.querySelector('[data-calc-to]');
  const swapButton = form.querySelector('[data-calc-swap]');
  const errorBox = form.querySelector('[data-calc-error]');
  const resultBox = form.querySelector('[data-calc-result]');
  const output = form.querySelector('[data-calc-output]');
  const meta = form.querySelector('[data-calc-meta]');
  const submit = form.querySelector('[data-calc-submit]');

  const toLatin = function (text) {
    return String(text)
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06f0); })
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/٫/g, '.')
      .replace(/[,٬\s]/g, '');
  };

  const formatNumber = function (value, decimals) {
    return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: decimals || 0 }).format(value);
  };

  const formatDateTime = function (value) {
    if (!value) return '—';
    const date = new Date(String(value).replace(' ', 'T') + 'Z');
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', {
      timeZone: 'Asia/Tehran',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  };

  function showError(message) {
    if (!errorBox) return;
    errorBox.textContent = message;
    errorBox.hidden = !message;
    if (message && resultBox) resultBox.hidden = true;
  }

  function selectedRateType() {
    const checked = form.querySelector('[data-calc-type]:checked');
    return checked ? checked.value : 'sell';
  }

  if (swapButton) {
    swapButton.addEventListener('click', function () {
      const previous = fromSelect.value;
      fromSelect.value = toSelect.value;
      toSelect.value = previous;
      calculate();
    });
  }

  function calculate() {
    const raw = toLatin(amountInput.value.trim());
    if (!raw) {
      showError('');
      if (resultBox) resultBox.hidden = true;
      return;
    }
    const amount = Number(raw);
    if (!Number.isFinite(amount)) return showError('لطفاً یک عدد معتبر وارد کنید.');
    if (amount <= 0) return showError('مبلغ باید بزرگ‌تر از صفر باشد.');
    if (fromSelect.value === toSelect.value) return showError('ارز مبدأ و مقصد نمی‌توانند یکسان باشند.');

    showError('');
    if (submit) submit.disabled = true;

    const params = new URLSearchParams({
      from: fromSelect.value,
      to: toSelect.value,
      amount: String(amount),
      rate_type: selectedRateType(),
    });

    fetch(basePath + '/api/convert?' + params.toString(), { headers: { Accept: 'application/json' } })
      .then(function (response) {
        return response.json().then(function (payload) {
          return { ok: response.ok, payload: payload };
        });
      })
      .then(function (result) {
        if (!result.ok) {
          showError(result.payload.error || 'محاسبه ممکن نشد.');
          return;
        }
        const data = result.payload;
        const unit = data.to === 'IRT' ? 'تومان' : data.to;
        if (output) output.textContent = formatNumber(data.result, data.decimals) + ' ' + unit;
        if (meta) {
          meta.textContent =
            'نرخ ' +
            (data.rate_type === 'buy' ? 'خرید' : data.rate_type === 'sell' ? 'فروش' : 'حواله') +
            ' — ۱ ' + data.from + ' = ' + formatNumber(data.unit_rate, data.decimals) + ' ' + unit +
            ' | آخرین بروزرسانی: ' + formatDateTime(data.updated_at);
        }
        if (resultBox) resultBox.hidden = false;
      })
      .catch(function () {
        showError('ارتباط با سرور برقرار نشد. دوباره تلاش کنید.');
      })
      .finally(function () {
        if (submit) submit.disabled = false;
      });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    calculate();
  });

  amountInput.addEventListener('input', function () { showError(''); });
  fromSelect.addEventListener('change', calculate);
  toSelect.addEventListener('change', calculate);
  form.querySelectorAll('[data-calc-type]').forEach(function (input) {
    input.addEventListener('change', calculate);
  });

  if (amountInput.value.trim()) calculate();
})();
