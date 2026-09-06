/* Public site behaviour: navigation, flash messages, rate-table search/sort. */
(function () {
  'use strict';

  const toggle = document.querySelector('[data-nav-toggle]');
  const menu = document.querySelector('[data-nav]');
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      const open = menu.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  document.querySelectorAll('[data-flash-close]').forEach(function (button) {
    button.addEventListener('click', function () {
      button.closest('.flash').remove();
    });
  });

  const block = document.querySelector('[data-rate-table-block]');
  if (!block) return;

  const table = block.querySelector('[data-rate-table]');
  const body = table ? table.querySelector('tbody') : null;
  const searchInput = block.querySelector('[data-table-search]');
  const filterSelect = block.querySelector('[data-table-filter]');
  const sortSelect = block.querySelector('[data-table-sort]');
  const emptyMessage = block.querySelector('[data-table-empty]');
  if (!body) return;

  const rows = Array.prototype.slice.call(body.querySelectorAll('[data-row]'));

  const PERSIAN_DIGITS = /[۰-۹]/g;
  const toLatin = function (text) {
    return String(text).replace(PERSIAN_DIGITS, function (d) {
      return String(d.charCodeAt(0) - 0x06f0);
    });
  };

  const compare = {
    order: function (a, b) { return Number(a.dataset.order) - Number(b.dataset.order); },
    name: function (a, b) { return a.dataset.name.localeCompare(b.dataset.name, 'fa'); },
    buy: function (a, b) { return Number(a.dataset.buy) - Number(b.dataset.buy); },
    sell: function (a, b) { return Number(a.dataset.sell) - Number(b.dataset.sell); },
    updated: function (a, b) { return a.dataset.updated.localeCompare(b.dataset.updated); },
  };

  function apply() {
    const term = toLatin((searchInput ? searchInput.value : '').trim().toLowerCase());
    const code = filterSelect ? filterSelect.value : '';
    let visible = 0;

    rows.forEach(function (row) {
      const haystack = toLatin(row.dataset.name.toLowerCase());
      const matchesTerm = !term || haystack.indexOf(term) !== -1;
      const matchesCode = !code || row.dataset.code === code;
      const show = matchesTerm && matchesCode;
      row.hidden = !show;
      if (show) visible += 1;
    });

    if (sortSelect && sortSelect.value) {
      const parts = sortSelect.value.split(':');
      const comparator = compare[parts[0]] || compare.order;
      const direction = parts[1] === 'desc' ? -1 : 1;
      rows
        .slice()
        .sort(function (a, b) { return comparator(a, b) * direction; })
        .forEach(function (row) { body.appendChild(row); });
    }

    if (emptyMessage) emptyMessage.hidden = visible !== 0;
  }

  if (searchInput) searchInput.addEventListener('input', apply);
  if (filterSelect) filterSelect.addEventListener('change', apply);
  if (sortSelect) sortSelect.addEventListener('change', apply);
})();

/* App store badges: shared informational modal. */
(function () {
  'use strict';

  const modal = document.querySelector('[data-app-modal]');
  const openers = document.querySelectorAll('[data-app-modal-open]');
  if (!modal || !openers.length) return;

  const dialog = modal.querySelector('[data-app-modal-dialog]');
  const FOCUSABLE = 'a[href], button:not([disabled]):not([tabindex="-1"])';
  let lastFocused = null;

  function focusable() {
    return Array.prototype.slice.call(dialog.querySelectorAll(FOCUSABLE));
  }

  function onKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = focusable();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function open(trigger) {
    lastFocused = trigger || document.activeElement;
    modal.hidden = false;
    document.body.classList.add('is-modal-open');
    document.addEventListener('keydown', onKeydown);
    dialog.focus();
  }

  function close() {
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove('is-modal-open');
    document.removeEventListener('keydown', onKeydown);
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  }

  openers.forEach(function (button) {
    button.addEventListener('click', function () { open(button); });
  });

  modal.querySelectorAll('[data-app-modal-close]').forEach(function (element) {
    element.addEventListener('click', close);
  });
})();
