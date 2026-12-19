/**
 * GridUnfurl Gmail to Sheet — https://gridunfurl.tomarprakhar8650.workers.dev/tools/gmail-to-sheet
 * Copies emails that match a search from your Gmail into this sheet, and builds a contact list of senders.
 * Everything runs inside your own Google account; nothing is sent to GridUnfurl. It never changes or deletes emails.
 */

var EMAILS_SHEET = "Emails";
var CONTACTS_SHEET = "Contacts";
var SETTINGS_SHEET = "Settings";
var HOW_TO_SHEET = "How to use";
var TIME_BUDGET_MS = 4.5 * 60 * 1000;
var SETTINGS_ROWS = [
  ["From", "", "Sender's email or name, e.g. orders@example.com"],
  ["To", "", "Recipient's email or name"],
  ["Subject contains", "", "Words in the subject, e.g. invoice"],
  ["Words anywhere", "", "Words anywhere in the email"],
  ["Label", "", "A Gmail label, e.g. Clients"],
  ["After date", "", "Only emails after this date (type a date, e.g. 01/01/2026)"],
  ["Before date", "", "Only emails before this date"],
  ["Has attachment", "No", "Yes or No"],
  ["Include emails I sent", "No", "Yes or No. No keeps only emails you received."],
  ["Maximum emails per run", 500, "Up to 2,000. Run again to fetch more; emails already copied are skipped."],
  ["Body characters to keep", 300, "How much of each email's text to copy (0 to skip the body)."],
  ["Advanced Gmail search (optional)", "", "Any Gmail search, e.g. is:starred newer_than:30d. Added to the fields above."],
];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("GridUnfurl Gmail to Sheet")
    .addItem("1. Set up sheets", "setUpSheets")
    .addItem("2. Preview search", "previewSearch")
    .addItem("3. Copy emails to sheet", "copyEmails")
    .addItem("4. Build contact list", "buildContacts")
    .addSeparator()
    .addItem("How to use", "showHelp")
    .addToUi();
}

function setUpSheets() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  var settings = spreadsheet.getSheetByName(SETTINGS_SHEET) || spreadsheet.insertSheet(SETTINGS_SHEET, 0);
  if (settings.getLastRow() === 0) {
    settings.getRange(1, 1, SETTINGS_ROWS.length, 3).setValues(SETTINGS_ROWS);
    settings.getRange(1, 1, SETTINGS_ROWS.length, 1).setFontWeight("bold");
    settings.getRange(1, 2, SETTINGS_ROWS.length, 1).setBackground("#eff6ff");
    settings.getRange(1, 3, SETTINGS_ROWS.length, 1).setFontColor("#64748b");
    settings.getRange(6, 2, 2, 1).setNumberFormat("dd-mmm-yyyy");
    settings.setColumnWidth(1, 230);
    settings.setColumnWidth(2, 260);
    settings.setColumnWidth(3, 520);
  }
  headerSheet(spreadsheet, EMAILS_SHEET, EMAIL_COLUMNS);
  headerSheet(spreadsheet, CONTACTS_SHEET, CONTACT_COLUMNS);
  writeHowTo(spreadsheet);
  spreadsheet.setActiveSheet(settings);
  SpreadsheetApp.getUi().alert(
    "Sheets are ready",
    "Fill in the blue cells in Settings to choose which emails to copy (leave a cell empty to ignore it), then use Preview search.",
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

function headerSheet(spreadsheet, name, columns) {
  var sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, columns.length).setValues([columns]).setFontWeight("bold").setBackground("#dbeafe");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function writeHowTo(spreadsheet) {
  var rows = [
    ["How to use GridUnfurl Gmail to Sheet"],
    [""],
    ["1. In Settings, fill only the blue cells you need. Example: From = orders@example.com and After date = 01/04/2026."],
    ["2. Menu → Preview search shows how many conversations match and a few subjects, so you can adjust before copying."],
    ["3. Menu → Copy emails to sheet adds one row per email to the Emails tab: date, sender, recipients, subject, the start of the text, attachment names, labels and a link."],
    ["4. Run it again any time. Emails already in the sheet are skipped, so only new ones are added."],
    ["5. Menu → Build contact list turns the Emails tab into one row per sender with how many emails they sent and when."],
    [""],
    ["Good to know"],
    ["• It only reads email. It never sends, changes, labels or deletes anything."],
    ["• Google limits each run to a few minutes. Big mailboxes may need a few runs; each run continues where the last stopped."],
    ["• Leave every blue cell empty to copy your most recent emails."],
  ];
  var sheet = spreadsheet.getSheetByName(HOW_TO_SHEET) || spreadsheet.insertSheet(HOW_TO_SHEET);
  sheet.clear();
  sheet.getRange(1, 1, rows.length, 1).setValues(rows).setWrap(true);
  sheet.setColumnWidth(1, 900);
  sheet.getRange(1, 1).setFontSize(14).setFontWeight("bold");
  sheet.getRange(9, 1).setFontWeight("bold").setBackground("#dbeafe");
  return sheet;
}

function showHelp() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  spreadsheet.setActiveSheet(writeHowTo(spreadsheet));
}

