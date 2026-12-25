// Aplica el tema elegido antes de pintar la página, para que no parpadee.
try {
  var tema = localStorage.getItem('hipotecas:tema');
  if (tema === 'claro' || tema === 'oscuro') document.documentElement.dataset.tema = tema;
} catch (e) { /* sin almacenamiento: se usa el tema del sistema */ }
