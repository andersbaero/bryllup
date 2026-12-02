/**
 * Tar imot svar fra bryllupssiden og skriver dem inn i Google-arket.
 * Lim inn hele denne filen under Utvidelser → Apps Script i arket (se README, steg 1).
 *
 * Hver gjest får sin egen rad. Et par som svarer sammen får samme Svar-ID.
 */

var SHEET_NAME = 'Svar';
var HEADERS = ['Tidspunkt', 'Svar-ID', 'Invitasjon', 'Navn', 'Kommer', 'Mat / allergier', 'Hilsen'];

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var data = JSON.parse(e.postData.contents);

    // Spamfelle: mennesker fyller aldri ut dette feltet
    if (data.website) return json({ ok: true });

    var guests = Array.isArray(data.gjester) ? data.gjester.slice(0, 2) : [];
    if (!guests.length) throw new Error('Ingen gjester i svaret');

    var sheet = getSheet();
    var now = new Date();
    var id = Utilities.getUuid().slice(0, 8);
    var invitasjon = data.invitasjon === 'par' ? 'Par' : 'Enkel';

    guests.forEach(function (g, i) {
      if (!clean(g.navn)) throw new Error('Mangler navn');
      sheet.appendRow([
        now,
        id,
        invitasjon,
        clean(g.navn),
        g.kommer === 'Ja' ? 'Ja' : 'Nei',
        clean(g.kost),
        i === 0 ? clean(data.hilsen) : ''
      ]);
    });

    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

// Gjør det enkelt å sjekke at nettadressen virker: åpne den i nettleseren
function doGet() {
  return json({ ok: true, melding: 'RSVP-tjenesten kjører' });
}

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

// Kort ned tekst, og hindre at noen kan legge inn formler i arket
function clean(value) {
  var s = String(value == null ? '' : value).trim().slice(0, 1000);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
