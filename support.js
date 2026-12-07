(() => {
  const panel = document.querySelector('#support-panel');
  const options = document.querySelector('.support-options');
  const checkout = document.querySelector('#support-yoomoney');
  const params = new URLSearchParams(location.hash.slice(1));
  const methods = ['СБП', 'ЮMoney', 'PayPal', 'Bitcoin', 'Ethereum'];
  const yooIndex = methods.indexOf('ЮMoney');
  let chosenAmount = '99';
  let activeIndex;

  if (new URLSearchParams(location.search).get('from') === 'calculator') {
    document.querySelector('.support-back').href = './try.html';
  }

  function create(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function action(text, href, primary = false) {
    const link = create('a', text, primary ? 'support-primary' : 'support-action');
    link.href = href;
    return link;
  }

  function renderQr(host, value, label) {
    host.replaceChildren();
    if (typeof qrcode !== 'function') {
      host.textContent = 'QR-код не загрузился.';
      return;
    }
    const code = qrcode(0, 'M');
    code.addData(value);
    code.make();
    const image = new Image();
    image.src = code.createDataURL(5, 20);
    image.alt = label;
    host.append(image);
  }

  function qrDetails(title, value, label) {
    const details = create('details', '', 'support-details');
    const host = create('div', '', 'support-qr');
    details.append(create('summary', title), host);
    details.addEventListener('toggle', () => {
      if (details.open && !host.firstChild) renderQr(host, value, label);
    });
    return details;
  }

  function showSbp(config) {
    const section = create('div', '', 'support-bank-panel');
    const search = create('input');
    search.type = 'search';
    search.placeholder = 'Поиск банка';
    search.setAttribute('aria-label', 'Поиск банка');
    const list = create('div', '', 'support-bank-list');
    const empty = create('p', 'Такого банка в списке нет.', 'support-note');
    empty.setAttribute('role', 'status');
    empty.hidden = true;

    for (const [name, bank] of Object.entries(config.banks)) {
      // HTTPS lets the operating system resolve a bank's universal link.
      const href = bank.url.startsWith('https:') || /Android/i.test(navigator.userAgent) ? bank.url : config.sbp;
      list.append(action(name, href));
    }
    const normalize = value => value.toLocaleLowerCase('ru').replace(/[\s\p{Pd}]/gu, '');
    search.addEventListener('input', () => {
      const match = normalize(search.value);
      for (const link of list.children) link.hidden = !normalize(link.textContent).includes(match);
      empty.hidden = !!list.querySelector('a:not([hidden])');
    });

    section.append(create('h2', 'Выберите свой банк'), search, list, empty,
      qrDetails('QR-код для банка', config.sbp, 'QR-код перевода через СБП'),
      action('Список на сайте СБП', config.sbp), create('p', 'Сумму укажите в банке.', 'support-note'));
    panel.append(section);
  }

  function normalizeAmount(value) {
    const raw = value.trim().replace(',', '.');
    if (!/^\d{1,5}(\.\d{1,2})?$/.test(raw)) return '';
    const sum = Number(raw);
    return sum >= 2 && sum <= 15000 ? String(sum) : '';
  }

  function showYoo(deepLink = false) {
    panel.append(checkout.content.cloneNode(true));
    const form = panel.querySelector('form');
    const amount = form.querySelector('#support-amount');
    const presets = form.querySelectorAll('.support-presets button');
    const pay = form.querySelector('button[type=submit]');
    const error = form.querySelector('#support-amount-error');
    const details = form.querySelector('details');
    const qr = form.querySelector('.support-qr');
    amount.value = chosenAmount;

    function update() {
      const sum = normalizeAmount(amount.value);
      chosenAmount = amount.value;
      form.elements.sum.value = sum;
      pay.disabled = !sum;
      pay.textContent = sum ? 'Перейти в ЮMoney · ' + Number(sum).toLocaleString('ru-RU') + ' ₽' : 'Перейти в ЮMoney';
      error.textContent = sum || !amount.value.trim() ? '' : 'Введите от 2 до 15 000 ₽, до двух цифр после запятой.';
      amount.setAttribute('aria-invalid', String(Boolean(error.textContent)));
      for (const button of presets) button.setAttribute('aria-pressed', String(button.value === sum));
      qr.replaceChildren();
      if (sum && details.open) {
        const url = new URL('./support.html', location.href);
        url.hash = new URLSearchParams({pay: sum}).toString();
        renderQr(qr, url.href, 'ЮMoney · ' + Number(sum).toLocaleString('ru-RU') + ' ₽');
      }
    }

    for (const button of presets) {
      button.addEventListener('click', () => { amount.value = button.value; update(); });
    }
    amount.addEventListener('input', update);
    details.addEventListener('toggle', update);
    form.addEventListener('submit', event => { if (!normalizeAmount(amount.value)) event.preventDefault(); });
    if (deepLink) {
      amount.value = normalizeAmount(params.get('pay') ?? params.get('qr') ?? '').replace('.', ',');
      details.open = params.has('qr');
    }
    update();
    if (deepLink && params.has('pay') && form.elements.sum.value && !history.state?.checkoutOpened) {
      history.replaceState({checkoutOpened: true}, '', location.href);
      form.requestSubmit();
    }
  }

  function showWallet(name, wallet) {
    const section = create('div', '', 'support-wallet');
    const address = create('input');
    address.readOnly = true;
    address.value = wallet.address;
    address.setAttribute('aria-label', 'Адрес кошелька ' + name);
    const qr = create('div', '', 'support-qr');
    renderQr(qr, wallet.address, 'Адрес кошелька ' + name);
    const copy = create('button', 'Скопировать адрес', 'support-action');
    copy.type = 'button';
    const status = create('p', '', 'support-note');
    status.setAttribute('role', 'status');
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(wallet.address);
        status.textContent = 'Адрес скопирован.';
      } catch {
        address.focus();
        address.select();
        status.textContent = 'Адрес выделен. Скопируйте его.';
      }
    });
    section.append(create('p', 'Сеть — ' + wallet.network, 'support-note'), address, qr,
      action('Открыть кошелёк', wallet.scheme + ':' + wallet.address, true), copy, status);
    panel.append(section);
  }

  const deepLink = params.has('pay') || params.has('qr');
  fetch('support-recipients.json').then(response => {
    if (!response.ok) throw new Error('Payment methods unavailable');
    return response.json();
  }).then(config => {
    const buttons = methods.map((name, index) => {
      const tab = create('button', name);
      tab.type = 'button';
      tab.id = 'support-method-' + index;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      tab.addEventListener('click', () => select(index));
      return tab;
    });
    options.append(...buttons);
    options.hidden = false;
    options.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowLeft') next = (activeIndex + buttons.length - 1) % buttons.length;
      else if (event.key === 'ArrowRight') next = (activeIndex + 1) % buttons.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = buttons.length - 1;
      else return;
      event.preventDefault();
      select(next);
      buttons[next].focus();
    });
    function select(index, fromLink = false) {
      if (index === activeIndex) return;
      activeIndex = index;
      buttons.forEach((tab, position) => {
        tab.setAttribute('aria-selected', String(position === index));
        tab.tabIndex = position === index ? 0 : -1;
      });
      panel.setAttribute('aria-labelledby', buttons[index].id);
      panel.replaceChildren();
      if (index === 0) showSbp(config);
      else if (index === yooIndex) showYoo(fromLink);
      else if (index === 2) panel.append(action('Открыть PayPal', config.paypal, true));
      else showWallet(methods[index], config.wallets[methods[index]]);
    }
    select(deepLink ? yooIndex : 0, deepLink);
  }).catch(() => {
    panel.replaceChildren(create('p', 'Список способов оплаты не загрузился. В ЮMoney можно перейти ниже.', 'support-note'));
    showYoo(deepLink);
  });
})();
