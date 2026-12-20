'use strict';
const { DEBUT_DEMO, FUSEAU } = require('./config');

function decalageMinutes(date, fuseau = FUSEAU) {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: fuseau, timeZoneName: 'longOffset' })
    .formatToParts(date).find((p) => p.type === 'timeZoneName').value; // ex. "GMT+01:00"
  const m = part.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!m) return 0;
  return (m[1] === '+' ? 1 : -1) * (Number(m[2]) * 60 + Number(m[3]));
}

/** Convertit « date + heure:minute à Paris » en instant UTC. */
function heureParis(dateISO, heure, minute = 0) {
  const hh = String(heure).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  const approx = new Date(`${dateISO}T${hh}:${mm}:00Z`);
  const d1 = new Date(approx.getTime() - decalageMinutes(approx) * 60000);
  return new Date(approx.getTime() - decalageMinutes(d1) * 60000);
}

function dateDuJour(jour) {
  const d = new Date(`${DEBUT_DEMO}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (jour - 1));
  return d.toISOString().slice(0, 10);
}

function instantDuJour(jour, heure, minute = 0) {
  return heureParis(dateDuJour(jour), heure, minute);
}

function formatParis(date) {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: FUSEAU, weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  }).format(date);
}

module.exports = { heureParis, dateDuJour, instantDuJour, formatParis, decalageMinutes };
