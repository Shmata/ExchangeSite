/* Admin panel behaviour: sidebar, confirmation dialogs, number field helpers. */
(function () {
  'use strict';

  const sidebar = document.querySelector('[data-admin-sidebar]');
  const sidebarToggle = document.querySelector('[data-sidebar-toggle]');
  if (sidebar && sidebarToggle) {
    sidebarToggle.addEventListener('click', function () {
      sidebar.classList.toggle('is-open');
    });
  }

  document.querySelectorAll('[data-flash-close]').forEach(function (button) {
    button.addEventListener('click', function () {
      button.closest('.flash').remove();
    });
  });

  // Confirmation dialog for destructive forms.
  const backdrop = document.querySelector('[data-confirm-backdrop]');
  if (backdrop) {
    const message = backdrop.querySelector('[data-confirm-message]');
    const accept = backdrop.querySelector('[data-confirm-accept]');
    const cancel = backdrop.querySelector('[data-confirm-cancel]');
    let pendingForm = null;

    const close = function () {
      backdrop.hidden = true;
      pendingForm = null;
    };

    document.querySelectorAll('form[data-confirm]').forEach(function (form) {
      form.addEventListener('submit', function (event) {
        if (form.dataset.confirmed === '1') return;
        event.preventDefault();
        pendingForm = form;
        if (message) message.textContent = form.dataset.confirm;
        backdrop.hidden = false;
        if (accept) accept.focus();
      });
    });

    if (accept) {
      accept.addEventListener('click', function () {
        if (!pendingForm) return close();
        pendingForm.dataset.confirmed = '1';
        pendingForm.submit();
        close();
      });
    }
    if (cancel) cancel.addEventListener('click', close);
    backdrop.addEventListener('click', function (event) {
      if (event.target === backdrop) close();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !backdrop.hidden) close();
    });
  }

  // Normalise Persian digits and separators in numeric fields before submit.
  const toLatin = function (text) {
    return String(text)
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06f0); })
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[,٬\s]/g, '');
  };

  document.querySelectorAll('[data-number-input]').forEach(function (input) {
    input.addEventListener('blur', function () {
      const value = toLatin(input.value);
      input.value = value === '' ? '' : value;
    });
    if (input.form) {
      input.form.addEventListener('submit', function () {
        input.value = toLatin(input.value);
      });
    }
  });
})();
