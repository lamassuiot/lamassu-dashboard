'use client';

import React from 'react';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTour } from './TourProvider';

interface TourLauncherProps {
  tourId: string;
  label: string;
  variant?: React.ComponentProps<typeof Button>['variant'];
}

export function TourLauncher({ tourId, label, variant = 'secondary' }: Readonly<TourLauncherProps>) {
  const { start } = useTour();
  return (
    <Button variant={variant} onClick={() => start(tourId)}>
      <Compass className="mr-2 h-4 w-4" /> {label}
    </Button>
  );
}
