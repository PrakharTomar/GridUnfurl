/**
 * GridUnfurl HTML Mail Merge — https://gridunfurl.tomarprakhar8650.workers.dev/tools/html-mail-merge
 * Sends a personalised copy of one of your Gmail drafts to every row of the Recipients sheet.
 * Everything runs inside your own Google account; nothing is sent to GridUnfurl.
 */

var RECIPIENTS_SHEET = "Recipients";
var SETTINGS_SHEET = "Settings";
var HOW_TO_SHEET = "How to use";
var SETTINGS_ROWS = [
  ["Gmail draft subject", "", "Paste the subject of your Gmail draft exactly, placeholders included, e.g. Invitation for {{First name}} – Demo Day"],
  ["Sender name (optional)", "", "The name people see. Leave blank to use your Google account name."],
  ["Reply-to (optional)", "", "Replies go here instead of your address."],
];
var TIME_BUDGET_MS = 4.5 * 60 * 1000;

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("GridUnfurl Mail Merge")
    .addItem("1. Set up sheets", "setUpSheets")
    .addItem("2. Create an example draft", "createExampleDraft")
    .addItem("3. Preview", "previewMerge")
    .addItem("4. Send a test to me", "sendTestToMe")
    .addItem("5. Send emails", "sendEmails")
    .addSeparator()
    .addItem("How to use", "showHelp")
    .addToUi();
}

function setUpSheets() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  var recipients = spreadsheet.getSheetByName(RECIPIENTS_SHEET) || spreadsheet.insertSheet(RECIPIENTS_SHEET, 0);
  if (recipients.getLastRow() === 0) {
    recipients.getRange(1, 1, 3, 5).setValues([
      ["Email", "First name", "Company", "Cc", MERGE_STATUS_HEADER],
      ["you+test1@example.com", "Asha", "Sample Co", "", ""],
      ["you+test2@example.com", "Ravi", "Demo Ltd", "", ""],
    ]);
    recipients.getRange(1, 1, 1, 5).setFontWeight("bold").setBackground("#dbeafe");
    recipients.setFrozenRows(1);
    recipients.autoResizeColumns(1, 5);
  }
  var settings = spreadsheet.getSheetByName(SETTINGS_SHEET) || spreadsheet.insertSheet(SETTINGS_SHEET);
  if (settings.getLastRow() === 0) {
    settings.getRange(1, 1, SETTINGS_ROWS.length, 3).setValues(SETTINGS_ROWS);
    settings.getRange(1, 1, SETTINGS_ROWS.length, 1).setFontWeight("bold");
    settings.getRange(1, 3, SETTINGS_ROWS.length, 1).setFontColor("#64748b");
    settings.setColumnWidth(1, 200);
    settings.setColumnWidth(2, 320);
  }
  writeHowTo(spreadsheet);
  SpreadsheetApp.getUi().alert(
    "Sheets are ready",
    "1. Put one person per row in Recipients (keep the Email column).\n" +
      "2. Write your email as a Gmail draft. Type {{First name}} (any column header in double curly brackets) wherever that person's value should appear.\n" +
      "   Not sure how? Use the menu: Create an example draft.\n" +
      "3. Paste the draft's subject into Settings, then use Preview.\n\n" +
      "The How to use tab has a full example.",
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

function writeHowTo(spreadsheet) {
  var sheet = spreadsheet.getSheetByName(HOW_TO_SHEET) || spreadsheet.insertSheet(HOW_TO_SHEET);
  sheet.clear();
  sheet.getRange(1, 1, HOW_TO_ROWS.length, 1).setValues(HOW_TO_ROWS).setWrap(true).setVerticalAlignment("top");
  sheet.setColumnWidth(1, 900);
  sheet.getRange(1, 1).setFontSize(14).setFontWeight("bold");
  [10, 16].forEach(function (row) { sheet.getRange(row, 1).setFontWeight("bold").setBackground("#dbeafe"); });
  return sheet;
}

function createExampleDraft() {
  var ui = SpreadsheetApp.getUi();
  try {
    var settings = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS_SHEET);
    if (!settings) throw new Error("Run 'Set up sheets' first.");
    GmailApp.createDraft("", EXAMPLE_SUBJECT, EXAMPLE_TEXT, { htmlBody: exampleHtml() });
    settings.getRange(1, 2).setValue(EXAMPLE_SUBJECT);
    ui.alert(
      "Example draft created",
      "Open Gmail → Drafts to see \"" + EXAMPLE_SUBJECT + "\".\n\n" +
        "Edit the text however you like; keep the {{ }} placeholders that match your column headers. " +
        "If you change the subject, paste the new subject into Settings B1.\n\nThen use Preview.",
      ui.ButtonSet.OK
    );
  } catch (error) {
    ui.alert("Couldn't create the draft", error.message, ui.ButtonSet.OK);
  }
}

