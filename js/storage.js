/* Salvataggio locale delle giornate. Nessun dato esce dal dispositivo. */
(function () {
  'use strict';

  var CHIAVE = 'scontrino-giornata-v1';

  function vuoto() {
    return { versione: 1, giorni: {} };
  }

  function leggi() {
    var dati = vuoto();
    try {
      var testo = window.localStorage.getItem(CHIAVE);
      if (testo) {
        var letto = JSON.parse(testo);
        if (letto && typeof letto === 'object' && letto.giorni && typeof letto.giorni === 'object') {
          dati.giorni = letto.giorni;
        }
      }
    } catch (errore) {
      dati = vuoto();
    }
    return dati;
  }

  function scrivi(stato) {
    try {
      window.localStorage.setItem(CHIAVE, JSON.stringify(stato));
      return true;
    } catch (errore) {
      return false;
    }
  }

  window.ScontrinoStore = { leggi: leggi, scrivi: scrivi, chiave: CHIAVE };
})();
