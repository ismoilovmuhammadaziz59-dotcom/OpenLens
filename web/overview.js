(() => {
  const root = document.documentElement;
  const menu = document.querySelector('#menu');
  const open = document.querySelector('.menu-open');
  const close = document.querySelector('.menu-close');
  const scrim = document.querySelector('.scrim');
  const main = document.querySelector('.command-main');
  const search = document.querySelector('.quick-search input');
  const mobile = matchMedia('(max-width: 980px)');
  const compact = matchMedia('(max-width: 620px)');
  const shortHints = {en:'Search all records…', uz:'Barchasini qidirish…', ru:'Поиск по данным…'};
  const labels = {
    en: ['Search contracts, suppliers, lots…', 'Open menu', 'Close menu'],
    uz: ['Shartnoma, yetkazuvchi yoki lot…', 'Menyuni ochish', 'Menyuni yopish'],
    ru: ['Поиск контрактов, поставщиков, лотов…', 'Открыть меню', 'Закрыть меню']
  };
  function translate() {
    const [placeholder, show, hide] = labels[root.lang] || labels.en;
    search.placeholder = compact.matches ? shortHints[root.lang] : placeholder;
    search.setAttribute('aria-label', placeholder);
    open.setAttribute('aria-label', show);
    close.setAttribute('aria-label', hide);
    for (const button of document.querySelectorAll('.languages button')) {
      button.setAttribute('aria-pressed', String(root.lang === button.id));
    }
  }
  compact.addEventListener('change', translate);
  new MutationObserver(translate).observe(root, {attributes:true, attributeFilter:['lang']});
  translate();

  function setOpen(visible) {
    const expanded = mobile.matches && visible === true;
    document.body.classList.toggle('drawer', expanded);
    menu.inert = mobile.matches && !expanded;
    main.inert = expanded;
    scrim.hidden = !expanded;
    open.setAttribute('aria-expanded', String(expanded));
    if (expanded) close.focus();
    else if (mobile.matches && visible === false) open.focus();
  }
  open.onclick = () => setOpen(true);
  close.onclick = scrim.onclick = () => setOpen(false);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !scrim.hidden) setOpen(false);
  });
  mobile.addEventListener('change', () => setOpen());
  setOpen();
})();
