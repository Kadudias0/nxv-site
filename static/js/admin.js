(() => {
  document.querySelectorAll('[data-autosubmit]').forEach(el => el.addEventListener('change', () => el.form.submit()));
  document.querySelectorAll('form[data-confirm]').forEach(f => f.addEventListener('submit', (e) => {
    if (!confirm(f.dataset.confirm)) e.preventDefault();
  }));
  const placement = document.getElementById('placement'), charField = document.getElementById('charField');
  if (placement && charField) {
    const sync = () => { charField.hidden = placement.value !== 'character'; };
    placement.addEventListener('change', sync); sync();
  }
})();
