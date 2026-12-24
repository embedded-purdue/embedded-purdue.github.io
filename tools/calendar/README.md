# Candidate availability

Everyone visits `https://esap.dev/calendar/`. Each candidate gets their own generated password. The public site only needs the web app URL. Keep the sheet and its bound script private.

## One-time setup

1. Create a Google Sheet owned by the recruiting team. Limit access to trusted recruiters. Under **Extensions → Apps Script**, replace the default script with [Code.gs](Code.gs), save and reload the sheet.
2. Choose **Interviews → Set up calendar** and authorize access. This creates an Interview availability tab. The script owner sends the messages to embedded@purdue.edu, with the candidate as Reply-To.
3. In Apps Script choose **Deploy → New deployment → Web app**. Execute as the owner and allow **Anyone** including signed-out visitors. Only the password-checked submission endpoint needs public access. If your organization disables anonymous web apps, the shared link will require a different approved host.
4. The live site builds on Vercel. Set the public deployment URL ending in `/exec` in `app/calendar/endpoint.json` and redeploy. A nonempty `NEXT_PUBLIC_CALENDAR_URL` build variable overrides that default. GitHub Actions variables apply only to the Pages build. Never put a password in either setting. For local testing set the same variable in `.env.local` before starting Next.js. Use a separate test deployment and change INBOX there to a test mailbox before testing live mail.
5. After script edits, update the existing deployment to a new version to keep the URL.

## Manage access

Enter a name in column A and email in B on a fresh row. Select that row and choose **Interviews → Issue or reset selected password**. Copy the password from the one-time prompt and send it privately with the shared URL. Run the same command to replace a lost password, or use **Disable selected password** to revoke it. Changing the name or email requires reissuing. Never reuse a previous candidate's row. Leave C through E under script control.

Candidates select availability blocks around the clock over the next 14 days, weekends included. The browser converts them to local time. Confirming sends one summary in Purdue time and stores the latest submission in D and E. Identical retries do not send a second email. Changed submissions are spaced at least a minute apart. This collects availability only and does not reserve a meeting.

Run `node --test tests/*.test.mjs` for simulated Sheet and email tests.

## Recruiter dashboard

Update the bound script and its web app deployment. Reload the private spreadsheet and choose **Interviews → Issue or reset recruiter password**. Share that password only with authorized recruiters. Resetting it invalidates the previous password for future requests. Candidate passwords do not grant recruiter access.

Open `/calendar/recruiter/`, enter the recruiter password and search by name or email. Choose a candidate to see submitted times. The default zone is Purdue local time. Use **Refresh** for new responses and **Sign out** when finished. These are proposed times, not bookings.

Use one row per email. Reserve column F for the JSON list of [start, end] pairs in UTC milliseconds (older rows store start timestamps only). For an existing spreadsheet, check that F is empty before updating the deployment and label it “Slot timestamps”. Older responses without timestamps are shown in their original Purdue time format.

### Private notes and removal

For an existing sheet, verify column G is unused before updating Apps Script. Label G1 “Recruiter record” and leave G2 onward under script control. Update the existing web app deployment with the new Code.gs version. New sheets reserve G automatically. The dashboard stays read-only until the updated script is deployed.

Select a candidate, enter up to 4,000 characters under **Private notes** and choose **Save notes**. Save an empty field to clear the note. Notes are visible to recruiters and people with spreadsheet access. They are excluded from candidate responses and emails. Save drafts before leaving the page.

**Remove candidate** asks for confirmation, moves the record to **Removed**, and disables candidate access. Availability and notes remain in the private spreadsheet. To return a candidate to **Active**, choose **Restore candidate**, then issue a new password in the spreadsheet. To erase the stored record permanently, a sheet administrator must delete its entire row.

### Availability blocks

Drag down a day in the weekly calendar to select a range in 15-minute increments. For exact minutes or mobile input, choose a date, enter Start and End, then choose **Add block**. Check **Next day** for an overnight block. Adjacent and overlapping ranges merge. Remove a block with × and review before sending.

Update the existing Apps Script web app deployment to the latest Code.gs version to enable blocks. Older deployments keep offering 30-minute options until the next sign-in after the update. No sheet changes are required. Existing 30-minute submissions remain readable. Test with a sample candidate before inviting applicants.
