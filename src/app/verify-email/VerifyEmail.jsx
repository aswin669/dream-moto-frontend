'use client';

import { useEffect, useRef, useState } from 'react';
import AuthLinkCard, { useLinkToken } from '@/components/AuthLinkCard';
import { verifyEmail } from '@/lib/customerAuth';

/** Opened from the link in the "verify your email" email. */
export default function VerifyEmail() {
  const token = useLinkToken();
  const [result, setResult] = useState(null); // { ok, text }
  const sent = useRef(false); // the link works once

  useEffect(() => {
    if (token === null || sent.current) return;
    sent.current = true;
    if (!token) {
      setResult({ ok: false, text: 'This link is not complete. Open the link from your email again.' });
      return;
    }
    verifyEmail(token)
      .then(() => setResult({ ok: true, text: 'Thank you! Your email address is confirmed.' }))
      .catch((err) =>
        setResult({ ok: false, text: err instanceof Error ? err.message : 'Your email could not be verified.' })
      );
  }, [token]);

  return (
    <AuthLinkCard title={!result ? 'Checking your link…' : result.ok ? 'Email verified' : 'We could not verify your email'}>
      <p role="status">{result?.text}</p>
      {result && !result.ok && <p>You can ask for a new link from your profile, after signing in.</p>}
      <a href="/" className="dz-btn-primary"><span>Go to D-Zone</span></a>
    </AuthLinkCard>
  );
}
