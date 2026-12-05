export type ErrorInfo = { code: string; label: string; title: string; text: string; retry?: boolean };

export const ERRORS: Record<string, ErrorInfo> = {
  '404': { code: '404', label: 'Page not found', title: 'This page wandered off',
    text: "The link might be old, or I moved something around. Nothing's wrong on your side." },
  '403': { code: '403', label: 'Access denied', title: "That door's locked",
    text: "You don't have permission to open this. If you think that's a mistake, let me know and I'll sort it out." },
  '500': { code: '500', label: 'Server error', title: 'Something broke on my end', retry: true,
    text: "That one's on me, not you. Give it a moment and try again. If it keeps happening, let me know." },
  '503': { code: '503', label: 'Back soon', title: 'Quick pit stop', retry: true,
    text: 'The site is being updated or is too busy right now. Try again in a few minutes.' },
  offline: { code: 'Offline', label: 'No connection', title: "You've lost your signal", retry: true,
    text: "Check your internet and try again. Pages you've already opened might still work." },
  generic: { code: 'Oops', label: 'Something went wrong', title: "That didn't work", retry: true,
    text: "Not sure what happened, but it wasn't supposed to. Try again, or head back home." },
};