function readSettings() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS_SHEET);
  if (!sheet) throw new Error("Run 'Set up sheets' first.");
  var values = sheet.getRange(1, 2, SETTINGS_ROWS.length, 1).getValues().map(function (row) { return row[0]; });
  var max = Math.min(2000, Math.max(1, Number(values[9]) || 500));
  var bodyLength = Math.min(5000, Math.max(0, Math.floor(Number(values[10]) || 0)));
  var query = buildGmailQuery({
    from: values[0], to: values[1], subject: values[2], words: values[3], label: values[4],
    after: values[5], before: values[6], hasAttachment: values[7], advanced: values[11],
  });
  return { query: query, includeSent: /^y(es)?$/i.test(trimText(values[8])), max: max, bodyLength: bodyLength };
}

function previewSearch() {
  var ui = SpreadsheetApp.getUi();
  try {
    var settings = readSettings();
    var threads = GmailApp.search(settings.query || "in:inbox", 0, 500);
    var subjects = threads.slice(0, 5).map(function (thread) { return "• " + clipText(thread.getFirstMessageSubject() || "(no subject)", 80); }).join("\n");
    ui.alert(
      "Search preview",
      "Gmail search: " + (settings.query || "in:inbox (no filters set)") + "\n\n" +
        (threads.length === 500 ? "500 or more" : threads.length) + " matching conversations.\n\n" + (subjects || "Nothing matches. Try fewer filters."),
      ui.ButtonSet.OK
    );
  } catch (error) {
    ui.alert("Can't preview", plainError(error), ui.ButtonSet.OK);
  }
}

function plainError(error) {
  var message = String(error && error.message || error);
  if (/Invalid argument|search/i.test(message)) return "Gmail didn't accept that search. Check the Settings values (dates must be real dates). Details: " + message;
  return message;
}

function existingIds(sheet) {
  var ids = {};
  var last = sheet.getLastRow();
  if (last < 2) return ids;
  sheet.getRange(2, EMAIL_COLUMNS.length, last - 1, 1).getValues().forEach(function (row) { if (row[0]) ids[row[0]] = true; });
  return ids;
}

