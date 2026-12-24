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
    "Recruiter record",
  ]);
  tab.setFrozenRows(1);
  tab.hideColumns(3);
  tab.hideColumns(6, 2);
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
  return range.getSheet().getRange(range.getRow(), 1, 1, 7);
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
    const [name, email, , , , , record] = row.getDisplayValues()[0];
    if (record_(record).archived)
      throw Error("Restore this candidate in the dashboard first.");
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

function record_(raw) {
  if (!raw) return { notes: "", archived: false, revision: 0 };
  const record = JSON.parse(raw);
  if (
    typeof record.notes !== "string" ||
    typeof record.archived !== "boolean" ||
    !Number.isSafeInteger(record.revision)
  )
    throw Error("Invalid recruiter record");
  return {
    notes: record.notes,
    archived: record.archived,
    revision: record.revision,
  };
}

function updateRecord_(tab, rows, input) {
  const matches = rows
    .map((row, i) => ({ row, i }))
    .filter(({ row, i }) => i > 0 && row[1] && row[1] === input.email);
  if (
    matches.length !== 1 ||
    !matches[0].row[0] ||
    matches[0].row[0] !== input.name
  )
    return {
      error:
        "Candidate changed or duplicate email. Check the sheet and refresh.",
    };
  const { row, i } = matches[0];
  const record = record_(row[6]);
  if (record.revision !== input.revision)
    return {
      error:
        "Another recruiter changed this record. Copy any unsaved notes and refresh.",
    };
  if (input.action === "saveNotes") {
    if (typeof input.notes !== "string" || input.notes.length > 4000)
      return { error: "Use up to 4,000 characters." };
    record.notes = input.notes;
  } else {
    const archived = input.action === "archive";
    if (record.archived === archived)
      return { error: "Candidate status changed. Refresh the dashboard." };
    // Never reactivate the old credential, even if a previous operation was interrupted.
    tab.getRange(i + 1, 3).clearContent();
    record.archived = archived;
  }
  record.revision++;
  // JSON keeps user text literal, including notes starting with a spreadsheet formula.
  tab.getRange(i + 1, 7).setValue(JSON.stringify(record));
  return { record };
}

function handle_(input) {
  if (
    !input ||
    !/^[a-f0-9]{32}$/.test(String(input.password)) ||
    typeof input.password !== "string"
  )
    return { error: "Invalid or expired password." };
  const dashboard = ["recruiter", "saveNotes", "archive", "restore"].includes(
    input.action,
  );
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
    if (input.action !== "recruiter") return updateRecord_(tab, rows, input);
    const candidates = rows
      .slice(1)
      .filter(([name, email]) => name && email)
      .map(([name, email, , last, summary, raw, record]) => {
        const times = raw ? JSON.parse(raw) : [];
        return {
          name,
          email,
          ...record_(record),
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
  if (index < 1 || record_(rows[index][6]).archived)
    return { error: "Invalid or expired password." };
  const [name, email, , last, previous] = rows[index];
  const now = Date.now();
  const available = slots_(now);
  if (input.action === "open")
    return {
      name,
      available,
      submitted: !!last,
      supportsBlocks: true,
      windowStart: now,
      windowEnd: now + 14 * DAY,
    };
  // Older clients send individual half-hour starts. New clients send exact ranges.
  const legacy = input.blocks === undefined;
  const times = legacy ? input.times : input.blocks;
  const valid = (t) =>
    Number.isSafeInteger(t) &&
    t % 60000 === 0 &&
    t > now &&
    t <= now + 14 * DAY;
  const invalid = {
    error: "Choose valid future times within the next 14 days.",
  };
  if (
    input.action !== "confirm" ||
    !Array.isArray(times) ||
    !times.length ||
    times.length > available.length
  )
    return invalid;
  if (legacy) {
    if (new Set(times).size !== times.length || times.some((t) => !valid(t)))
      return invalid;
    times.sort((a, b) => a - b);
  } else {
    if (
      times.some(
        (pair) =>
          !Array.isArray(pair) ||
          pair.length !== 2 ||
          !pair.every(valid) ||
          pair[1] <= pair[0],
      )
    )
      return invalid;
    times.sort((a, b) => a[0] - b[0]);
    if (times.some(([start], i) => i > 0 && start < times[i - 1][1]))
      return invalid;
  }
  const ranges = legacy ? times.map((t) => [t, t + HALF]) : times;
  const summary = ranges
    .map(
      ([start, end]) =>
        Utilities.formatDate(
          new Date(start),
          EASTERN,
          "EEE, MMM d, yyyy HH:mm z",
        ) +
        " – " +
        Utilities.formatDate(
          new Date(end),
          EASTERN,
          "EEE, MMM d, yyyy HH:mm z",
        ),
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
    if (event.postData.contents.length > 30000) throw Error("Size");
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
