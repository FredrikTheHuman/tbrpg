// Lastes før alt annet, og er skrevet for gamle nettlesere: vanlig skript, ingen ny syntaks.
(function () {
  // Safari før versjon 16 mangler roundRect, som nesten all tegning bruker.
  function roundRect(x, y, w, h, radii) {
    var r = typeof radii === 'number' ? [radii] : radii && radii.length ? radii : [0];
    // 1, 2, 3 eller 4 tall, som i CSS: oppe venstre, oppe høyre, nede høyre, nede venstre
    var a = r[0], b = r.length > 1 ? r[1] : a, c = r.length > 2 ? r[2] : a, d = r.length > 3 ? r[3] : b;
    var k = Math.min(1, Math.abs(w) / Math.max(a + b, d + c, 1e-6), Math.abs(h) / Math.max(a + d, b + c, 1e-6));
    a *= k; b *= k; c *= k; d *= k;
    var sx = w < 0 ? -1 : 1, sy = h < 0 ? -1 : 1, q = 0.5523; // sirkelbue som bezierkurve
    var R = x + w, B = y + h, e = 1 - q;
    this.moveTo(x + a * sx, y);
    this.lineTo(R - b * sx, y); this.bezierCurveTo(R - b * e * sx, y, R, y + b * e * sy, R, y + b * sy);
    this.lineTo(R, B - c * sy); this.bezierCurveTo(R, B - c * e * sy, R - c * e * sx, B, R - c * sx, B);
    this.lineTo(x + d * sx, B); this.bezierCurveTo(x + d * e * sx, B, x, B - d * e * sy, x, B - d * sy);
    this.lineTo(x, y + a * sy); this.bezierCurveTo(x, y + a * e * sy, x + a * e * sx, y, x + a * sx, y);
    this.closePath();
  }
  var kinds = ['CanvasRenderingContext2D', 'OffscreenCanvasRenderingContext2D', 'Path2D'];
  for (var i = 0; i < kinds.length; i++) {
    var kind = window[kinds[i]];
    if (kind && kind.prototype && !kind.prototype.roundRect) kind.prototype.roundRect = roundRect;
  }

  // main.js setter spilletErKlart når alt er i gang. 'load' venter på modulene, så er det ikke satt
  // da, har noe stoppet: nettleseren er for gammel, eller en fil ble ikke lastet.
  window.addEventListener('load', function () {
    setTimeout(function () {
      var box = document.getElementById('too-old'), text = document.getElementById('too-old-text');
      if (window.spilletErKlart) { try { sessionStorage.removeItem('snackpark-igjen'); } catch (x) { /* ikke noe lager */ } return; }
      if (window.lasterIgjen || !box) return; // siden er på vei inn på nytt, se index.html
      if (window.filMangler && text) text.textContent = 'Noe kom ikke fram over nettet. Sjekk at du er på nett, og prøv igjen.';
      box.hidden = false;
    }, 1500);
  });
})();
