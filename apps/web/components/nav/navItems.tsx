import type { ComponentType, SVGProps } from 'react';

export type TabId = 'explore' | 'ai-drop' | 'my-rides' | 'profile';

export interface NavTab {
  id: TabId;
  label: string;
  hint: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

function Compass(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.4 8.6-2.1 4.7-4.7 2.1 2.1-4.7z" />
    </svg>
  );
}

function Spark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 3v4M12 17v4M4.9 7.1l2.8 2.8M16.3 14.1l2.8 2.8M3 12h4M17 12h4M4.9 16.9l2.8-2.8M16.3 9.9l2.8-2.8" />
      <circle cx="12" cy="12" r="2.4" />
    </svg>
  );
}

function Ticket(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h11A2.5 2.5 0 0 1 20 8.5v1a2.5 2.5 0 0 0 0 5v1a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 15.5v-1a2.5 2.5 0 0 0 0-5z" />
      <path d="M13 6v12" strokeDasharray="2 2.5" />
    </svg>
  );
}

function Person(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}

export const NAV_TABS: NavTab[] = [
  { id: 'explore', label: 'Explore', hint: 'Live ride feed and instant overlaps', Icon: Compass },
  { id: 'ai-drop', label: 'AI Drop', hint: 'Type it, paste it, or drop a ticket', Icon: Spark },
  { id: 'my-rides', label: 'My Rides', hint: 'Locked rides, trip room and fare split', Icon: Ticket },
  { id: 'profile', label: 'Profile', hint: 'BITS verified badge and reliability score', Icon: Person },
];
