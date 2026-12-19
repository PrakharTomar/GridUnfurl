/**
 * GridUnfurl Gmail to Sheet — pure helpers (no Google services), unit-tested outside Apps Script.
 */

var EMAIL_COLUMNS = ["Date", "From name", "From email", "To", "Cc", "Subject", "Body (start)", "Attachments", "Labels", "Link", "Message ID"];
var CONTACT_COLUMNS = ["Name", "Email", "Emails received", "First email", "Last email", "Last subject"];

function trimText(value) {
  return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
}

/** Prefixes values that a spreadsheet would treat as a formula. */
function safeCell(value) {
  if (typeof value !== "string") return value;
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

/** "Asha Rao <asha@x.co>" → { name: "Asha Rao", email: "asha@x.co" } */
function parseAddress(raw) {
  var text = trimText(raw);
  var angled = /^(.*?)<\s*([^<>\s]+@[^<>\s]+)\s*>$/.exec(text);
  if (angled) {
    return { name: trimText(angled[1]).replace(/^"(.*)"$/, "$1").trim(), email: angled[2].toLowerCase() };
  }
  var bare = /([^\s<>,;"]+@[^\s<>,;"]+)/.exec(text);
  return { name: "", email: bare ? bare[1].toLowerCase() : "" };
}

/** Splits a header such as `"Rao, Asha" <a@x.co>, b@y.co` into addresses, respecting quotes. */
function splitAddressList(raw) {
  var parts = [];
  var current = "";
  var quoted = false;
  var angled = false;
  String(raw || "").split("").forEach(function (character) {
    if (character === '"') quoted = !quoted;
    if (character === "<") angled = true;
    if (character === ">") angled = false;
    if ((character === "," || character === ";") && !quoted && !angled) {
      parts.push(current);
      current = "";
    } else {
      current += character;
    }
  });
  parts.push(current);
  return parts.map(parseAddress).filter(function (address) { return address.email; });
}

function formatDate(date) {
  var pad = function (number) { return number < 10 ? "0" + number : String(number); };
  return date.getFullYear() + "/" + pad(date.getMonth() + 1) + "/" + pad(date.getDate());
}

function isDate(value) {
  return Object.prototype.toString.call(value) === "[object Date]" && !isNaN(value.getTime());
}

function quoteTerm(value) {
  var text = trimText(value);
  return /\s/.test(text) ? '"' + text.replace(/"/g, "") + '"' : text;
}

/**
 * Builds a Gmail search from friendly fields:
 * { from, to, subject, words, label, after, before, hasAttachment, advanced }.
 * "advanced" (raw Gmail search) is added as-is. Returns "" when nothing is set.
 */
function buildGmailQuery(fields) {
  var terms = [];
  if (trimText(fields.from)) terms.push("from:" + quoteTerm(fields.from));
  if (trimText(fields.to)) terms.push("to:" + quoteTerm(fields.to));
  if (trimText(fields.subject)) terms.push("subject:(" + trimText(fields.subject).replace(/[()]/g, "") + ")");
  if (trimText(fields.words)) terms.push(trimText(fields.words));
  if (trimText(fields.label)) terms.push("label:" + trimText(fields.label).replace(/["\s]+/g, "-"));
  if (isDate(fields.after)) terms.push("after:" + formatDate(fields.after));
  if (isDate(fields.before)) terms.push("before:" + formatDate(fields.before));
  if (/^y(es)?$/i.test(trimText(fields.hasAttachment))) terms.push("has:attachment");
  if (trimText(fields.advanced)) terms.push(trimText(fields.advanced));
  return terms.join(" ");
}

function clipText(value, maxLength) {
  var text = trimText(value);
  return text.length > maxLength ? text.slice(0, maxLength - 1).trim() + "…" : text;
}

/**
 * One output row for a message summary:
 * { id, date, from, to, cc, subject, body, attachments: [names], labels: [names], link }.
 */
function emailRow(message, bodyLength) {
  var sender = parseAddress(message.from);
  return [
    message.date,
    safeCell(sender.name),
    sender.email,
    splitAddressList(message.to).map(function (item) { return item.email; }).join(", "),
    splitAddressList(message.cc).map(function (item) { return item.email; }).join(", "),
    safeCell(trimText(message.subject)),
    safeCell(clipText(message.body, bodyLength)),
    safeCell((message.attachments || []).join(", ")),
    safeCell((message.labels || []).join(", ")),
    message.link,
    message.id,
  ];
}

/** Groups message summaries by sender email. Rows sorted by most emails, then name. */
function contactRows(messages) {
  var byEmail = {};
  messages.forEach(function (message) {
    var sender = parseAddress(message.from);
    if (!sender.email) return;
    var entry = byEmail[sender.email];
    if (!entry) {
      entry = byEmail[sender.email] = { name: sender.name, email: sender.email, count: 0, first: message.date, last: message.date, lastSubject: message.subject };
    }
    entry.count += 1;
    if (!entry.name && sender.name) entry.name = sender.name;
    if (message.date < entry.first) entry.first = message.date;
    if (message.date >= entry.last) {
      entry.last = message.date;
      entry.lastSubject = message.subject;
    }
  });
  return Object.keys(byEmail)
    .map(function (key) { return byEmail[key]; })
    .sort(function (a, b) { return b.count - a.count || (a.name || a.email).localeCompare(b.name || b.email); })
    .map(function (entry) {
      return [safeCell(entry.name), entry.email, entry.count, entry.first, entry.last, safeCell(trimText(entry.lastSubject))];
    });
}
