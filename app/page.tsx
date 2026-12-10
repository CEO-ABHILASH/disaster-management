'use client';

import React from 'react';
import { useEmergency } from '@/context/EmergencyContext';
import { LandingHero } from '@/components/landing/LandingHero';
import { LandingSections } from '@/components/landing/LandingSections';
import { AdminFleetMovementView } from '@/components/admin/AdminFleetMovementView';

export default function Home() {
  const { activeView } = useEmergency();

  if (activeView === 'FLEET') {
    return <AdminFleetMovementView />;
  }

  return (
    <div className="w-full min-h-full">
      <LandingHero />
      <LandingSections />
    </div>
  );
}
