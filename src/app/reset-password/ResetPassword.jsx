'use client';

import { useState } from 'react';
import AuthLinkCard, { useLinkToken } from '@/components/AuthLinkCard';
import PasswordInput from '@/components/PasswordInput';
import { resetPassword } from '@/lib/customerAuth';

/** Opened from the link in the "reset your password" email. */
export default function ResetPassword() {
  const token = useLinkToken();
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [state, setState] = useState(''); // '' | 'saving' | 'done'
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== repeat) {
      setError('The passwords are not the same.');
      return;
    }
    setState('saving');
    try {
      await resetPassword({ token, newPassword: password });
      setState('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your password could not be changed.');
      setState('');
    }
  };

  if (state === 'done') {
    return (
      <AuthLinkCard title="Password changed">
        <p>You can now sign in with your new password on D-Zone, Dream Moto and Decore Dreams.</p>
        <a href="/" className="dz-btn-primary"><span>Go to D-Zone</span></a>
      </AuthLinkCard>
    );
  }
  if (token === '') {
    return (
      <AuthLinkCard title="This link is not complete">
        <p>Open the link from your email again, or use “Forgot password?” to get a new one.</p>
        <a href="/" className="dz-btn-primary"><span>Go to D-Zone</span></a>
      </AuthLinkCard>
    );
  }
  return (
    <AuthLinkCard title="Choose a new password">
      <form onSubmit={submit}>
        <div className="dz-form-field">
          <label htmlFor="newPassword">NEW PASSWORD (AT LEAST 8 CHARACTERS)</label>
          <PasswordInput id="newPassword" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div className="dz-form-field">
          <label htmlFor="repeatPassword">REPEAT NEW PASSWORD</label>
          <PasswordInput id="repeatPassword" required minLength={8} autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
        </div>
        {error && <p className="dzo-error" role="alert">{error}</p>}
        <button type="submit" className="dz-btn-primary" style={{ border: 0 }} disabled={state === 'saving' || token === null}>
          <span>{state === 'saving' ? 'Saving…' : 'Save password'}</span>
        </button>
      </form>
    </AuthLinkCard>
  );
}
