'use client';

import React from 'react';
import { LandingHero } from '@/components/landing/LandingHero';
import { LandingSections } from '@/components/landing/LandingSections';

export default function Home() {
  return (
    <div className="w-full min-h-full">
      <LandingHero />
      <LandingSections />
    </div>
  );
}
