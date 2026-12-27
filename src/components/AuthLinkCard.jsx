'use client';

import { useEffect, useState } from 'react';

/** The token in the page's address (after #, so it never reaches a server log). '' when missing. */
export function useLinkToken() {
  const [token, setToken] = useState(null); // null until the address has been read
  useEffect(() => {
    setToken(new URLSearchParams(window.location.hash.slice(1)).get('token') || '');
  }, []);
  return token;
}

/** The plain page behind the links sent by email. */
export default function AuthLinkCard({ title, children }) {
  return (
    <main className="dza-link-page">
      <div className="dza-link-card">
        <a href="/" aria-label="D-ZONE home">
          <img src="/assets/home/logo-header.svg" width="176" height="32" alt="D-ZONE" />
        </a>
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  );
}
