'use client';

import { useEffect } from 'react';

export const ServiceWorkerRegistrar: React.FC = () => {
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      process.env.NODE_ENV === 'production'
    ) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignore registration errors in restricted frames
      });
    }
  }, []);

  return null;
};
