/**
 * GridUnfurl Sheet to Slides — pure helpers (no Google services), unit-tested outside Apps Script.
 */

var STATUS_HEADER = "Slides status";
var LINK_HEADER = "Slides link";

function normaliseHeader(value) {
  return String(value == null ? "" : value).replace(/\s+/g, " ").trim().toLowerCase();
}

function findColumn(headers, name) {
  var key = normaliseHeader(name);
  for (var i = 0; i < headers.length; i += 1) if (normaliseHeader(headers[i]) === key) return i;
  return -1;
}

/** Exact placeholder strings as written in the template, e.g. ["{{Name}}", "{{ designation }}"]. */
function findPlaceholderTokens(texts) {
  var seen = {};
  var tokens = [];
  texts.forEach(function (text) {
    String(text || "").replace(/\{\{\s*[^{}]+?\s*\}\}/g, function (token) {
      if (!seen[token]) { seen[token] = true; tokens.push(token); }
      return token;
    });
  });
  return tokens;
}

function tokenName(token) {
  return token.replace(/^\{\{\s*|\s*\}\}$/g, "");
}

function displayValue(value) {
  if (value == null) return "";
  if (Object.prototype.toString.call(value) === "[object Date]" && !isNaN(value.getTime())) {
    return value.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][value.getMonth()] + " " + value.getFullYear();
  }
  if (typeof value === "number" && !Number.isInteger(value)) return String(Math.round(value * 100) / 100);
  return String(value);
}

/** Maps every template token to its column index. Returns { map } or { error } naming tokens with no column. */
function mapTokens(tokens, headers) {
  var map = {};
  var missing = [];
  tokens.forEach(function (token) {
    var column = findColumn(headers, tokenName(token));
    if (column === -1) missing.push(token); else map[token] = column;
  });
  if (missing.length) {
    return { error: "Your template uses " + missing.join(", ") + " but the Data sheet has no column with that name. Fix the spelling or add the column." };
  }
  return { map: map };
}

/** [[token, value], ...] for one row, ready for replaceAllText. */
function replacementsFor(map, row) {
  return Object.keys(map).map(function (token) { return [token, displayValue(row[map[token]])]; });
}

/** Fills {{Column}} in a file-name pattern and removes characters Drive or PDFs dislike. */
function fileNameFrom(pattern, headers, row, fallback) {
  var name = String(pattern || "").replace(/\{\{\s*([^{}]+?)\s*\}\}/g, function (match, header) {
    var column = findColumn(headers, header);
    return column === -1 ? "" : displayValue(row[column]);
  });
  name = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  return name || fallback;
}

/** "https://docs.google.com/presentation/d/<id>/edit" or a bare ID → ID, else "". */
function presentationIdFrom(value) {
  var text = String(value || "").trim();
  var match = /\/presentation\/d\/([a-zA-Z0-9_-]{20,})/.exec(text);
  if (match) return match[1];
  return /^[a-zA-Z0-9_-]{20,}$/.test(text) ? text : "";
}

/** Which rows to process: skips blank rows and rows already Done (unless redo). Returns 0-based data indexes. */
function rowsToProcess(headers, rows, redo) {
  var statusColumn = findColumn(headers, STATUS_HEADER);
  var indexes = [];
  rows.forEach(function (row, index) {
    var blank = row.every(function (cell, column) {
      return column === statusColumn || String(cell == null ? "" : cell).trim() === "";
    });
    if (blank) return;
    if (!redo && statusColumn !== -1 && /^done\b/i.test(String(row[statusColumn] || ""))) return;
    indexes.push(index);
  });
  return indexes;
}
