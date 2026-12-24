/* Scontrino della Giornata: inserimento, totali, scontrino, immagine e storico. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  var EL = {
    data: $('input-data'),
    passi: $('input-passi'),
    formAtt: $('form-attivita'),
    attNome: $('attivita-nome'),
    attMinuti: $('attivita-minuti'),
    listaAtt: $('lista-attivita'),
    totTempo: $('totale-tempo'),
    formSpesa: $('form-spesa'),
    spesaNome: $('spesa-nome'),
    spesaImporto: $('spesa-importo'),
    listaSpese: $('lista-spese'),
    totSpese: $('totale-spese'),
    riepPassi: $('riep-passi'),
    riepMinuti: $('riep-minuti'),
    riepSpese: $('riep-spese'),
    scontrino: $('scontrino'),
    btnScarica: $('btn-scarica'),
    btnCondividi: $('btn-condividi'),
    storico: $('lista-storico'),
    storicoVuoto: $('storico-vuoto'),
    avviso: $('avviso')
  };

  var store = window.ScontrinoStore;
  var stato = store.leggi();
  var giorno = null;
  var contatore = 0;

  function nuovoId() {
    contatore += 1;
    return 'r' + Date.now().toString(36) + contatore.toString(36);
  }

  function oggiISO() {
    var d = new Date();
    var locale = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return locale.toISOString().slice(0, 10);
  }

  function validoISO(testo) {
    return typeof testo === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(testo);
  }

  function numero(n) {
    return new Intl.NumberFormat('it-IT').format(n);
  }

  function euro(cent) {
    return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(cent / 100);
  }

  function durata(minuti) {
    var h = Math.floor(minuti / 60);
    var m = minuti % 60;
    if (h === 0) { return m + ' min'; }
    if (m === 0) { return h + ' h'; }
    return h + ' h ' + (m < 10 ? '0' + m : m) + ' min';
  }

  function dataLunga(iso) {
    var d = new Date(iso + 'T12:00:00');
    if (isNaN(d.getTime())) { return iso; }
    return d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  function oraAdesso() {
    return new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  }

  function parseEuro(testo) {
    var pulito = String(testo).replace(/[^\d,.-]/g, '').replace(/\./g, ',').replace(/,(\d{1,2})$/, '.$1');
    var n = Number(pulito.replace(',', '.'));
    if (!isFinite(n) || n < 0) { return NaN; }
    return Math.round(n * 100);
  }

  function intero(testo, min, max, predefinito) {
    var n = parseInt(String(testo).replace(/\D/g, ''), 10);
    if (!isFinite(n)) { return predefinito; }
    if (n < min) { n = min; }
    if (n > max) { n = max; }
    return n;
  }

  function avviso(testo) {
    EL.avviso.textContent = testo;
    EL.avviso.hidden = false;
    clearTimeout(avviso.t);
    avviso.t = setTimeout(function () { EL.avviso.hidden = true; }, 3200);
  }

  function totaleMinuti(g) {
    return g.attivita.reduce(function (s, a) { return s + a.minuti; }, 0);
  }

  function totaleSpese(g) {
    return g.spese.reduce(function (s, e) { return s + e.cent; }, 0);
  }

  function haDati(g) {
    return g.passi > 0 || g.attivita.length > 0 || g.spese.length > 0;
  }

  function normalizza(dati) {
    var g = dati || {};
    return {
      data: validoISO(g.data) ? g.data : oggiISO(),
      passi: Math.max(0, parseInt(g.passi, 10) || 0),
      attivita: Array.isArray(g.attivita) ? g.attivita.map(function (a) {
        return {
          id: String(a && a.id || nuovoId()),
          nome: String(a && a.nome || 'Attività').slice(0, 40),
          minuti: Math.max(1, parseInt(a && a.minuti, 10) || 1)
        };
      }) : [],
      spese: Array.isArray(g.spese) ? g.spese.map(function (e) {
        return {
          id: String(e && e.id || nuovoId()),
          nome: String(e && e.nome || 'Spesa').slice(0, 40),
          cent: Math.max(0, Math.round(Number(e && e.cent) || 0))
        };
      }) : []
    };
  }

  function salva() {
    if (!giorno) { return; }
    if (haDati(giorno)) {
      stato.giorni[giorno.data] = JSON.parse(JSON.stringify(giorno));
    } else {
      delete stato.giorni[giorno.data];
    }
    store.scrivi(stato);
  }

  function carica(data) {
    giorno = normalizza(stato.giorni[data] || { data: data });
    EL.data.value = giorno.data;
    EL.passi.value = giorno.passi > 0 ? String(giorno.passi) : '';
    render();
  }

  /* ---------- scontrino ---------- */

  function codiceScontrino(g) {
    var cifreData = g.data.replace(/-/g, '').slice(2);
    var misto = (g.passi * 3 + totaleSpese(g) * 7 + totaleMinuti(g) * 5) % 100000;
    var coda = String(misto);
    while (coda.length < 5) { coda = '0' + coda; }
    return window.Barcode.complete(('2' + cifreData + coda).slice(0, 12));
  }

  function righe(g) {
    var minuti = totaleMinuti(g);
    var cent = totaleSpese(g);
    var codice = codiceScontrino(g);
    var r = [
      { t: 'title', v: 'SCONTRINO GIORNATA' },
      { t: 'small', v: dataLunga(g.data) },
      { t: 'small', v: 'Stampato alle ' + oraAdesso() },
      { t: 'sep' },
      { t: 'label', v: 'PASSI' },
      { t: 'row', l: 'Passi registrati', d: numero(g.passi), forte: true },
      { t: 'sep' },
      { t: 'label', v: 'TEMPO SU COMPITI E APP' }
    ];
    if (g.attivita.length === 0) {
      r.push({ t: 'center', v: 'Nessuna attività' });
    } else {
      g.attivita.forEach(function (a) { r.push({ t: 'row', l: a.nome, d: durata(a.minuti) }); });
    }
    r.push({ t: 'total', l: 'Totale tempo', d: durata(minuti) });
    r.push({ t: 'sep' });
    r.push({ t: 'label', v: 'SPESE' });
    if (g.spese.length === 0) {
      r.push({ t: 'center', v: 'Nessuna spesa' });
    } else {
      g.spese.forEach(function (e) { r.push({ t: 'row', l: e.nome, d: euro(e.cent) }); });
    }
    r.push({ t: 'total', l: 'Totale spese', d: euro(cent) });
    r.push({ t: 'sep' });
    r.push({ t: 'center', v: 'Grazie e a domani!' });
    r.push({ t: 'barcode', v: codice });
    r.push({ t: 'code', v: codice.replace(/(\d)(\d{6})(\d{5})(\d)/, '$1 $2 $3 $4') });
    r.push({ t: 'foot', v: 'SCONTRINOGIORNATA · TRENTO' });
    return r;
  }

  function nodo(r) {
    var div = document.createElement('div');
    if (r.t === 'barcode') {
      div.className = 'r-barcode';
      div.innerHTML = window.Barcode.svg(r.v);
      return div;
    }
    if (r.t === 'row' || r.t === 'total') {
      div.className = r.t === 'total' ? 'r-total' : ('r-row' + (r.forte ? ' r-strong' : ''));
      var l = document.createElement('span');
      l.className = 'l';
      l.textContent = r.l;
      var d = document.createElement('span');
      d.className = 'd';
      d.textContent = r.d;
      div.appendChild(l);
      div.appendChild(d);
      return div;
    }
    if (r.t === 'sep') {
      div.className = 'r-sep';
      return div;
    }
    div.className = 'r-' + r.t;
    div.textContent = r.v || '';
    return div;
  }

  function renderScontrino() {
    var elenco = righe(giorno);
    EL.scontrino.textContent = '';
    elenco.forEach(function (r) { EL.scontrino.appendChild(nodo(r)); });
  }

  /* ---------- immagini ---------- */

  function disegnaScontrino() {
    var elenco = righe(giorno);
    var larghezza = 660;
    var scala = 2;
    var riga = 30;
    var altezza = 60 + elenco.length * riga;
    var canvas = document.createElement('canvas');
    canvas.width = larghezza * scala;
    canvas.height = altezza * scala;
    var ctx = canvas.getContext('2d');
    ctx.scale(scala, scala);
    ctx.fillStyle = '#fdfcf8';
    ctx.fillRect(0, 0, larghezza, altezza);
    ctx.fillStyle = '#1c1b19';
    var x = 40;
    var y = 46;
    var destra = larghezza - 40;
    elenco.forEach(function (r) {
      if (r.t === 'sep') {
        ctx.strokeStyle = '#b9b2a4';
        ctx.beginPath();
        ctx.moveTo(x, y - 10);
        ctx.lineTo(destra, y - 10);
        ctx.stroke();
        y += 12;
        return;
      }
      if (r.t === 'barcode') {
        var svg = window.Barcode.svg(r.v);
        var dati = svg.match(/<rect x="(\d+)" y="0" width="(\d+)" height="(\d+)"/g) || [];
        var scalaBarre = (destra - x) / 400;
        ctx.fillStyle = '#1c1b19';
        dati.forEach(function (rett) {
          var m = rett.match(/x="(\d+)".*width="(\d+)"/);
          ctx.fillRect(x + Number(m[1]) * scalaBarre, y - 20, Number(m[2]) * scalaBarre, 54);
        });
        y += 72;
        return;
      }
      if (r.t === 'title') {
        ctx.font = 'bold 22px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(r.v, larghezza / 2, y);
        ctx.textAlign = 'left';
        y += 34;
        return;
      }
      if (r.t === 'label') {
        ctx.font = 'bold 15px "Courier New", monospace';
        ctx.fillText(r.v, x, y);
        y += 26;
        return;
      }
      if (r.t === 'center' || r.t === 'small') {
        ctx.font = (r.t === 'small' ? '15px' : '17px') + ' "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(r.v, larghezza / 2, y);
        ctx.textAlign = 'left';
        y += 26;
        return;
      }
      if (r.t === 'code') {
        ctx.font = '15px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(r.v, larghezza / 2, y);
        ctx.textAlign = 'left';
        y += 26;
        return;
      }
      if (r.t === 'foot') {
        ctx.font = '13px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(r.v, larghezza / 2, y);
        ctx.textAlign = 'left';
        y += 26;
        return;
      }
      ctx.font = (r.t === 'total' ? 'bold ' : '') + '17px "Courier New", monospace';
      var testo = r.l;
      while (ctx.measureText(testo).width > (destra - x) - 110) {
        testo = testo.slice(0, -2);
      }
      ctx.fillText(testo, x, y);
      ctx.textAlign = 'right';
      ctx.fillText(r.d, destra, y);
      ctx.textAlign = 'left';
      y += riga;
    });
    return canvas;
  }

  function nomeFile() {
    return 'scontrino-' + giorno.data + '.png';
  }

  function scarica() {
    var canvas = disegnaScontrino();
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        if (!blob) { avviso('Non riesco a creare l immagine.'); return; }
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = nomeFile();
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        avviso('Immagine salvata.');
      }, 'image/png');
    } else {
      avviso('Questo browser non permette di salvare l immagine.');
    }
  }

  function condividi() {
    var canvas = disegnaScontrino();
    try {
      canvas.toBlob(function (blob) {
        if (!blob) { avviso('Non riesco a creare l immagine.'); return; }
        var file = new File([blob], nomeFile(), { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: 'Scontrino del ' + dataLunga(giorno.data) }).catch(function () {});
        } else {
          avviso('La condivisione non è disponibile: uso il salvataggio.');
          scarica();
        }
      }, 'image/png');
    } catch (errore) {
      scarica();
    }
  }

  /* ---------- liste e storico ---------- */

  function rigaLista(nome, valore, id, tipo) {
    var li = document.createElement('li');
    var s = document.createElement('span');
    s.className = 'nome';
    s.textContent = nome;
    var v = document.createElement('span');
    v.className = 'valore';
    v.textContent = valore;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-elimina';
    b.dataset.id = id;
    b.dataset.tipo = tipo;
    b.setAttribute('aria-label', 'Elimina ' + nome);
    b.textContent = 'Elimina';
    li.appendChild(s);
    li.appendChild(v);
    li.appendChild(b);
    return li;
  }

  function rigaVuota(testo) {
    var li = document.createElement('li');
    li.className = 'vuoto';
    li.textContent = testo;
    return li;
  }

  function renderListe() {
    EL.listaAtt.textContent = '';
    if (giorno.attivita.length === 0) {
      EL.listaAtt.appendChild(rigaVuota('Nessuna attività. Aggiungi compiti e app.'));
    } else {
      giorno.attivita.forEach(function (a) {
        EL.listaAtt.appendChild(rigaLista(a.nome, durata(a.minuti), a.id, 'attivita'));
      });
    }
    EL.listaSpese.textContent = '';
    if (giorno.spese.length === 0) {
      EL.listaSpese.appendChild(rigaVuota('Nessuna spesa registrata.'));
    } else {
      giorno.spese.forEach(function (e) {
        EL.listaSpese.appendChild(rigaLista(e.nome, euro(e.cent), e.id, 'spesa'));
      });
    }
  }

  function renderTotali() {
    var minuti = totaleMinuti(giorno);
    var cent = totaleSpese(giorno);
    EL.totTempo.textContent = durata(minuti);
    EL.totSpese.textContent = euro(cent);
    EL.riepPassi.textContent = numero(giorno.passi);
    EL.riepMinuti.textContent = String(minuti);
    EL.riepSpese.textContent = euro(cent);
  }

  function renderStorico() {
    var date = Object.keys(stato.giorni).sort().reverse();
    EL.storico.textContent = '';
    EL.storicoVuoto.hidden = date.length > 0;
    date.forEach(function (data) {
      var g = normalizza(stato.giorni[data]);
      var li = document.createElement('li');
      var titolo = document.createElement('span');
      titolo.className = 'storico-giorno';
      titolo.textContent = dataLunga(g.data);
      var dati = document.createElement('span');
      dati.className = 'storico-dati';
      dati.innerHTML = 'Passi <b>' + numero(g.passi) + '</b> · Tempo <b>' + durata(totaleMinuti(g)) +
        '</b> · Spese <b>' + euro(totaleSpese(g)) + '</b>';
      var azioni = document.createElement('span');
      azioni.className = 'storico-azioni';
      var apri = document.createElement('button');
      apri.type = 'button';
      apri.className = 'btn btn-fantasma';
      apri.dataset.azione = 'apri';
      apri.dataset.data = g.data;
      apri.textContent = 'Apri';
      var cancella = document.createElement('button');
      cancella.type = 'button';
      cancella.className = 'btn btn-fantasma';
      cancella.dataset.azione = 'elimina';
      cancella.dataset.data = g.data;
      cancella.textContent = 'Elimina';
      azioni.appendChild(apri);
      azioni.appendChild(cancella);
      li.appendChild(titolo);
      li.appendChild(dati);
      li.appendChild(azioni);
      EL.storico.appendChild(li);
    });
  }

  function render() {
    renderListe();
    renderTotali();
    renderScontrino();
    renderStorico();
  }

  /* ---------- eventi ---------- */

  EL.data.addEventListener('change', function () {
    var scelta = validoISO(EL.data.value) ? EL.data.value : oggiISO();
    if (scelta === giorno.data) { return; }
    salva();
    carica(scelta);
  });

  EL.passi.addEventListener('input', function () {
    giorno.passi = intero(EL.passi.value, 0, 200000, 0);
    salva();
    renderTotali();
    renderScontrino();
  });

  EL.formAtt.addEventListener('submit', function (evento) {
    evento.preventDefault();
    var nome = EL.attNome.value.trim();
    if (!nome) {
      avviso('Scrivi il nome dell attività.');
      EL.attNome.focus();
      return;
    }
    var minuti = intero(EL.attMinuti.value, 1, 1440, 0);
    if (!minuti) {
      avviso('Inserisci i minuti, da 1 a 1440.');
      EL.attMinuti.focus();
      return;
    }
    giorno.attivita.push({ id: nuovoId(), nome: nome.slice(0, 40), minuti: minuti });
    EL.attNome.value = '';
    EL.attMinuti.value = '';
    EL.attNome.focus();
    salva();
    render();
  });

  EL.formSpesa.addEventListener('submit', function (evento) {
    evento.preventDefault();
    var nome = EL.spesaNome.value.trim();
    if (!nome) {
      avviso('Scrivi la descrizione della spesa.');
      EL.spesaNome.focus();
      return;
    }
    var cent = parseEuro(EL.spesaImporto.value);
    if (!isFinite(cent) || cent <= 0) {
      avviso('Inserisci un importo valido, per esempio 3,50.');
      EL.spesaImporto.focus();
      return;
    }
    giorno.spese.push({ id: nuovoId(), nome: nome.slice(0, 40), cent: cent });
    EL.spesaNome.value = '';
    EL.spesaImporto.value = '';
    EL.spesaNome.focus();
    salva();
    render();
  });

  function eliminaVoce(evento) {
    var b = evento.target.closest('.btn-elimina');
    if (!b) { return; }
    if (b.dataset.tipo === 'attivita') {
      giorno.attivita = giorno.attivita.filter(function (a) { return a.id !== b.dataset.id; });
    } else {
      giorno.spese = giorno.spese.filter(function (e) { return e.id !== b.dataset.id; });
    }
    salva();
    render();
  }

  EL.listaAtt.addEventListener('click', eliminaVoce);
  EL.listaSpese.addEventListener('click', eliminaVoce);

  EL.storico.addEventListener('click', function (evento) {
    var b = evento.target.closest('button[data-azione]');
    if (!b) { return; }
    var data = b.dataset.data;
    if (b.dataset.azione === 'apri') {
      salva();
      carica(data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!window.confirm('Eliminare la giornata del ' + dataLunga(data) + '?')) { return; }
    delete stato.giorni[data];
    store.scrivi(stato);
    if (giorno.data === data) { carica(data); } else { renderStorico(); }
    avviso('Giornata eliminata.');
  });

  EL.btnScarica.addEventListener('click', scarica);
  EL.btnCondividi.addEventListener('click', condividi);

  EL.data.max = oggiISO();
  carica(oggiISO());
})();
