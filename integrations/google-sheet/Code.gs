/**
 * UCCC Online Applications → Google Sheet
 *
 * Bound to the spreadsheet "UCCC Online Applications". Receives each submitted application
 * from the Supabase `applications` Edge Function, appends it to the right tab, and copies the
 * uploaded documents into a private Drive folder (one sub-folder per application reference).
 *
 * Setup (once):
 *   1. In the sheet: Extensions → Apps Script. Paste this file as Code.gs. Save.
 *   2. Run `setup` once (approve the permissions). It creates the Drive folder and a secret,
 *      and shows the secret in the execution log.
 *   3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Copy the URL.
 *   4. In Supabase (project uccc-site) set the Edge Function secrets
 *      SHEETS_WEBHOOK_URL = the web app URL, SHEETS_WEBHOOK_SECRET = the secret from step 2.
 *
 * Source of truth: github.com/babs-betagon/uccc-site → integrations/google-sheet/Code.gs
 */

const TABS = {
  uccc_title: 'Title Registration (UCCC)',
  ofpa_title: 'Odia Title Registration (OFPA)',
  ofpa_membership: 'Producer Membership (OFPA)',
  ofds_membership: 'Distributor Membership (OFDS)',
};
const DOCS_HEADER = 'Documents (Drive folder)';
const PAYMENT_LABEL = { paid: 'Paid', pending: 'Pending', not_required: 'Not required', failed: 'Failed', refunded: 'Refunded' };

function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SECRET')) {
    props.setProperty('SECRET', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
  }
  if (!props.getProperty('ROOT_FOLDER_ID')) {
    const folder = DriveApp.createFolder('UCCC Application Documents');
    props.setProperty('ROOT_FOLDER_ID', folder.getId());
  }
  Logger.log('SHEETS_WEBHOOK_SECRET = ' + props.getProperty('SECRET'));
  Logger.log('Documents folder: ' + DriveApp.getFolderById(props.getProperty('ROOT_FOLDER_ID')).getUrl());
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
    if (!secret || body.secret !== secret) return json_({ ok: false, error: 'unauthorised' });
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      if (body.action === 'submitted') return json_(addApplication_(body));
      if (body.action === 'payment') return json_(updatePayment_(body));
      return json_({ ok: false, error: 'unknown action' });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: String(err) });
  }
}

function addApplication_(b) {
  const sheet = SpreadsheetApp.getActive().getSheetByName(TABS[b.kind]);
  if (!sheet) return { ok: false, error: 'no tab for ' + b.kind };
  if (findRow_(sheet, b.ref)) return { ok: true, duplicate: true };

  const headers = ensureHeaders_(sheet, Object.keys(b.fields || {}));
  const folderUrl = saveDocuments_(b.ref, b.files || []);

  const values = {
    'Reference': b.ref,
    'Submitted at': b.submitted_at ? new Date(b.submitted_at) : new Date(),
    'Office status': 'Submitted',
    'Payment': PAYMENT_LABEL[b.payment_status] || b.payment_status || '',
    'Fee (₹)': b.fee_paise ? b.fee_paise / 100 : '',
    'Declarations': (b.declarations_count || 0) + ' accepted electronically',
  };
  Object.keys(b.fields || {}).forEach((k) => (values[k] = b.fields[k]));
  // Prefix "'" stops Sheets turning phone numbers, pincodes or "1/2" into numbers or dates.
  const row = headers.map((h) => {
    if (h === DOCS_HEADER) return '';
    const v = values[h];
    if (v === undefined || v === null) return '';
    if (v instanceof Date || typeof v === 'number') return v;
    return "'" + String(v);
  });
  sheet.appendRow(row);
  const r = sheet.getLastRow();
  const docCol = headers.indexOf(DOCS_HEADER) + 1;
  if (docCol > 0 && folderUrl) {
    sheet.getRange(r, docCol).setRichTextValue(
      SpreadsheetApp.newRichTextValue().setText('Open documents (' + (b.files || []).length + ')').setLinkUrl(folderUrl).build()
    );
  }
  return { ok: true, row: r };
}

function updatePayment_(b) {
  const ss = SpreadsheetApp.getActive();
  for (const name of Object.values(TABS)) {
    const sheet = ss.getSheetByName(name);
    if (!sheet) continue;
    const r = findRow_(sheet, b.ref);
    if (!r) continue;
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const col = headers.indexOf('Payment') + 1;
    if (col > 0) sheet.getRange(r, col).setValue(PAYMENT_LABEL[b.payment_status] || b.payment_status);
    if (b.payment_id) {
      const note = 'Razorpay payment ' + b.payment_id + (b.paid_at ? ' at ' + new Date(b.paid_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '');
      sheet.getRange(r, col).setNote(note);
    }
    return { ok: true, row: r };
  }
  return { ok: false, error: 'reference not found' };
}

/** Adds any field labels the sheet doesn't have yet, just before the Documents column. */
function ensureHeaders_(sheet, labels) {
  let headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const missing = labels.filter((l) => headers.indexOf(l) === -1);
  if (missing.length) {
    const at = Math.max(headers.indexOf(DOCS_HEADER) + 1, 1);
    sheet.insertColumnsBefore(at, missing.length);
    sheet.getRange(1, at, 1, missing.length).setValues([missing]);
    headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  }
  return headers;
}

function findRow_(sheet, ref) {
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const refs = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < refs.length; i++) if (String(refs[i][0]).replace(/^'/, '') === ref) return i + 2;
  return 0;
}

/** Downloads each document via its short-lived signed URL into Drive/<root>/<ref>/. */
function saveDocuments_(ref, files) {
  if (!files.length) return '';
  const rootId = PropertiesService.getScriptProperties().getProperty('ROOT_FOLDER_ID');
  if (!rootId) return '';
  const root = DriveApp.getFolderById(rootId);
  const existing = root.getFoldersByName(ref);
  const folder = existing.hasNext() ? existing.next() : root.createFolder(ref);
  files.forEach((f) => {
    try {
      const res = UrlFetchApp.fetch(f.url, { muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());
      const ext = (f.name.match(/\.[a-z0-9]+$/i) || [''])[0];
      folder.createFile(res.getBlob().setName(f.label + ext));
    } catch (err) {
      folder.createFile(f.label + ' (download failed).txt', 'Could not copy "' + f.name + '": ' + err + '. Open it from Supabase Storage → application-files.');
    }
  });
  return folder.getUrl();
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
