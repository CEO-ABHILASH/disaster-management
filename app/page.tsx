'use client';

import React from 'react';
import { HeroSection } from '@/components/landing/HeroSection';
import { LandingSections } from '@/components/landing/LandingSections';
import { LiveGridBackdrop } from '@/components/landing/LiveGridBackdrop';

export default function Home() {
  return (
    <div className="relative w-full min-h-full">
      <LiveGridBackdrop />
      <HeroSection />
      <LandingSections />
    </div>
  );
}
