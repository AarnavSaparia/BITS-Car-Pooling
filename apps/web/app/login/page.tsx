import { Suspense } from 'react';
import LoginClient from './LoginClient';

/**
 * `/login`
 *
 * A thin server shell: the form needs `useSearchParams` (for `?next=`), which
 * must sit inside a Suspense boundary to stay prerenderable.
 */
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-[100svh] place-items-center bg-graphite">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-sunshine/30 border-t-sunshine" />
        </div>
      }
    >
      <LoginClient />
    </Suspense>
  );
}
