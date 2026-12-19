/**
 * GridUnfurl Sheet to Slides — https://gridunfurl.tomarprakhar8650.workers.dev/tools/sheet-to-slides
 * Fills a Google Slides template with each row of the Data sheet: one deck with a slide per row,
 * or one file (and optional PDF) per row, e.g. certificates, ID cards, speaker cards.
 * Runs inside your own Google account; nothing is sent to GridUnfurl.
 */

var DATA_SHEET = "Data";
var SETTINGS_SHEET = "Settings";
var HOW_TO_SHEET = "How to use";
var PDF_HEADER = "PDF link";
var MODE_DECK = "One deck, a slide per row";
var MODE_FILES = "One file per row";
var TIME_BUDGET_MS = 4.5 * 60 * 1000;
var SETTINGS_ROWS = [
  ["Template link", "", "Link to your Google Slides template. No template yet? Menu → Create a sample template."],
  ["Output", MODE_DECK, MODE_DECK + " (e.g. a speaker deck) or " + MODE_FILES + " (e.g. certificates)."],
  ["Also save PDFs", "No", "Yes or No. Only for " + MODE_FILES + "."],
  ["File name", "Certificate - {{Name}}", "Name for each file. Use {{Column}} to add a row's value. For one deck, this names the deck."],
  ["Output folder", "GridUnfurl Slides", "Folder in your Google Drive where new files are saved (created if missing)."],
];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("GridUnfurl Slides")
    .addItem("1. Set up sheets", "setUpSheets")
    .addItem("2. Create a sample template", "createSampleTemplate")
    .addItem("3. Check template", "checkTemplate")
    .addItem("4. Generate slides", "generateSlides")
    .addSeparator()
    .addItem("Start over (clear status)", "startOver")
    .addItem("How to use", "showHelp")
    .addToUi();
}

function setUpSheets() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  var data = spreadsheet.getSheetByName(DATA_SHEET) || spreadsheet.insertSheet(DATA_SHEET, 0);
  if (data.getLastRow() === 0) {
    data.getRange(1, 1, 3, 4).setValues([
      ["Name", "Designation", "Organisation", "Event"],
      ["Asha Rao", "Head of Data", "Sample Analytics Ltd", "Demo Day 2026"],
      ["Ravi Kumar", "Product Manager", "Demo Robotics Pvt Ltd", "Demo Day 2026"],
    ]);
    data.getRange(1, 1, 1, 4).setFontWeight("bold").setBackground("#dbeafe");
    data.setFrozenRows(1);
    data.autoResizeColumns(1, 4);
  }
  var settings = spreadsheet.getSheetByName(SETTINGS_SHEET) || spreadsheet.insertSheet(SETTINGS_SHEET);
  if (settings.getLastRow() === 0) {
    settings.getRange(1, 1, SETTINGS_ROWS.length, 3).setValues(SETTINGS_ROWS);
    settings.getRange(1, 1, SETTINGS_ROWS.length, 1).setFontWeight("bold");
    settings.getRange(1, 2, SETTINGS_ROWS.length, 1).setBackground("#eff6ff");
    settings.getRange(1, 3, SETTINGS_ROWS.length, 1).setFontColor("#64748b");
    settings.getRange(2, 2).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList([MODE_DECK, MODE_FILES], true).build());
    settings.getRange(3, 2).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(["Yes", "No"], true).build());
    settings.setColumnWidth(1, 160);
    settings.setColumnWidth(2, 320);
    settings.setColumnWidth(3, 560);
  }
  writeHowTo(spreadsheet);
  SpreadsheetApp.getUi().alert(
    "Sheets are ready",
    "1. Put one row per person or item in Data.\n2. Make a Google Slides template with {{Column}} placeholders, or use Create a sample template.\n3. Paste its link into Settings, then Check template and Generate slides.",
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

function writeHowTo(spreadsheet) {
  var rows = [
    ["How to use GridUnfurl Sheet to Slides"],
    [""],
    ["1. Data tab: one row per person or item. The first row holds the column names (Name, Designation…)."],
    ["2. Make a Google Slides template. Wherever a row's value should appear, type the column name in double curly brackets: {{Name}}, {{Organisation}}."],
    ["    Capital letters and extra spaces inside the brackets don't matter; the spelling must match a column. Fonts, colours, images and layout are kept."],
    ["    No template yet? Menu → Create a sample template makes one and fills in Settings for you."],
    ["3. Settings: paste the template's link, choose the Output and a File name such as Certificate - {{Name}}."],
    ["    One deck, a slide per row: every row gets a copy of the template's slides inside one presentation."],
    ["    One file per row: every row gets its own presentation (and a PDF if you choose), e.g. certificates."],
    ["4. Menu → Check template lists the placeholders found and any that don't match a column."],
    ["5. Menu → Generate slides. Each row is marked Done with a link. Run it again after adding rows; Done rows are skipped."],
    [""],
    ["Good to know"],
    ["• Your template is never changed; new files are saved in the Output folder in your Drive."],
    ["• Google limits each run to a few minutes. If it stops early, run Generate slides again to continue."],
    ["• Start over clears the Done marks so everything is generated again."],
  ];
  var sheet = spreadsheet.getSheetByName(HOW_TO_SHEET) || spreadsheet.insertSheet(HOW_TO_SHEET);
  sheet.clear();
  sheet.getRange(1, 1, rows.length, 1).setValues(rows).setWrap(true);
  sheet.setColumnWidth(1, 900);
  sheet.getRange(1, 1).setFontSize(14).setFontWeight("bold");
  sheet.getRange(13, 1).setFontWeight("bold").setBackground("#dbeafe");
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
  var templateId = presentationIdFrom(values[0]);
  if (!templateId) throw new Error("Settings B1 needs the link to your Google Slides template. No template yet? Menu → Create a sample template.");
  return {
    templateId: templateId,
    mode: String(values[1]).trim() === MODE_FILES ? MODE_FILES : MODE_DECK,
    pdf: /^y(es)?$/i.test(String(values[2]).trim()),
    fileName: String(values[3] || "").trim(),
    folderName: String(values[4] || "").trim() || "GridUnfurl Slides",
  };
}

function readData() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DATA_SHEET);
  if (!sheet || sheet.getLastRow() < 2) throw new Error("Add at least one row under the column names in the Data sheet.");
  var values = sheet.getDataRange().getValues();
  return { sheet: sheet, headers: values[0].map(String), rows: values.slice(1) };
}

