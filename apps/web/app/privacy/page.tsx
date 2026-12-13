import type { Metadata } from 'next';
import { LegalList, LegalSection, LegalShell } from '@/components/legal/LegalShell';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'What BITS Carpool collects, why, where it is stored, who can see it, and how to have it deleted.',
};

export default function PrivacyPage() {
  return (
    <LegalShell
      title="Privacy Policy"
      updated="13 December 2026"
      intro="This policy explains exactly what BITS Carpool collects, why it needs it, and what you can ask us to do with it. It is written to be read, not to hide behind."
    >
      <LegalSection heading="1. What we collect">
        <LegalList
          items={[
            <>
              <strong className="font-semibold text-cloud">From Google sign-in:</strong> your name,
              campus email address and profile photo. That is the whole scope of the OAuth request —
              we ask for no other Google data.
            </>,
            <>
              <strong className="font-semibold text-cloud">From your use:</strong> rides you post
              (route, time, seats, fare, note), rides you join, and the reliability counts that follow
              from them.
            </>,
            <>
              <strong className="font-semibold text-cloud">Tickets you upload:</strong> the file
              itself, kept in private storage under your account, read only to extract trip details.
            </>,
            <>
              <strong className="font-semibold text-cloud">Session and technical data:</strong> an
              HttpOnly session cookie, and short-lived server logs (IP address, timestamp, endpoint)
              used for rate limiting and abuse prevention.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection heading="2. Why we need it">
        <LegalList
          items={[
            'Your email domain proves you are a BITS student — that is the entire access control model.',
            'Your name and photo are shown to the students in a ride so people know who they are travelling with.',
            'Ride details exist so the matching works and the fare split is correct.',
            'IP addresses are used only to stop one client hammering the API or the parser.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="3. What we do not do">
        <LegalList
          items={[
            'We do not sell or rent your data, and we do not share it with advertisers.',
            'We do not run third-party analytics, ad pixels or session-replay tools.',
            'We do not read your Gmail, Drive, contacts or calendar. The sign-in scope is profile only.',
            'We do not show your email address to other students — only your name, photo and campus.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="4. Where it is stored">
        <p>
          Data is held in Google Firebase — Authentication, Firestore and Cloud Storage — on the
          project’s configured region. Access is governed by server-side security rules that pin every
          write to your own account: you cannot write another student’s profile, join a ride as
          someone else, or read a ticket that is not yours.
        </p>
        <p>
          The assistant (“Pilot”) sends the text or ticket you submit to Google’s Gemini API to
          extract trip details. It is a request, not a stored conversation; the API is called with
          the key held on our server, never in your browser, and the ticket is discarded once it has
          been read.
        </p>
      </LegalSection>

      <LegalSection heading="5. Cookies">
        <p>
          One cookie, <code className="text-cloud/85">__session</code>, set after sign-in. It is
          HttpOnly (JavaScript cannot read it), SameSite=Lax, and expires after five days. It exists
          only to prove you are signed in. There are no advertising or tracking cookies.
        </p>
      </LegalSection>

      <LegalSection heading="6. Who can see what">
        <LegalList
          items={[
            'Signed-in students can see rides, and the host’s name, photo and campus on them.',
            'Only you can see your own profile details, tickets and reliability history.',
            'Administrators can see aggregate counts and the audit log. Admin access is limited to the accounts listed in the server configuration.',
            'The WhatsApp invite is generated in your browser and opened by you — we do not send messages on your behalf.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="7. How long we keep it">
        <LegalList
          items={[
            'Profile and ride history: while your account exists.',
            'Tickets: only until the trip details have been extracted, or until you delete them.',
            'Server logs with IP addresses: a short rolling window for abuse prevention, then discarded.',
            'After you ask us to delete your account: profile and tickets are removed, and rides you hosted are anonymised or deleted.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="8. Your rights">
        <LegalList
          items={[
            'Ask for a copy of what we hold about you.',
            'Correct anything wrong — name, hostel and pickup point are editable in your profile.',
            'Ask for deletion of your account and data.',
            'Complain to us first; if that does not resolve it, to the Data Protection Board of India under the Digital Personal Data Protection Act, 2023.',
          ]}
        />
        <p>Requests are handled by the maintainers; allow a reasonable time to respond.</p>
      </LegalSection>

      <LegalSection heading="9. Students under 18">
        <p>
          The service is intended for students who are 18 or older. If you are younger, use it only
          with the consent of a parent or guardian, who should read this policy first.
        </p>
      </LegalSection>

      <LegalSection heading="10. Security">
        <p>
          Sessions are verified server-side with the Firebase Admin SDK, not trusted from the browser.
          Every response carries a Content-Security-Policy and the usual hardening headers, API routes
          are rate limited, and storage is scoped per user. No system is perfect: if you find a
          problem, report it rather than exploiting it.
        </p>
      </LegalSection>

      <LegalSection heading="11. Changes">
        <p>
          If this policy changes materially, the date at the top changes and the difference is
          described in the project changelog.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
