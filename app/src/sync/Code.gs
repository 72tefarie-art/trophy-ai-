/**
 * Trophy Glow sync. Lives inside YOUR Google Sheet and lets the app save to it and load from it.
 * Only requests that carry the secret key below are answered.
 *
 * Everything the app needs is kept in the "Trophy Glow data" tab (please don't edit it).
 * The Habits, Checks, To-dos and Summary tabs are rewritten on every sync just so you can read your data.
 */
var SECRET = '__SECRET__';
var CHUNK = 40000; // a cell holds at most 50,000 characters, so the data is split across rows
var DATA_SHEET = 'Trophy Glow data';

function doGet() {
  return json_({ ok: true, message: 'Trophy Glow sync is running. Use the app to sync.' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var req = JSON.parse(e.postData.contents);
    if (!req || req.key !== SECRET) return json_({ ok: false, error: 'wrong key' });
    if (req.action === 'load') return json_(load_());
    if (req.action === 'save') return json_(save_(req));
    return json_({ ok: false, error: 'unknown action' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function storedSavedAt_() {
  var sh = sheet_(DATA_SHEET);
  return sh.getLastRow() >= 2 ? String(sh.getRange(1, 2).getValue()) : null;
}

function load_() {
  var sh = sheet_(DATA_SHEET);
  var last = sh.getLastRow();
  if (last < 2) return { ok: true, empty: true };
  var savedAt = String(sh.getRange(1, 2).getValue());
  var rows = sh.getRange(2, 1, last - 1, 1).getValues();
  var text = rows.map(function (r) { return r[0]; }).join('');
  return { ok: true, empty: false, savedAt: savedAt, state: JSON.parse(text) };
}

function save_(req) {
  var stored = storedSavedAt_();
  // Someone else (another phone) saved since this device last synced: don't overwrite, hand it back.
  if (stored !== null && !req.force && String(req.baseSavedAt) !== stored) {
    return { ok: true, conflict: true, savedAt: stored, state: load_().state };
  }
  var text = JSON.stringify(req.state);
  var rows = [];
  for (var i = 0; i < text.length; i += CHUNK) rows.push([text.substr(i, CHUNK)]);

  var sh = sheet_(DATA_SHEET);
  sh.clear();
  sh.getRange(1, 1, rows.length + 1, 2).setNumberFormat('@'); // plain text, so nothing is turned into a date or a formula
  sh.getRange(1, 1, 1, 2).setValues([['savedAt', String(req.savedAt)]]);
  sh.getRange(2, 1, rows.length, 1).setValues(rows);

  try {
    writeViews_(req.state, req.savedAt);
  } catch (err) {
    // The readable tabs are a courtesy. Never let them block a save.
  }
  return { ok: true, savedAt: String(req.savedAt) };
}

function table_(name, header, rows) {
  var sh = sheet_(name);
  sh.clear();
  var all = [header].concat(rows);
  var width = header.length;
  sh.getRange(1, 1, all.length, width).setNumberFormat('@');
  sh.getRange(1, 1, all.length, width).setValues(all);
  sh.getRange(1, 1, 1, width).setFontWeight('bold');
  sh.setFrozenRows(1);
}

function writeViews_(state, savedAt) {
  var names = {};
  (state.habits || []).forEach(function (h) { names[h.id] = h; });

  table_('Habits', ['Habit', 'Repeats', 'Started', 'Removed'],
    (state.habits || []).map(function (h) { return [h.name, h.frequency, h.createdAt, h.archivedAt || '']; }));

  var checks = Object.keys(state.checks || {}).map(function (key) {
    var at = key.lastIndexOf('|');
    var h = names[key.substring(0, at)];
    return [key.substring(at + 1), h ? h.name : '(removed habit)', h ? h.frequency : ''];
  }).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  table_('Checks', ['Period start', 'Habit', 'Repeats'], checks);

  table_('To-dos', ['Task', 'Due', 'Added', 'Done'],
    (state.todos || []).map(function (t) { return [t.text, t.due || '', t.createdAt, t.doneAt || '']; }));

  table_('Summary', ['What', 'Value'], [
    ['Last synced', String(savedAt)],
    ['Tracking range', state.range.start + ' to ' + state.range.end],
    ['Habits', String((state.habits || []).filter(function (h) { return !h.archivedAt; }).length)],
    ['Checkmarks', String(checks.length)],
    ['To-dos open', String((state.todos || []).filter(function (t) { return !t.doneAt; }).length)],
    ['To-dos done', String((state.todos || []).filter(function (t) { return !!t.doneAt; }).length)],
    ['Grace days used', String((state.grace || []).length)],
    ['My affirmations', String((state.affirmations || []).length)]
  ]);
}
