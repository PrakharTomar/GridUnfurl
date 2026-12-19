/**
 * GridUnfurl HTML Mail Merge — pure helpers.
 * Nothing in this file calls a Google service, so it can be unit-tested outside Apps Script.
 */

var MERGE_STATUS_HEADER = "Merge status";
var SENT_AT_HEADER = "Sent at";
var EMAIL_HEADERS = ["email", "email address", "e-mail", "email id", "mail"];
var EMAIL_PATTERN = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]{2,}$/;

function normaliseHeader(value) {
  return String(value == null ? "" : value).replace(/\s+/g, " ").trim().toLowerCase();
}

function findColumn(headers, names) {
  for (var i = 0; i < headers.length; i += 1) {
    if (names.indexOf(normaliseHeader(headers[i])) !== -1) return i;
  }
  return -1;
}

/** Returns the distinct placeholder names used as {{Name}} in the given texts. */
function findPlaceholders(texts) {
  var seen = {};
  var names = [];
  texts.forEach(function (text) {
    String(text || "").replace(/\{\{\s*([^{}]+?)\s*\}\}/g, function (_match, name) {
      var key = normaliseHeader(name);
      if (!seen[key]) {
        seen[key] = true;
        names.push(name.trim());
      }
      return "";
    });
  });
  return names;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function displayValue(value) {
  if (value == null) return "";
  if (Object.prototype.toString.call(value) === "[object Date]") {
    return value.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][value.getMonth()] + " " + value.getFullYear();
  }
  return String(value);
}

/**
 * Replaces {{Column}} with the row's value (header match ignores case and spacing).
 * In HTML mode values are escaped and line breaks become <br>.
 */
function fillTemplate(text, headers, row, html) {
  return String(text || "").replace(/\{\{\s*([^{}]+?)\s*\}\}/g, function (match, name) {
    var key = normaliseHeader(name);
    for (var i = 0; i < headers.length; i += 1) {
      if (normaliseHeader(headers[i]) === key) {
        var value = displayValue(row[i]);
        return html ? escapeHtml(value).replace(/\r?\n/g, "<br>") : value;
      }
    }
    return match;
  });
}

function splitAddresses(value) {
  return String(value == null ? "" : value)
    .split(/[,;\s]+/)
    .map(function (part) { return part.trim(); })
    .filter(function (part) { return part !== ""; });
}

function isValidEmail(value) {
  return EMAIL_PATTERN.test(String(value || "").trim());
}

/**
 * Decides what happens to every data row.
 * Returns { error } for problems that stop the whole merge, otherwise
 * { emailColumn, ccColumn, bccColumn, statusColumn, rows: [{ index, action, reason, to, cc, bcc }] }.
 * action is "send" or "skip". index is 0-based within the data rows.
 */
function planMerge(headers, rows, templateTexts) {
  var emailColumn = findColumn(headers, EMAIL_HEADERS);
  if (emailColumn === -1) {
    return { error: "Add a column called Email to the Recipients sheet." };
  }
  var known = {};
  headers.forEach(function (header) { known[normaliseHeader(header)] = true; });
  var missing = findPlaceholders(templateTexts).filter(function (name) { return !known[normaliseHeader(name)]; });
  if (missing.length) {
    return {
      error: "Your draft uses " + missing.map(function (name) { return "{{" + name + "}}"; }).join(", ") +
        " but the Recipients sheet has no column with that name. Fix the spelling or add the column.",
    };
  }
  var ccColumn = findColumn(headers, ["cc"]);
  var bccColumn = findColumn(headers, ["bcc"]);
  var statusColumn = findColumn(headers, [normaliseHeader(MERGE_STATUS_HEADER)]);
  var seen = {};
  var plan = rows.map(function (row, index) {
    var blank = row.every(function (cell) { return String(cell == null ? "" : cell).trim() === ""; });
    var to = String(row[emailColumn] == null ? "" : row[emailColumn]).trim();
    var status = statusColumn === -1 ? "" : String(row[statusColumn] || "");
    var cc = ccColumn === -1 ? [] : splitAddresses(row[ccColumn]);
    var bcc = bccColumn === -1 ? [] : splitAddresses(row[bccColumn]);
    var skip = function (reason) { return { index: index, action: "skip", reason: reason, to: to, cc: cc, bcc: bcc }; };
    if (blank) return skip("Blank row");
    if (/^sent\b/i.test(status)) return skip("Already sent");
    if (!to) return skip("No email address");
    if (!isValidEmail(to)) return skip("Invalid email address");
    var badCopy = cc.concat(bcc).filter(function (address) { return !isValidEmail(address); });
    if (badCopy.length) return skip("Invalid Cc/Bcc address: " + badCopy[0]);
    var key = to.toLowerCase();
    if (seen[key]) return skip("Duplicate of sheet row " + seen[key]);
    seen[key] = index + 2;
    return { index: index, action: "send", reason: "", to: to, cc: cc, bcc: bcc };
  });
  return { emailColumn: emailColumn, ccColumn: ccColumn, bccColumn: bccColumn, statusColumn: statusColumn, rows: plan };
}

function summarisePlan(plan) {
  var summary = { send: 0, skipped: 0, reasons: {} };
  plan.rows.forEach(function (row) {
    if (row.action === "send") {
      summary.send += 1;
    } else if (row.reason !== "Blank row") {
      summary.skipped += 1;
      var reason = row.reason.indexOf("Invalid Cc/Bcc") === 0 ? "Invalid Cc/Bcc address" : row.reason.indexOf("Duplicate") === 0 ? "Duplicate email" : row.reason;
      summary.reasons[reason] = (summary.reasons[reason] || 0) + 1;
    }
  });
  return summary;
}
