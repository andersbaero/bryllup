/**
 * @OnlyCurrentDoc
 *
 * Tar imot svar fra bryllupssiden og skriver dem inn i Google-arket.
 * Lim inn hele denne filen under Utvidelser → Apps Script i arket (se README, steg 1).
 *
 * Hver gjest får sin egen rad. Et par som svarer sammen får samme Svar-ID.
 *
 * Sikkerhet:
 *  - @OnlyCurrentDoc (øverst) gjør at skriptet bare får tilgang til DETTE arket,
 *    ikke resten av Google Drive-en din.
 *  - Skriptet kan bare LEGGE TIL rader. Det kan ikke lese, endre eller slette noe,
 *    og ingen kan hente ut svarene gjennom nettadressen.
 *  - All tekst fra gjestene lagres som ren tekst, så ingen kan legge inn formler.
 *  - Lengdegrenser, maks antall svar per 10 minutter og maks antall rader
 *    hindrer at noen fyller opp arket med søppel.
 */

var SHEET_NAME = 'Svar';
var HEADERS = ['Tidspunkt', 'Svar-ID', 'Invitasjon', 'Navn', 'Kommer', 'Mat / allergier', 'Hilsen'];

var MAX_LEN = { navn: 120, kost: 300, hilsen: 1000 };
var MAX_REQUEST_BYTES = 5000;   // et ekte svar er under 2 kB
var MAX_PER_10_MIN = 30;        // langt mer enn ekte gjester vil sende
var MAX_ROWS = 1000;            // mer enn nok for et bryllup

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    var body = e && e.postData && e.postData.contents;
    if (!body || body.length > MAX_REQUEST_BYTES) return fail();

    var data = JSON.parse(body);
    if (!data || typeof data !== 'object') return fail();

    // Spamfelle: mennesker fyller aldri ut dette feltet
    if (data.website) return json({ ok: true });

    if (!Array.isArray(data.gjester) || data.gjester.length < 1 || data.gjester.length > 2) return fail();

    var guests = data.gjester.map(function (g) {
      if (!g || typeof g !== 'object') throw new Error('Ugyldig gjest');
      var navn = text(g.navn, MAX_LEN.navn);
      if (!navn) throw new Error('Mangler navn');
      return {
        navn: navn,
        kommer: g.kommer === 'Ja' ? 'Ja' : 'Nei',
        kost: text(g.kost, MAX_LEN.kost)
      };
    });

    if (tooManyRecent()) return fail();

    var sheet = getSheet();
    if (sheet.getLastRow() > MAX_ROWS) return fail();

    var now = new Date();
    var id = Utilities.getUuid().slice(0, 8);
    var invitasjon = data.invitasjon === 'par' ? 'Par' : 'Enkel';
    var hilsen = text(data.hilsen, MAX_LEN.hilsen);

    guests.forEach(function (g, i) {
      sheet.appendRow([
        now,
        id,
        invitasjon,
        asText(g.navn),
        g.kommer,
        asText(g.kost),
        i === 0 ? asText(hilsen) : ''
      ]);
    });

    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return fail();
  } finally {
    lock.releaseLock();
  }
}

// Gjør det enkelt å sjekke at nettadressen virker: åpne den i nettleseren.
// Viser ingen svar.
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

// Begrenser hvor mange svar som kan komme inn på kort tid
function tooManyRecent() {
  var cache = CacheService.getScriptCache();
  var count = Number(cache.get('antall') || 0);
  if (count >= MAX_PER_10_MIN) return true;
  cache.put('antall', String(count + 1), 600);
  return false;
}

// Gjør om til tekst, fjerner usynlige kontrolltegn og kutter lengden
function text(value, maxLen) {
  if (value == null) return '';
  if (typeof value !== 'string') value = String(value);
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

// En apostrof foran gjør at Google Sheets alltid lagrer verdien som ren tekst
// (aldri som formel, tall eller dato). Apostrofen vises ikke i arket.
function asText(s) {
  return s ? "'" + s : '';
}

function fail() {
  return json({ ok: false });
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
