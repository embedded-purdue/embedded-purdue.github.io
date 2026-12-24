// Bound to the private recruiting spreadsheet. Only doPost is public.
const INBOX = "embedded@purdue.edu";
const TAB = "Interview availability";
const EASTERN = "America/Indiana/Indianapolis";
const HALF = 1800000;
const DAY = 86400000;

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Interviews")
    .addItem("Set up calendar", "setupCalendar")
    .addItem("Issue or reset selected password", "issuePassword")
    .addItem("Disable selected password", "disablePassword")
    .addItem("Issue or reset recruiter password", "issueRecruiterPassword")
    .addToUi();
}

function setupCalendar() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty("book", book.getId());
  if (book.getSheetByName(TAB)) return;
  const tab = book.insertSheet(TAB);
  tab.appendRow([
    "Candidate",
    "Email",
    "Password fingerprint",
    "Last emailed",
    "Availability (Purdue time)",
    "Slot timestamps",
  ]);
  tab.setFrozenRows(1);
  tab.hideColumns(3);
  tab.hideColumns(6);
  tab.setColumnWidths(1, 5, 225);
}

function locked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    return fn();
  } finally {
    try {
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
  }
}

function selected_() {
  const range = SpreadsheetApp.getActiveRange();
  if (
    !range ||
    range.getSheet().getName() !== TAB ||
    range.getRow() < 2 ||
    range.getNumRows() !== 1
  )
    throw Error("Select one candidate row in " + TAB);
  return range.getSheet().getRange(range.getRow(), 1, 1, 5);
}

function fingerprint_(password, name, email) {
  const value = JSON.stringify([password, name, email]);
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      value,
      Utilities.Charset.UTF_8,
    ),
  );
}

function issuePassword() {
  const row = selected_();
  const password = Utilities.getUuid().replace(/-/g, "");
  const email = locked_(() => {
    const [name, email] = row.getDisplayValues()[0];
    if (
      !name.trim() ||
      /[\r\n]/.test(name) ||
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
    )
      throw Error("Enter a name in A and an email in B.");
    row.getCell(1, 3).setValue(fingerprint_(password, name, email));
    return email;
  });
  SpreadsheetApp.getUi().alert(
    "New password for " +
      email +
      " (copy now and share privately):\n\n" +
      password,
  );
}

function disablePassword() {
  const row = selected_();
  locked_(() => row.getCell(1, 3).clearContent());
}

function issueRecruiterPassword() {
  const key = Utilities.getUuid().replace(/-/g, "");
  PropertiesService.getScriptProperties().setProperty(
    "recruiterHash",
    fingerprint_(key, "recruiter", ""),
  );
  SpreadsheetApp.getUi().alert(
    "Recruiter dashboard password. Copy now and share only with recruiters:\n\n" +
      key,
  );
}

function slots_(now) {
  const first = Math.ceil((now + 1) / HALF) * HALF;
  return Array.from({ length: (14 * DAY) / HALF }, (_, i) => first + i * HALF);
}

function handle_(input) {
  if (
    !input ||
    !/^[a-f0-9]{32}$/.test(String(input.password)) ||
    typeof input.password !== "string"
  )
    return { error: "Invalid or expired password." };
  const dashboard = input.action === "recruiter";
  if (
    dashboard &&
    PropertiesService.getScriptProperties().getProperty("recruiterHash") !==
      fingerprint_(input.password, "recruiter", "")
  )
    return { error: "Invalid or expired recruiter password." };
  const book = SpreadsheetApp.openById(
    PropertiesService.getScriptProperties().getProperty("book"),
  );
  const tab = book.getSheetByName(TAB);
  const rows = tab.getDataRange().getDisplayValues();
  if (dashboard) {
    const candidates = rows
      .slice(1)
      .filter(([name, email]) => name && email)
      .map(([name, email, , last, summary, raw]) => {
        const times = raw ? JSON.parse(raw) : [];
        return {
          name,
          email,
          submitted: !!last,
          times,
          legacy: last && !times.length ? summary || "" : "",
        };
      });
    return { candidates };
  }
  const index = rows.findIndex(
    ([name, email, hash], i) =>
      i > 0 && hash && hash === fingerprint_(input.password, name, email),
  );
  if (index < 1) return { error: "Invalid or expired password." };
  const [name, email, , last, previous] = rows[index];
  const available = slots_(Date.now());
  if (input.action === "open") return { name, available, submitted: !!last };
  const times = input.times;
  const allowed = new Set(available);
  if (
    input.action !== "confirm" ||
    !Array.isArray(times) ||
    times.length < 1 ||
    times.length > allowed.size ||
    new Set(times).size !== times.length ||
    times.some((t) => !allowed.has(t))
  )
    return {
      error:
        "One or more times are unavailable. Sign in again to refresh the calendar.",
    };
  const summary = times
    .sort((a, b) => a - b)
    .map(
      (t) =>
        Utilities.formatDate(new Date(t), EASTERN, "EEE, MMM d, yyyy HH:mm") +
        " – " +
        Utilities.formatDate(new Date(t + HALF), EASTERN, "HH:mm z"),
    )
    .join("\n");
  if (last && previous === summary) return { sent: true };
  if (
    last &&
    Date.now() -
      tab
        .getRange(index + 1, 4)
        .getValue()
        .getTime() <
      60000
  )
    return { error: "Please wait a minute before sending an update." };
  MailApp.sendEmail({
    to: INBOX,
    replyTo: email,
    subject: "Interview availability — " + name,
    body:
      name +
      " <" +
      email +
      ">" +
      (last ? " updated" : " submitted") +
      " their availability. All times are Purdue local time.\n\n" +
      summary,
  });
  tab
    .getRange(index + 1, 4, 1, 3)
    .setValues([[new Date(), summary, JSON.stringify(times)]]);
  return { sent: true };
}

function doPost(event) {
  let result;
  try {
    if (event.postData.contents.length > 10000) throw Error("Size");
    const input = JSON.parse(event.postData.contents);
    result = locked_(() => handle_(input));
  } catch {
    result = {
      error:
        "Could not verify delivery. Please try again or contact embedded@purdue.edu.",
    };
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