function readSettings() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS_SHEET);
  if (!sheet) throw new Error("Run 'Set up sheets' first.");
  var values = sheet.getRange(1, 1, SETTINGS_ROWS.length, 2).getValues();
  var subject = String(values[0][1] || "").trim();
  if (!subject) throw new Error("Settings B1 is empty. Paste the subject of your Gmail draft there, or use the menu: Create an example draft.");
  return { draftSubject: subject, senderName: String(values[1][1] || "").trim(), replyTo: String(values[2][1] || "").trim() };
}

function readRecipients() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RECIPIENTS_SHEET);
  if (!sheet || sheet.getLastRow() < 2) throw new Error("Add at least one person to the Recipients sheet.");
  var values = sheet.getDataRange().getValues();
  return { sheet: sheet, headers: values[0].map(String), rows: values.slice(1) };
}

/** Finds the Gmail draft whose subject matches exactly, and loads its HTML, text, attachments and inline images. */
function loadDraft(subject) {
  var drafts = GmailApp.getDrafts().filter(function (draft) {
    return draft.getMessage().getSubject().trim() === subject;
  });
  if (drafts.length === 0) throw new Error("No Gmail draft has the subject \"" + subject + "\". In Gmail, open Drafts and copy the subject exactly (placeholders included) into Settings B1. The email must be saved as a draft, not sent.");
  if (drafts.length > 1) throw new Error("Two or more drafts have the subject \"" + subject + "\". Give your template draft a unique subject.");
  var message = drafts[0].getMessage();
  var inline = message.getAttachments({ includeInlineImages: true, includeAttachments: false });
  var files = message.getAttachments({ includeInlineImages: false });
  var body = message.getBody();
  var inlineImages = {};
  var counter = 0;
  body = body.replace(/<img([^>]*?)src="cid:[^"]*"([^>]*)>/gi, function (tag) {
    var alt = (/alt="([^"]*)"/i.exec(tag) || [])[1];
    var image = inline.filter(function (item) { return item.getName() === alt; })[0] || inline[counter];
    if (!image) return tag;
    counter += 1;
    var key = "img" + counter;
    inlineImages[key] = image.copyBlob();
    return tag.replace(/src="cid:[^"]*"/i, 'src="cid:' + key + '"');
  });
  return { subject: message.getSubject(), html: body, text: message.getPlainBody(), attachments: files.map(function (file) { return file.copyBlob(); }), inlineImages: inlineImages };
}

function buildPlan() {
  var settings = readSettings();
  var draft = loadDraft(settings.draftSubject);
  var data = readRecipients();
  var plan = planMerge(data.headers, data.rows, [draft.subject, draft.html]);
  if (plan.error) throw new Error(plan.error);
  return { settings: settings, draft: draft, data: data, plan: plan };
}

function recipientCount(row) {
  return 1 + row.cc.length + row.bcc.length;
}

function previewMerge() {
  var ui = SpreadsheetApp.getUi();
  try {
    var built = buildPlan();
    var summary = summarisePlan(built.plan);
    var first = built.plan.rows.filter(function (row) { return row.action === "send"; })[0];
    var quota = MailApp.getRemainingDailyQuota();
    var reasons = Object.keys(summary.reasons).map(function (reason) { return "<li>" + escapeHtml(reason) + ": " + summary.reasons[reason] + "</li>"; }).join("");
    var sample = first
      ? "<p><b>To:</b> " + escapeHtml(first.to) + "<br><b>Subject:</b> " + escapeHtml(fillTemplate(built.draft.subject, built.data.headers, built.data.rows[first.index], false)) + "</p>" +
        '<div style="border:1px solid #e2e8f0;border-radius:8px;padding:12px;max-height:260px;overflow:auto">' + fillTemplate(built.draft.html, built.data.headers, built.data.rows[first.index], true) + "</div>"
      : "<p>No rows are ready to send.</p>";
    var html =
      '<div style="font-family:Arial,sans-serif;font-size:13px;color:#0f172a">' +
      "<p><b>" + summary.send + "</b> ready to send · <b>" + summary.skipped + "</b> skipped · Gmail lets you send to <b>" + quota + "</b> more recipients today.</p>" +
      (reasons ? "<ul>" + reasons + "</ul>" : "") +
      "<p style='color:#64748b'>First email:</p>" + sample + "</div>";
    ui.showModalDialog(HtmlService.createHtmlOutput(html).setWidth(560).setHeight(480), "Mail merge preview");
  } catch (error) {
    ui.alert("Can't preview yet", error.message, ui.ButtonSet.OK);
  }
}

