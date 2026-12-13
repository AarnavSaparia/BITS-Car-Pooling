# Incidents

What happens when a trip goes wrong.

## A student reports something

`My Rides → Report` opens a short form: nobody turned up, unsafe driving,
harassment, fare disagreement, wrong ride, or something else. They must write at
least a sentence.

The report goes to `POST /api/reports`, which:

1. verifies the session cookie with Firebase (the same HttpOnly cookie the
   middleware uses), so the reporter cannot be spoofed;
2. rate-limits to 5 reports per hour per IP;
3. writes the record with the **Admin SDK** — the reporter cannot edit or
   delete it afterwards, and `firestore.rules` sets
   `match /incidents/{id} { allow read, write: if false; }`, so no student can
   read anyone else's report;
4. escalates `harassment` and `unsafe-driving` to the alert channel immediately,
   with `severity: high`.

## What the admin sees

`/admin → Reports` lists the 50 most recent, newest first, with the reporter's
email, the ride id, and a **Mark resolved** button that records who resolved it
and when, and writes `incident.resolve` to the audit log.

## What to do with a report

1. Read it the same day. A harassment report is not a queue item.
2. Contact the reporter first, on their campus email. Ask what outcome they want.
3. If it involves a student's safety, suspend the account from the console
   (`Suspend` on the Users tab) before investigating — the toggle is reversible.
4. Resolve with a note saying what you did. That note is the institutional memory.
5. If it repeats against the same account, that is the point to involve the
   institute's student affairs office, not the app.

## What this does not do

No automated moderation, no identity verification beyond the campus email, and
no insurance. It is a record and an escalation path, which is what a small
campus board actually needs.
