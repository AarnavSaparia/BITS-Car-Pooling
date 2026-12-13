/**
 * Cookie names and lifetimes, shared by the edge middleware and the Node route
 * handlers. Kept in their own module so the middleware never imports the Admin
 * SDK (which is Node-only and would break the edge bundle).
 */

export const SESSION_COOKIE = '__session';
export const DEMO_SESSION_COOKIE = '__session_demo';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5;

/** Routes that require a session. Matched by prefix. */
export const PROTECTED_PREFIXES = ['/app', '/admin'] as const;

export const IS_DEMO_AUTH_ENABLED = process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true';