function collectText(elements, out) {
  elements.forEach(function (element) {
    var type = element.getPageElementType();
    if (type === SlidesApp.PageElementType.SHAPE) {
      out.push(element.asShape().getText().asString());
    } else if (type === SlidesApp.PageElementType.TABLE) {
      var table = element.asTable();
      for (var r = 0; r < table.getNumRows(); r += 1) {
        for (var c = 0; c < table.getNumColumns(); c += 1) {
          try { out.push(table.getCell(r, c).getText().asString()); } catch (mergedCell) { /* merged cells have no own text */ }
        }
      }
    } else if (type === SlidesApp.PageElementType.GROUP) {
      collectText(element.asGroup().getChildren(), out);
    }
  });
  return out;
}

function openTemplate(templateId) {
  try {
    return SlidesApp.openById(templateId);
  } catch (error) {
    throw new Error("We couldn't open the template in Settings B1. Check the link and that this Google account can open it.");
  }
}

function templateTokens(presentation) {
  var texts = [];
  presentation.getSlides().forEach(function (slide) { collectText(slide.getPageElements(), texts); });
  return findPlaceholderTokens(texts);
}

function createSampleTemplate() {
  var ui = SpreadsheetApp.getUi();
  try {
    var settings = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS_SHEET);
    if (!settings) throw new Error("Run 'Set up sheets' first.");
    var deck = SlidesApp.create("GridUnfurl sample template");
    var slide = deck.getSlides()[0];
    slide.getPageElements().forEach(function (element) { element.remove(); });
    var width = deck.getPageWidth();
    var height = deck.getPageHeight();
    slide.insertShape(SlidesApp.ShapeType.RECTANGLE, 0, 0, 14, height).getFill().setSolidFill("#2563EB");
    var label = slide.insertTextBox("CERTIFICATE OF PARTICIPATION", 60, height * 0.18, width - 120, 30);
    label.getText().getTextStyle().setFontSize(14).setBold(true).setForegroundColor("#64748B");
    var name = slide.insertTextBox("{{Name}}", 60, height * 0.32, width - 120, 60);
    name.getText().getTextStyle().setFontSize(40).setBold(true).setForegroundColor("#0F172A");
    var role = slide.insertTextBox("{{Designation}}, {{Organisation}}", 60, height * 0.5, width - 120, 36);
    role.getText().getTextStyle().setFontSize(20).setForegroundColor("#2563EB");
    var event = slide.insertTextBox("for taking part in {{Event}}", 60, height * 0.64, width - 120, 30);
    event.getText().getTextStyle().setFontSize(16).setForegroundColor("#334155");
    deck.saveAndClose();
    settings.getRange(1, 2).setValue(deck.getUrl());
    ui.alert(
      "Sample template created",
      "A template called \"GridUnfurl sample template\" is now in your Drive and linked in Settings B1.\n\n" +
        "Open it from that link to change the design; keep the {{ }} placeholders that match your Data columns. Then use Check template.",
      ui.ButtonSet.OK
    );
  } catch (error) {
    ui.alert("Couldn't create the template", error.message, ui.ButtonSet.OK);
  }
}

