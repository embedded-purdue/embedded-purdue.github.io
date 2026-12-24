import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import vm from "node:vm";

const code = readFileSync(
  new URL("../tools/calendar/Code.gs", import.meta.url),
  "utf8",
);
function calendar() {
  const data = [[], ["Alex", "alex@example.com"], ["Sam", "sam@example.com"]];
  const messages = [];
  const properties = new Map([["book", "private"]]);
  let selected = 1,
    secret;
  const sheet = {
    getName: () => "Interview availability",
    getDataRange: () => ({ getDisplayValues: () => data }),
    getRange: (r, c) => ({
      getDisplayValues: () => [data[r - 1]],
      getValue: () => data[r - 1][c - 1],
      getCell: (_, col) => ({
        setValue: (v) => (data[r - 1][col - 1] = v),
        clearContent: () => (data[r - 1][col - 1] = ""),
      }),
      setValues: ([values]) =>
        data[r - 1].splice(c - 1, values.length, ...values),
    }),
  };
  const clock = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Indiana/Indianapolis",
    hour: "numeric",
    hourCycle: "h23",
  });
  const api = vm.createContext({
    SpreadsheetApp: {
      getActiveRange: () => ({
        getRow: () => selected + 1,
        getSheet: () => sheet,
        getNumRows: () => 1,
      }),
      getUi: () => ({ alert: (text) => (secret = text.split("\n").at(-1)) }),
      flush() {},
      openById: () => ({ getSheetByName: () => sheet }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => properties.get(k),
        setProperty: (k, v) => properties.set(k, v),
      }),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    MailApp: { sendEmail: (m) => messages.push(m) },
    Utilities: {
      getUuid: randomUUID,
      DigestAlgorithm: {},
      Charset: {},
      computeDigest: (_, s) => createHash("sha256").update(s).digest(),
      base64EncodeWebSafe: (b) => b.toString("base64url"),
      formatDate: (d, z, p) => (p === "H" ? clock.format(d) : d.toISOString()),
    },
    ContentService: {
      MimeType: {},
      createTextOutput: (s) => ({ setMimeType: () => JSON.parse(s) }),
    },
  });
  vm.runInContext(code, api);
  return {
    api,
    messages,
    data,
    recruiter() {
      api.issueRecruiterPassword();
      return secret;
    },
    dashboard(password) {
      return api.doPost({
        postData: {
          contents: JSON.stringify({ action: "recruiter", password }),
        },
      });
    },
    issue(n) {
      selected = n;
      api.issuePassword();
      return secret;
    },
    post(password, times) {
      return api.doPost({
        postData: {
          contents: JSON.stringify({
            password,
            action: times ? "confirm" : "open",
            times,
          }),
        },
      });
    },
  };
}
test("candidate access, password rotation and revocation", () => {
  const { api, post, issue, data } = calendar();
  const a = issue(1),
    b = issue(2);
  assert.equal(post(a).name, "Alex");
  assert.equal(post(b).name, "Sam");
  assert.ok(!JSON.stringify(data).includes(a));
  const next = issue(1);
  assert.ok(post(a).error);
  assert.equal(post(next).name, "Alex");
  api.disablePassword();
  assert.ok(post(next).error);
  assert.equal(post(b).name, "Sam");
});
test("only confirmed valid slots email the team, with duplicate protection", () => {
  const { post, issue, messages, data } = calendar();
  const password = issue(1);
  const {
    available: [a, b],
  } = post(password);
  for (const invalid of [[], [a, a], [0], [a + 1]])
    assert.ok(post(password, invalid).error);
  assert.ok(post(issue(1), [0]).error);
  assert.ok(post(password, [a]).error);
  const key = issue(1);
  assert.equal(messages.length, 0);
  assert.ok(post(key, [b, a]).sent);
  assert.ok(post(key, [a, b]).sent);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].to, "embedded@purdue.edu");
  assert.equal(messages[0].replyTo, "alex@example.com");
  assert.ok(messages[0].body.includes(data[1][4]));
  assert.ok(!messages[0].body.includes(key));
  assert.ok(post(key, [b]).error);
});
test("failed mail delivery can be retried", () => {
  const { api, post, issue, data } = calendar();
  const key = issue(2),
    t = post(key).available[0];
  api.MailApp.sendEmail = () => {
    throw Error("quota");
  };
  assert.ok(post(key, [t]).error);
  assert.ok(!data[2][3]);
  api.MailApp.sendEmail = () => {};
  assert.ok(post(key, [t]).sent);
});

test("all 48 half-hour starts per day stay available across midnight and DST", () => {
  const { api } = calendar();
  const slots = api.slots_(Date.parse("2027-03-13T23:45:00Z"));
  assert.equal(slots.length, 14 * 48);
  slots.forEach((t, i) =>
    assert.equal(t, Date.parse("2027-03-14T00:00:00Z") + i * 1800000),
  );
});

test("only current recruiter credentials can read candidate availability", () => {
  const { issue, post, recruiter, dashboard, data } = calendar();
  const candidate = issue(1);
  assert.ok(dashboard(candidate).error);
  const key = recruiter();
  assert.ok(post(key).error);
  assert.ok(dashboard(candidate).error);
  const times = post(candidate).available.slice(1, 4);
  assert.ok(post(candidate, times).sent);
  const result = dashboard(key);
  assert.deepEqual(result.candidates[0], {
    name: "Alex",
    email: "alex@example.com",
    submitted: true,
    times,
    legacy: "",
  });
  assert.equal(result.candidates[1].submitted, false);
  assert.ok(!JSON.stringify(result).includes(data[1][2]));
  const replacement = recruiter();
  assert.ok(dashboard(key).error);
  data[1][5] = "";
  assert.equal(dashboard(replacement).candidates[0].legacy, data[1][4]);
});
