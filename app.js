(function () {
  'use strict';

  var cfg = window.RSVP_CONFIG || {};
  var mode = document.documentElement.dataset.mode === 'par' ? 'par' : 'enkel';
  var count = mode === 'par' ? 2 : 1;
  var pron = mode === 'par'
    ? { subj: 'dere', obj: 'dere' }
    : { subj: 'du', obj: 'deg' };

  /* ---------- Ønskeliste ---------- */
  var reg = document.getElementById('registry-link');
  if (cfg.registryUrl) {
    reg.href = cfg.registryUrl;
  } else {
    reg.classList.add('is-disabled');
    reg.setAttribute('aria-disabled', 'true');
    reg.textContent = 'Lenke kommer snart';
  }

  /* ---------- Bygg skjemaet ---------- */
  var guestsEl = document.getElementById('guests');
  if (count === 2) guestsEl.classList.add('guests--two');

  var html = '';
  for (var i = 0; i < count; i++) html += guestBlock(i);
  guestsEl.innerHTML = html;

  function guestBlock(i) {
    var single = count === 1;
    var n = i + 1;
    return '' +
      '<fieldset class="guest" data-index="' + i + '">' +
        (single ? '<legend class="sr-only">Ditt svar</legend>' : '<legend class="guest-title">Gjest ' + n + '</legend>') +
        '<div class="field">' +
          '<label for="navn-' + i + '">Fullt navn</label>' +
          '<input id="navn-' + i + '" name="navn-' + i + '" type="text" required maxlength="120"' +
            ' autocomplete="' + (i === 0 ? 'name' : 'off') + '" autocapitalize="words">' +
        '</div>' +
        '<div class="field">' +
          '<p class="q" id="q-' + i + '">' + (single ? 'Kommer du?' : 'Kommer gjest ' + n + '?') + '</p>' +
          '<div class="choices" role="radiogroup" aria-labelledby="q-' + i + '">' +
            choice(i, 'Ja', single ? 'Ja, jeg kommer' : 'Ja, kommer') +
            choice(i, 'Nei', 'Nei, dessverre') +
          '</div>' +
        '</div>' +
        '<div class="field diet" id="diet-' + i + '" hidden>' +
          '<label for="kost-' + i + '">Allergier eller andre hensyn til maten?</label>' +
          '<input id="kost-' + i + '" name="kost-' + i + '" type="text" maxlength="300"' +
            ' placeholder="F.eks. vegetar, glutenfri, nøtteallergi">' +
        '</div>' +
      '</fieldset>';
  }

  function choice(i, value, text) {
    return '<label class="choice">' +
      '<input type="radio" name="kommer-' + i + '" value="' + value + '" required>' +
      '<span>' + text + '</span></label>';
  }

  // Vis matfeltet bare for dem som kommer
  guestsEl.addEventListener('change', function (e) {
    var t = e.target;
    if (t.type !== 'radio') return;
    var idx = t.name.split('-')[1];
    document.getElementById('diet-' + idx).hidden = t.value !== 'Ja';
  });

  // For par: "Kommer gjest 2?" blir "Kommer Kari?" når navnet er skrevet inn
  if (count === 2) {
    guestsEl.addEventListener('input', function (e) {
      var t = e.target;
      if (!t.id || t.id.indexOf('navn-') !== 0) return;
      var idx = t.id.split('-')[1];
      var first = firstName(t.value);
      document.getElementById('q-' + idx).textContent =
        'Kommer ' + (first || 'gjest ' + (Number(idx) + 1)) + '?';
    });
  }

  /* ---------- Send svar ---------- */
  var form = document.getElementById('rsvp-form');
  var statusEl = document.getElementById('status');
  var submitBtn = form.querySelector('.submit');
  var thanksEl = document.getElementById('thanks');
  var rsvpHead = document.querySelector('.rsvp-head');

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    var guests = [];
    for (var i = 0; i < count; i++) {
      var checked = form.querySelector('input[name="kommer-' + i + '"]:checked');
      var kommer = checked ? checked.value : '';
      guests.push({
        navn: form['navn-' + i].value.trim(),
        kommer: kommer,
        kost: kommer === 'Ja' ? form['kost-' + i].value.trim() : ''
      });
    }

    var payload = {
      invitasjon: mode,
      gjester: guests,
      hilsen: form.hilsen.value.trim(),
      website: form.website.value // spamfelle
    };

    setBusy(true);
    statusEl.className = 'status';
    statusEl.textContent = 'Sender …';

    send(payload).then(function (res) {
      showThanks(guests, res && res.demo);
    }).catch(function (err) {
      console.error(err);
      statusEl.className = 'status error';
      statusEl.textContent = 'Beklager, noe gikk galt og svaret ble ikke sendt. ' +
        'Prøv igjen om litt, eller gi oss beskjed direkte.';
    }).then(function () {
      setBusy(false);
    });
  });

  function send(payload) {
    if (!cfg.scriptUrl) {
      console.info('[Demomodus] Dette ville blitt sendt:', payload);
      return wait(700).then(function () { return { ok: true, demo: true }; });
    }

    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = ctrl && setTimeout(function () { ctrl.abort(); }, 20000);

    // text/plain gjør at Google tar imot forespørselen uten ekstra CORS-oppsett
    return fetch(cfg.scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json();
    }).then(function (data) {
      if (!data || !data.ok) throw new Error((data && data.error) || 'Ukjent feil');
      return data;
    }).finally(function () {
      if (timer) clearTimeout(timer);
    });
  }

  function showThanks(guests, demo) {
    var yes = guests.filter(function (g) { return g.kommer === 'Ja'; });
    var no = guests.filter(function (g) { return g.kommer === 'Nei'; });
    var names = joinNames(guests.map(function (g) { return firstName(g.navn); }));
    var title, text;

    if (no.length === 0) {
      title = 'Tusen takk, ' + names + '!';
      text = 'Vi gleder oss til å feire sammen med ' + pron.obj + ' 3. juli.';
    } else if (yes.length === 0) {
      title = 'Takk for svaret, ' + names;
      text = 'Så synd at ' + pron.subj + ' ikke kan komme. Vi kommer til å savne ' + pron.obj + '!';
    } else {
      title = 'Tusen takk for svaret!';
      text = 'Vi gleder oss til å se ' + firstName(yes[0].navn) +
        ', og kommer til å savne ' + firstName(no[0].navn) + '.';
    }

    document.getElementById('thanks-title').textContent = title;
    document.getElementById('thanks-text').textContent = text;

    var list = document.getElementById('summary');
    list.innerHTML = '';
    guests.forEach(function (g) {
      var li = document.createElement('li');
      var strong = document.createElement('strong');
      strong.textContent = g.navn;
      li.appendChild(strong);
      var detail = g.kommer === 'Ja' ? 'kommer' : 'kommer ikke';
      if (g.kost) detail += ' · ' + g.kost;
      li.appendChild(document.createTextNode(' – ' + detail));
      list.appendChild(li);
    });

    document.getElementById('demo-note').hidden = !demo;
    rsvpHead.hidden = true;
    form.hidden = true;
    thanksEl.hidden = false;
    statusEl.textContent = '';
    document.getElementById('svar').scrollIntoView({ behavior: 'smooth', block: 'start' });
    thanksEl.focus({ preventScroll: true });
  }

  document.getElementById('again').addEventListener('click', function () {
    thanksEl.hidden = true;
    rsvpHead.hidden = false;
    form.hidden = false;
    form['navn-0'].focus();
  });

  /* ---------- Hjelpere ---------- */
  function setBusy(busy) {
    submitBtn.disabled = busy;
    submitBtn.textContent = busy ? 'Sender …' : 'Send svar';
  }

  function firstName(s) {
    return (s || '').trim().split(/\s+/)[0] || '';
  }

  function joinNames(arr) {
    arr = arr.filter(Boolean);
    if (arr.length < 2) return arr[0] || '';
    return arr.slice(0, -1).join(', ') + ' og ' + arr[arr.length - 1];
  }

  function wait(ms) {
    return new Promise(function (r) { setTimeout(r, ms); });
  }
})();