function checkTemplate() {
  var ui = SpreadsheetApp.getUi();
  try {
    var settings = readSettings();
    var data = readData();
    var tokens = templateTokens(openTemplate(settings.templateId));
    if (tokens.length === 0) throw new Error("Your template has no {{ }} placeholders. Type a column name in double curly brackets, e.g. {{Name}}, where values should go.");
    var mapped = mapTokens(tokens, data.headers);
    if (mapped.error) throw new Error(mapped.error);
    var pending = rowsToProcess(data.headers, data.rows, false).length;
    ui.alert(
      "Template looks good",
      "Placeholders found: " + tokens.join(", ") + "\n\n" + pending + " rows are ready. Output: " + settings.mode + (settings.mode === MODE_FILES && settings.pdf ? " + PDFs" : "") + ".",
      ui.ButtonSet.OK
    );
  } catch (error) {
    ui.alert("Template needs a fix", error.message, ui.ButtonSet.OK);
  }
}

function ensureColumns(sheet, headers, names) {
  return names.map(function (name) {
    var column = findColumn(headers, name);
    if (column === -1) {
      column = headers.length;
      sheet.getRange(1, column + 1).setValue(name).setFontWeight("bold");
      headers.push(name);
    }
    return column + 1;
  });
}

function writeRow(sheet, rowNumber, columns, values) {
  values.forEach(function (value, index) { sheet.getRange(rowNumber, columns[index]).setValue(value); });
}

function outputFolder(name) {
  var folders = DriveApp.getRootFolder().getFoldersByName(name);
  return folders.hasNext() ? folders.next() : DriveApp.getRootFolder().createFolder(name);
}

function replaceIn(target, replacements) {
  replacements.forEach(function (pair) { target.replaceAllText(pair[0], pair[1], true); });
}