function sendOne(built, row, to) {
  var values = built.data.rows[row.index];
  var options = {
    htmlBody: fillTemplate(built.draft.html, built.data.headers, values, true),
    attachments: built.draft.attachments,
    inlineImages: built.draft.inlineImages,
  };
  if (built.settings.senderName) options.name = built.settings.senderName;
  if (built.settings.replyTo) options.replyTo = built.settings.replyTo;
  if (to === row.to) {
    if (row.cc.length) options.cc = row.cc.join(",");
    if (row.bcc.length) options.bcc = row.bcc.join(",");
  }
  GmailApp.sendEmail(
    to,
    fillTemplate(built.draft.subject, built.data.headers, values, false),
    fillTemplate(built.draft.text, built.data.headers, values, false),
    options
  );
}

function sendTestToMe() {
  var ui = SpreadsheetApp.getUi();
  try {
    var built = buildPlan();
    var first = built.plan.rows.filter(function (row) { return row.action === "send"; })[0];
    if (!first) throw new Error("No rows are ready to send, so there is nothing to test with.");
    var me = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail();
    sendOne(built, first, me);
    ui.alert("Test sent", "We sent the first row's email to " + me + " (without its Cc/Bcc). Check your inbox.", ui.ButtonSet.OK);
  } catch (error) {
    ui.alert("Test not sent", error.message, ui.ButtonSet.OK);
  }
}

function ensureStatusColumns(sheet, headers) {
  var statusColumn = findColumn(headers, [normaliseHeader(MERGE_STATUS_HEADER)]);
  if (statusColumn === -1) {
    statusColumn = headers.length;
    sheet.getRange(1, statusColumn + 1).setValue(MERGE_STATUS_HEADER).setFontWeight("bold");
    headers.push(MERGE_STATUS_HEADER);
  }
  var sentAtColumn = findColumn(headers, [normaliseHeader(SENT_AT_HEADER)]);
  if (sentAtColumn === -1) {
    sentAtColumn = headers.length;
    sheet.getRange(1, sentAtColumn + 1).setValue(SENT_AT_HEADER).setFontWeight("bold");
    headers.push(SENT_AT_HEADER);
  }
  return { status: statusColumn + 1, sentAt: sentAtColumn + 1 };
}

function sendEmails() {
  var ui = SpreadsheetApp.getUi();
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(5000)) {
    ui.alert("A send is already running", "Wait for it to finish, then try again.", ui.ButtonSet.OK);
    return;
  }
  try {
    var built = buildPlan();
    var toSend = built.plan.rows.filter(function (row) { return row.action === "send"; });
    if (toSend.length === 0) throw new Error("No rows are ready to send. Rows marked Sent are skipped.");
    var quota = MailApp.getRemainingDailyQuota();
    var needed = toSend.reduce(function (total, row) { return total + recipientCount(row); }, 0);
    var message = "Send " + toSend.length + " emails (" + needed + " recipients incl. Cc/Bcc)?\n\nGmail lets you send to " + quota + " more recipients today.";
    if (needed > quota) message += " Only the first rows that fit will be sent today; run Send emails again tomorrow for the rest.";
    if (ui.alert("Send emails", message, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;

    var columns = ensureStatusColumns(built.data.sheet, built.data.headers);
    var started = Date.now();
    var sent = 0;
    var failed = 0;
    var stoppedFor = "";
    for (var i = 0; i < toSend.length; i += 1) {
      var row = toSend[i];
      var sheetRow = row.index + 2;
      if (Date.now() - started > TIME_BUDGET_MS) { stoppedFor = "time"; break; }
      if (recipientCount(row) > quota) { stoppedFor = "quota"; break; }
      try {
        sendOne(built, row, row.to);
        quota -= recipientCount(row);
        sent += 1;
        built.data.sheet.getRange(sheetRow, columns.status).setValue("Sent");
        built.data.sheet.getRange(sheetRow, columns.sentAt).setValue(new Date());
      } catch (error) {
        failed += 1;
        built.data.sheet.getRange(sheetRow, columns.status).setValue("Failed: " + String(error.message).slice(0, 120));
      }
      if (sent % 20 === 0) SpreadsheetApp.flush();
    }
    built.plan.rows.forEach(function (row) {
      if (row.action === "skip" && row.reason !== "Blank row" && row.reason !== "Already sent") {
        built.data.sheet.getRange(row.index + 2, columns.status).setValue("Skipped: " + row.reason);
      }
    });
    var remaining = toSend.length - sent - failed;
    var result = sent + " sent" + (failed ? ", " + failed + " failed (see Merge status)" : "") + ".";
    if (stoppedFor === "time") result += " Google limits one run to a few minutes, so " + remaining + " are still waiting. Run Send emails again to continue.";
    if (stoppedFor === "quota") result += " Today's Gmail limit is reached; " + remaining + " are still waiting. Run Send emails again tomorrow.";
    ui.alert("Mail merge finished", result, ui.ButtonSet.OK);
  } catch (error) {
    ui.alert("Emails not sent", error.message, ui.ButtonSet.OK);
  } finally {
    lock.releaseLock();
  }
}

function showHelp() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  spreadsheet.setActiveSheet(writeHowTo(spreadsheet));
}
