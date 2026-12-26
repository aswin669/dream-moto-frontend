'use client';

import { useEffect, useRef } from 'react';

export default function ChildStoreRunner({ title, cssHref, dataSrc, appSrc, markup }) {
  const hostRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    document.title = title;

    // Remove any previously injected child styles/scripts
    document.querySelectorAll('[data-child-style], [data-child-script]').forEach((el) => el.remove());

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = cssHref;
    link.setAttribute('data-child-style', 'true');

    const loadScript = (src) =>
      new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = `${src}?v=${Date.now()}`;
        s.async = false;
        s.setAttribute('data-child-script', 'true');
        s.onload = resolve;
        s.onerror = reject;
        document.body.appendChild(s);
      });

    const boot = async () => {
      if (cancelled || !hostRef.current) return;
      hostRef.current.innerHTML = markup;
      await loadScript(dataSrc);
      if (cancelled) return;
      await loadScript(appSrc);
    };

    link.onload = boot;
    document.head.appendChild(link);

    return () => {
      cancelled = true;
      window.__stopChildStore?.();
      document.querySelectorAll('[data-child-style], [data-child-script]').forEach((el) => el.remove());
    };
  }, [title, cssHref, dataSrc, appSrc, markup]);

  return <div ref={hostRef} suppressHydrationWarning />;
}