function copyEmails() {
  var ui = SpreadsheetApp.getUi();
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(5000)) {
    ui.alert("Already running", "Another copy is in progress. Wait for it to finish.", ui.ButtonSet.OK);
    return;
  }
  try {
    var settings = readSettings();
    var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = headerSheet(spreadsheet, EMAILS_SHEET, EMAIL_COLUMNS);
    var seen = existingIds(sheet);
    var me = (Session.getEffectiveUser().getEmail() || "").toLowerCase();
    var query = settings.query || "in:inbox";
    var started = Date.now();
    var rows = [];
    var start = 0;
    var finished = false;
    var stoppedForTime = false;
    while (rows.length < settings.max) {
      if (Date.now() - started > TIME_BUDGET_MS) { stoppedForTime = true; break; }
      var threads = GmailApp.search(query, start, 100);
      if (threads.length === 0) { finished = true; break; }
      start += threads.length;
      var messageGroups = GmailApp.getMessagesForThreads(threads);
      for (var t = 0; t < threads.length && rows.length < settings.max; t += 1) {
        var labels = threads[t].getLabels().map(function (label) { return label.getName(); });
        var link = "https://mail.google.com/mail/u/0/#all/" + threads[t].getId();
        var messages = messageGroups[t];
        for (var m = 0; m < messages.length && rows.length < settings.max; m += 1) {
          var message = messages[m];
          var id = message.getId();
          if (seen[id]) continue;
          if (!settings.includeSent && me && parseAddress(message.getFrom()).email === me) continue;
          seen[id] = true;
          rows.push(emailRow({
            id: id,
            date: message.getDate(),
            from: message.getFrom(),
            to: message.getTo(),
            cc: message.getCc(),
            subject: message.getSubject(),
            body: settings.bodyLength ? message.getPlainBody() : "",
            attachments: message.getAttachments({ includeInlineImages: false }).map(function (file) { return file.getName(); }),
            labels: labels,
            link: link,
          }, Math.max(settings.bodyLength, 1)));
        }
      }
      if (threads.length < 100) { finished = true; break; }
    }
    if (settings.bodyLength === 0) rows.forEach(function (row) { row[6] = ""; });
    if (rows.length) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, EMAIL_COLUMNS.length).setValues(rows);
      sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).setNumberFormat("dd-mmm-yyyy hh:mm");
      sheet.getRange(2, 1, sheet.getLastRow() - 1, EMAIL_COLUMNS.length).sort({ column: 1, ascending: false });
    }
    var note = rows.length + " new " + (rows.length === 1 ? "email" : "emails") + " added to the Emails tab.";
    if (rows.length >= settings.max) note += " That's this run's maximum (" + settings.max + "). Run it again to continue.";
    else if (stoppedForTime) note += " Google's time limit was reached. Run it again to continue.";
    else if (finished && rows.length === 0) note = "No new emails. Everything matching your search is already in the sheet.";
    ui.alert("Done", note, ui.ButtonSet.OK);
  } catch (error) {
    ui.alert("Emails not copied", plainError(error), ui.ButtonSet.OK);
  } finally {
    lock.releaseLock();
  }
}

function buildContacts() {
  var ui = SpreadsheetApp.getUi();
  try {
    var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    var emails = spreadsheet.getSheetByName(EMAILS_SHEET);
    if (!emails || emails.getLastRow() < 2) throw new Error("The Emails tab is empty. Run 'Copy emails to sheet' first.");
    var values = emails.getRange(2, 1, emails.getLastRow() - 1, EMAIL_COLUMNS.length).getValues();
    var messages = values.map(function (row) {
      var name = String(row[1] || "").replace(/^'/, "");
      return { from: name ? name + " <" + row[2] + ">" : String(row[2]), date: row[0], subject: String(row[5] || "").replace(/^'/, "") };
    });
    var rows = contactRows(messages);
    var sheet = headerSheet(spreadsheet, CONTACTS_SHEET, CONTACT_COLUMNS);
    if (sheet.getLastRow() > 1) sheet.getRange(2, 1, sheet.getLastRow() - 1, CONTACT_COLUMNS.length).clearContent();
    if (rows.length) {
      sheet.getRange(2, 1, rows.length, CONTACT_COLUMNS.length).setValues(rows);
      sheet.getRange(2, 4, rows.length, 2).setNumberFormat("dd-mmm-yyyy");
      sheet.autoResizeColumns(1, 3);
    }
    spreadsheet.setActiveSheet(sheet);
    ui.alert("Contact list ready", rows.length + " unique senders from " + values.length + " emails.", ui.ButtonSet.OK);
  } catch (error) {
    ui.alert("Contact list not built", plainError(error), ui.ButtonSet.OK);
  }
}
