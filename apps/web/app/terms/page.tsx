import type { Metadata } from 'next';
import { LegalList, LegalSection, LegalShell } from '@/components/legal/LegalShell';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description:
    'The rules for using BITS Carpool: who can sign in, what the service does and does not do, and how rides, seats and cancellations work.',
};

export default function TermsPage() {
  return (
    <LegalShell
      title="Terms of Service"
      updated="13 December 2026"
      intro="These terms are the agreement between you and BITS Carpool, a student-run matching service for BITS Pilani, Goa and Hyderabad. Please read them before you post or join a ride."
    >
      <LegalSection heading="1. What this service is">
        <p>
          BITS Carpool is a noticeboard and matching tool. It helps students who are already
          travelling the same way find each other and split a fare. It does not operate, own or
          dispatch any vehicle, it does not employ or vet drivers, and it never takes payment.
        </p>
        <p>
          Any ride you arrange is a private arrangement between you and the other students in it.
          The fare shown is an estimate of a split, not a price we charge.
        </p>
      </LegalSection>

      <LegalSection heading="2. Who can use it">
        <LegalList
          items={[
            'You must sign in with a Google account on an official BITS Pilani campus domain — @pilani.bits-pilani.ac.in, @goa.bits-pilani.ac.in or @hyderabad.bits-pilani.ac.in. Accounts on any other domain are rejected at sign-in.',
            'You must be a current student of the institute. If you graduate or leave, stop using the service and ask us to delete your account.',
            'One account per person. Do not create a second account to work around a suspension or a reliability score.',
            'You are responsible for keeping your Google account secure. We never see or store your password.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="3. What you agree to when you post or join">
        <LegalList
          items={[
            'Post only rides you genuinely intend to take. A seat is a commitment to another student, not an expression of interest.',
            'Join only rides you intend to take, and cancel or leave as early as you can when plans change.',
            'Do not collect money through the app. Settle the split directly with the people in the cab, in cash or UPI, at the amount shown.',
            'Do not use the service for commercial transport, advertising, or to move goods.',
            'Follow your campus rules and the law. Nobody should be asked to travel unsafely, overload a vehicle, or carry anything illegal.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="4. Seats, cancellations and reliability">
        <p>
          Seats are first-come. A join writes your account against the ride immediately; there is no
          host approval step. If you repeatedly join and drop rides, or fail to turn up, your
          reliability score falls and your posts rank lower for other students. We may suspend an
          account that keeps no-showing.
        </p>
        <p>
          A host may cancel a ride they posted. Cancelling after riders have joined, especially close
          to departure, is treated the same as a no-show.
        </p>
      </LegalSection>

      <LegalSection heading="5. Content you upload">
        <p>
          Anything you post — a note, a ticket image — stays yours. You give us permission to store
          it and show it to the students in the ride, and to nothing else. Ticket images are private
          to your account, are read only to extract trip details, and are deleted once they are no
          longer needed.
        </p>
        <p>Do not upload someone else’s ticket, ID or personal document.</p>
      </LegalSection>

      <LegalSection heading="6. Prohibited use">
        <LegalList
          items={[
            'Impersonating another student, or posting a ride on someone else’s behalf without their consent.',
            'Harassment, discrimination, or abusive messages in a ride note or the trip chat.',
            'Scraping, automated bulk posting, or attempts to bypass rate limits, domain checks or security rules.',
            'Using the service to arrange anything other than a shared journey between students.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="7. Suspension and removal">
        <p>
          We may remove a ride, or suspend an account, when these terms are broken or when someone’s
          safety is at risk. Where it is reasonable to do so, we will tell you why and give you a
          chance to respond.
        </p>
      </LegalSection>

      <LegalSection heading="8. Safety and liability">
        <p>
          Travel with people you have verified in the app, meet at the pickup point you agreed, and
          check the vehicle and driver before you get in. Use your judgement — if something feels
          wrong, do not travel.
        </p>
        <p>
          The service is provided as-is, without warranties. To the extent the law allows, we are not
          liable for delays, missed flights or trains, fare disputes, loss or damage to property, or
          anything that happens during a journey arranged through the app. Nothing here limits
          liability that cannot be limited under Indian law.
        </p>
        <p>
          BITS Carpool is run by students. It is not an official service of BITS Pilani, and it is not
          endorsed by the institute.
        </p>
      </LegalSection>

      <LegalSection heading="9. Changes to these terms">
        <p>
          We will update these terms as the product changes. The date at the top always shows the
          current version, and continuing to use the service after a change means you accept it.
        </p>
      </LegalSection>

      <LegalSection heading="10. Governing law">
        <p>
          These terms are governed by the laws of India, and disputes fall under the jurisdiction of
          the courts at Pilani, Rajasthan.
        </p>
      </LegalSection>

      <LegalSection heading="11. Contact">
        <p>
          Questions, reports or takedown requests: write to the maintainers through the contact
          address published on the project’s repository, or use the admin contact on the campus
          noticeboard.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
