var REQUEST_HEADERS = [
  "Timestamp (IST)",
  "Request ID",
  "Name",
  "Email",
  "What they do by hand",
  "Tools",
  "Frequency",
  "Sample link",
  "Country",
  "Source page",
  "Status",
  "Notes",
];
var REQUEST_TOOL_OPTIONS = ["Excel", "Google Sheets", "Gmail", "PowerPoint", "Other"];
var REQUEST_FREQUENCIES = ["Daily", "Weekly", "Monthly", "One-off"];
var REQUEST_EMAIL_PATTERN = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i;
var REQUEST_IPV4_PART = "(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";
var REQUEST_URL_PATTERN = new RegExp(
  "^https?:\\/\\/(?:localhost|\\[" + "[0-9a-f:]+\\]|" + REQUEST_IPV4_PART + "(?:\\." + REQUEST_IPV4_PART + "){3}|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+[a-z]{2,})(?::\\d{1,5})?(?:[/?#][^\\s]*)?$",
  "i"
);
var REQUEST_SOURCE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function doGet() {
  return jsonResponse({ ok: true, service: "request-intake" });
}

function configureRequestIntake() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error("Open this script from its bound spreadsheet before configuring it.");
  PropertiesService.getScriptProperties().setProperty("SPREADSHEET_ID", spreadsheet.getId());
}

function doPost(e) {
  var input;
  try {
    if (!e || !e.postData || typeof e.postData.contents !== "string") {
      return jsonResponse({ ok: false, error: "We couldn't read this request. Check the form and try again." });
    }
    input = prepareRequest(JSON.parse(e.postData.contents));
  } catch (error) {
    return jsonResponse({ ok: false, error: "We couldn't read this request. Check the form and try again." });
  }

  var validationError = validateRequest(input);
  if (validationError) return jsonResponse({ ok: false, error: validationError });

  var lock = LockService.getScriptLock();
  var hasLock = false;
  var saved = false;
  var requestId = "";
  try {
    lock.waitLock(10000);
    hasLock = true;

    if (!consumeRateLimit(input.email, Date.now())) {
      return jsonResponse({ ok: false, error: "You’ve reached the limit of 3 requests per email per hour. Please try again later." });
    }

    requestId = nextRequestId();
    var spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
    if (!spreadsheetId) throw new Error("Run configureRequestIntake from the bound spreadsheet first.");
    var spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    var sheet = getRequestsSheet(spreadsheet);
    var timestamp = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");
    var sourcePage = input.source ? "/tools/" + input.source : "/request";
    var row = [
      timestamp,
      requestId,
      input.name,
      input.email,
      input.task,
      input.tools.join(", "),
      input.frequency,
      input.sampleLink,
      input.country,
      sourcePage,
      "New",
      "",
    ].map(protectFormula);

    sheet.appendRow(row);
    saved = true;

    try {
      sendNotification(spreadsheet, requestId, timestamp, input, sourcePage);
    } catch (mailError) {
      console.error("Request saved but notification email failed.", mailError);
      return jsonResponse({ ok: true, id: requestId });
    }

    return jsonResponse({ ok: true, id: requestId });
  } catch (error) {
    console.error("Request intake failed.", error);
    var message = saved
      ? "Your request was saved as " + requestId + ", but we couldn't finish processing it. Please email gridunfurl@gmail.com if you need help."
      : "We couldn't save your request right now. Please try again or email gridunfurl@gmail.com.";
    return jsonResponse({ ok: false, error: message });
  } finally {
    if (hasLock) lock.releaseLock();
  }
}

function prepareRequest(value) {
  var data = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return {
    name: asText(data.name).trim(),
    email: asText(data.email).trim(),
    task: asText(data.task).trim(),
    tools: Array.isArray(data.tools) ? data.tools : [],
    frequency: asText(data.frequency),
    sampleLink: asText(data.sampleLink).trim(),
    country: asText(data.country).trim(),
    website: data.website === undefined || data.website === null ? "" : String(data.website),
    elapsedMs: typeof data.elapsedMs === "number" ? data.elapsedMs : Number(data.elapsedMs),
    source: asText(data.source),
  };
}