function generateSlides() {
  var ui = SpreadsheetApp.getUi();
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(5000)) {
    ui.alert("Already running", "Wait for the current run to finish.", ui.ButtonSet.OK);
    return;
  }
  try {
    var settings = readSettings();
    var data = readData();
    var template = openTemplate(settings.templateId);
    var tokens = templateTokens(template);
    if (tokens.length === 0) throw new Error("Your template has no {{ }} placeholders, so every slide would be identical. Add placeholders such as {{Name}}.");
    var mapped = mapTokens(tokens, data.headers);
    if (mapped.error) throw new Error(mapped.error);
    var pending = rowsToProcess(data.headers, data.rows, false);
    if (pending.length === 0) throw new Error("Every row is already Done. Add rows, or use Start over to generate everything again.");
    if (ui.alert("Generate slides", "Make " + (settings.mode === MODE_DECK ? "slides for " + pending.length + " rows in one deck" : pending.length + " files" + (settings.pdf ? " and PDFs" : "")) + "?", ui.ButtonSet.YES_NO) !== ui.Button.YES) return;

    var names = settings.mode === MODE_FILES && settings.pdf ? [STATUS_HEADER, LINK_HEADER, PDF_HEADER] : [STATUS_HEADER, LINK_HEADER];
    var columns = ensureColumns(data.sheet, data.headers, names);
    var folder = outputFolder(settings.folderName);
    var started = Date.now();
    var done = 0;
    var failed = 0;
    var stopped = false;
    var deckUrl = "";

    if (settings.mode === MODE_DECK) {
      var properties = PropertiesService.getDocumentProperties();
      var deckId = properties.getProperty("DECK_ID");
      var templateCount = Number(properties.getProperty("TEMPLATE_COUNT")) || 0;
      var deck = null;
      if (deckId) { try { deck = SlidesApp.openById(deckId); } catch (gone) { deck = null; } }
      if (!deck) {
        var copy = DriveApp.getFileById(settings.templateId).makeCopy(fileNameFrom(settings.fileName.replace(/\{\{[^{}]*\}\}/g, ""), [], [], "GridUnfurl slides"), folder);
        deck = SlidesApp.openById(copy.getId());
        templateCount = deck.getSlides().length;
        properties.setProperty("DECK_ID", deck.getId());
        properties.setProperty("TEMPLATE_COUNT", String(templateCount));
      }
      deckUrl = deck.getUrl();
      var templateSlides = deck.getSlides().slice(0, templateCount);
      for (var i = 0; i < pending.length; i += 1) {
        if (Date.now() - started > TIME_BUDGET_MS) { stopped = true; break; }
        var index = pending[i];
        var replacements = replacementsFor(mapped.map, data.rows[index]);
        templateSlides.forEach(function (slide) { replaceIn(deck.appendSlide(slide), replacements); });
        writeRow(data.sheet, index + 2, columns, ["Done", deckUrl]);
        done += 1;
      }
      if (!stopped) {
        templateSlides.forEach(function (slide) { slide.remove(); });
        properties.deleteProperty("DECK_ID");
        properties.deleteProperty("TEMPLATE_COUNT");
      }
      deck.saveAndClose();
    } else {
      var templateFile = DriveApp.getFileById(settings.templateId);
      for (var j = 0; j < pending.length; j += 1) {
        if (Date.now() - started > TIME_BUDGET_MS) { stopped = true; break; }
        var rowIndex = pending[j];
        var row = data.rows[rowIndex];
        try {
          var name = fileNameFrom(settings.fileName, data.headers, row, "Slides row " + (rowIndex + 2));
          var file = templateFile.makeCopy(name, folder);
          var presentation = SlidesApp.openById(file.getId());
          replaceIn(presentation, replacementsFor(mapped.map, row));
          presentation.saveAndClose();
          var values = ["Done", file.getUrl()];
          if (settings.pdf) values.push(folder.createFile(file.getAs("application/pdf")).setName(name + ".pdf").getUrl());
          writeRow(data.sheet, rowIndex + 2, columns, values);
          done += 1;
        } catch (error) {
          failed += 1;
          data.sheet.getRange(rowIndex + 2, columns[0]).setValue("Failed: " + String(error.message).slice(0, 120));
        }
      }
    }

    var remaining = pending.length - done - failed;
    var message = done + (settings.mode === MODE_DECK ? " rows added to the deck." : " files created in the \"" + settings.folderName + "\" folder.");
    if (failed) message += " " + failed + " failed (see " + STATUS_HEADER + ").";
    if (stopped) message += " Google's time limit was reached; " + remaining + " rows are waiting. Run Generate slides again to continue" + (settings.mode === MODE_DECK ? " (the deck isn't finished until then)." : ".");
    if (deckUrl && !stopped) message += "\n\nYour deck: " + deckUrl;
    ui.alert("Slides generated", message, ui.ButtonSet.OK);
  } catch (error) {
    ui.alert("Slides not generated", error.message, ui.ButtonSet.OK);
  } finally {
    lock.releaseLock();
  }
}

function startOver() {
  var ui = SpreadsheetApp.getUi();
  if (ui.alert("Start over", "Clear the Done marks and links so every row is generated again? Files already made stay in your Drive.", ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  PropertiesService.getDocumentProperties().deleteProperty("DECK_ID");
  PropertiesService.getDocumentProperties().deleteProperty("TEMPLATE_COUNT");
  var data = readData();
  [STATUS_HEADER, LINK_HEADER, PDF_HEADER].forEach(function (name) {
    var column = findColumn(data.headers, name);
    if (column !== -1 && data.rows.length) data.sheet.getRange(2, column + 1, data.rows.length, 1).clearContent();
  });
  ui.alert("Cleared", "Every row will be generated on the next run.", ui.ButtonSet.OK);
}
