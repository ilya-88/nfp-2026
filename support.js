(() => {
  const panel = document.querySelector('[data-nfp-support]');
  if (!panel) return;
  panel.innerHTML = `
    <form class="tip-form" method="post" action="https://yoomoney.ru/quickpay/confirm">
      <input type="hidden" name="receiver" value="410012044820164">
      <input type="hidden" name="quickpay-form" value="button">
      <input type="hidden" name="label" value="nfp-2026-support">
      <input type="hidden" name="sum" value="99">
      <label for="tip-amount">Сумма поддержки, ₽</label>
      <div class="tip-presets"><button type="button" value="99">99 ₽</button><button type="button" value="199">199 ₽</button><button type="button" value="499">499 ₽</button></div>
      <input id="tip-amount" type="text" inputmode="decimal" maxlength="12" value="99" required aria-label="Своя сумма в рублях">
      <details class="tip-qr">
        <summary>QR-код для телефона</summary>
        <div class="tip-code"></div>
        <small>Наведите камеру телефона, чтобы открыть ЮMoney с этой суммой.</small>
      </details>
      <label for="tip-method">Оплатить в ЮMoney</label>
      <select id="tip-method" name="paymentType"><option value="AC">Банковской картой</option><option value="PC">Из кошелька ЮMoney</option></select>
      <button class="tip-pay" type="submit">Перейти к оплате</button>
    </form>`;
  const form = panel.querySelector('form');
  const amount = form.querySelector('#tip-amount');
  const method = form.elements.paymentType;
  const presets = form.querySelectorAll('.tip-presets button');
  const qrPanel = form.querySelector('.tip-qr');
  const code = form.querySelector('.tip-code');
  const pay = form.querySelector('.tip-pay');
  const params = new URLSearchParams(location.hash.slice(1));
  const entryDetails = panel.closest('details.tip-entry');
  if (entryDetails && location.hash === '#support') entryDetails.open = true;
  function normalized(raw) {
    const value = raw.trim().replace(',', '.');
    if (!/^\d{1,5}(\.\d{1,2})?$/.test(value)) return '';
    const n = Number(value);
    return n >= 2 && n <= 15000 ? String(n) : '';
  }
  function update() {
    const sum = normalized(amount.value);
    form.elements.sum.value = sum;
    amount.setCustomValidity(sum ? '' : 'Введите от 2 до 15 000 ₽, до двух цифр после запятой.');
    presets.forEach(button => button.setAttribute('aria-pressed', String(button.value === sum)));
    pay.textContent = sum ? 'Перейти к оплате · ' + Number(sum).toLocaleString('ru-RU') + ' ₽' : 'Перейти к оплате';
    code.replaceChildren();
    if (!sum || !qrPanel.open) return;
    if (typeof qrcode !== 'function') {
      code.textContent = 'QR-код не загрузился. Перейдите к оплате кнопкой ниже.';
      return;
    }
    const target = new URL('support.html', location.href);
    target.search = '';
    target.hash = new URLSearchParams({pay: sum, via: method.value}).toString();
    const qr = qrcode(0, 'M');
    qr.addData(target.href);
    qr.make();
    const img = new Image();
    img.alt = 'Переход в ЮMoney на сумму ' + sum + ' ₽';
    img.src = qr.createDataURL(5, 20);
    code.append(img);
  }
  presets.forEach(button => button.onclick = () => { amount.value = button.value; update(); });
  amount.oninput = update;
  method.onchange = update;
  qrPanel.ontoggle = update;
  form.onsubmit = () => { update(); return form.reportValidity(); };
  const entry = panel.hasAttribute('data-checkout') && (params.has('pay') || params.has('qr'));
  const selected = entry && normalized(params.get('pay') ?? params.get('qr'));
  if (selected) {
    amount.value = selected.replace('.', ',');
    if (params.get('via') === 'PC') method.value = 'PC';
  }
  qrPanel.open = (selected && params.has('qr')) || matchMedia('(min-width: 700px) and (pointer: fine)').matches;
  update();
  if (entry && !selected) {
    amount.value = '';
    update();
    amount.reportValidity();
  } else if (selected && params.has('pay') && !history.state?.checkoutOpened) {
    history.replaceState({checkoutOpened: true}, '', location.href);
    form.requestSubmit();
  }
})();