function validateRequest(data) {
  if (data.website.trim()) return "We couldn't submit this request. Please email us instead.";
  if (!isFinite(data.elapsedMs) || data.elapsedMs < 3000) return "Please wait a moment before submitting your request.";
  if (!data.name) return "Enter your name.";
  if (data.name.length > 100) return "Name must be 100 characters or fewer.";
  if (!data.email) return "Enter your email address.";
  if (!REQUEST_EMAIL_PATTERN.test(data.email)) return "Enter a valid email address.";
  if (data.task.length < 20) return "Describe the task in at least 20 characters.";
  if (data.task.length > 2000) return "Keep the description to 2,000 characters or fewer.";
  if (!data.tools.length || data.tools.some(function (tool) { return REQUEST_TOOL_OPTIONS.indexOf(tool) === -1; })) {
    return "Choose at least one tool involved.";
  }
  if (REQUEST_FREQUENCIES.indexOf(data.frequency) === -1) return "Choose how often you do this task.";
  if (data.sampleLink.length > 500) return "Sample link must be 500 characters or fewer.";
  if (data.sampleLink && !REQUEST_URL_PATTERN.test(data.sampleLink)) {
    return "Enter a valid link starting with http:// or https://.";
  }
  if (data.country.length > 60) return "Country must be 60 characters or fewer.";
  if (data.source && !REQUEST_SOURCE_PATTERN.test(data.source)) {
    return "We couldn't read the page this request came from.";
  }
  return "";
}

function consumeRateLimit(email, now) {
  var cache = CacheService.getScriptCache();
  var key = "request-hour-" + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, email.toLowerCase(), Utilities.Charset.UTF_8)
  ).replace(/=+$/g, "");
  var raw = cache.get(key);
  var timestamps = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(timestamps)) timestamps = [];
  timestamps = timestamps.filter(function (timestamp) {
    return typeof timestamp === "number" && now - timestamp < 60 * 60 * 1000;
  });
  if (timestamps.length >= 3) return false;
  timestamps.push(now);
  cache.put(key, JSON.stringify(timestamps), 60 * 60);
  return true;
}

function nextRequestId() {
  var properties = PropertiesService.getScriptProperties();
  var current = Number(properties.getProperty("REQUEST_COUNTER") || "0");
  if (!isFinite(current) || current < 0 || Math.floor(current) !== current) {
    throw new Error("The request counter is invalid.");
  }
  var next = current + 1;
  properties.setProperty("REQUEST_COUNTER", String(next));
  var digits = String(next);
  while (digits.length < 4) digits = "0" + digits;
  return "GU-" + digits;
}

function getRequestsSheet(spreadsheet) {
  var sheet = spreadsheet.getSheetByName("Requests");
  if (!sheet) sheet = spreadsheet.insertSheet("Requests");
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(REQUEST_HEADERS);
  } else {
    var headerRange = sheet.getRange(1, 1, 1, REQUEST_HEADERS.length);
    var headers = headerRange.getValues()[0];
    if (headers.every(function (header) { return header === ""; })) {
      headerRange.setValues([REQUEST_HEADERS]);
    }
  }
  return sheet;
}

function sendNotification(spreadsheet, requestId, timestamp, input, sourcePage) {
  var properties = PropertiesService.getScriptProperties();
  var recipient = properties.getProperty("NOTIFY_EMAIL") || Session.getEffectiveUser().getEmail();
  if (!recipient) throw new Error("Set NOTIFY_EMAIL or deploy the web app as the script owner.");

  var fields = [
    ["Timestamp (IST)", timestamp],
    ["Request ID", requestId],
    ["Name", input.name],
    ["Email", input.email],
    ["What they do by hand", input.task],
    ["Tools", input.tools.join(", ")],
    ["Frequency", input.frequency],
    ["Sample link", input.sampleLink],
    ["Country", input.country],
    ["Source page", sourcePage],
    ["Status", "New"],
    ["Notes", ""],
  ];
  var tableRows = fields.map(function (field) {
    return "<tr><th align=\"left\" style=\"padding:8px;border:1px solid #dbe2ea;background:#f8fafc\">" +
      htmlEscape(field[0]) + "</th><td style=\"padding:8px;border:1px solid #dbe2ea\">" +
      htmlEscape(field[1]) + "</td></tr>";
  }).join("");
  var sheetUrl = spreadsheet.getUrl();
  var taskPreview = input.task.slice(0, 50).replace(/[\r\n]+/g, " ");
  MailApp.sendEmail({
    to: recipient,
    subject: "New request " + requestId + ": " + taskPreview,
    htmlBody: "<p>A new automation request was received.</p><table style=\"border-collapse:collapse\">" +
      tableRows + "</table><p><a href=\"" + htmlEscape(sheetUrl) + "\">Open the Requests sheet</a></p>",
  });
}

function protectFormula(value) {
  var text = String(value);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function htmlEscape(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function asText(value) {
  return typeof value === "string" ? value : "";
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
