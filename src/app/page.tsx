

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { DeviceStatusChartCard } from '@/components/home/DeviceStatusChartCard';
import { CaExpiryTimeline } from '@/components/home/CaExpiryTimeline';
import { SummaryStatsCard } from '@/components/home/SummaryStatsCard';
import { TourOverlay } from '@/components/ui/tour-overlay';
import { TourControl } from '@/components/ui/tour-control';
import { useHomeTour } from '@/hooks/use-home-tour';
import { useAuth } from '@/contexts/AuthContext';
import type { CA } from '@/lib/ca-data';
import { fetchAndProcessCAs, fetchCaStatsSummary, fetchCertificatesStats } from '@/lib/ca-data';
import { fetchCryptoEngines } from '@/lib/kms-data';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from '@/components/ui/button';
import type { ApiCryptoEngine } from '@/types/crypto-engine';
import { cn } from '@/lib/utils';
import { fetchDmsStats } from '@/lib/dms-api';
import { fetchDeviceStats, type DeviceStats } from '@/lib/devices-api';
import { BreadcrumbPage } from '@/components/shared/BreadcrumbPage';
import { BlockSkeleton } from '@/components/shared/PageSkeletons';


// Helper function from old page.tsx
function flattenCAs(cas: CA[]): CA[] {
  const flatList: CA[] = [];
  function recurse(items: CA[]) {
    for (const item of items) {
      flatList.push(item);
      if (item.children) {
        recurse(item.children);
      }
    }
  }
  recurse(cas);
  return flatList;
}

// Stats interfaces
interface SummaryStats {
  certificates: number | null;
  cas: number | null;
  ras: number | null;
  devices: number | null;
}

// Mirrors the header and body frame of CaExpiryTimeline so loading/error states don't shift the layout.
function TimelinePlaceholder({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <section className="flex h-full w-full flex-col space-y-1.5">
      <div className="min-w-0 space-y-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Timeline</p>
        <h2 className="text-sm font-semibold text-foreground">Certification Authority Expiry Timeline</h2>
        <p className="text-[11px] text-muted-foreground">Visual timeline of CA expiry dates. Select an item to view details.</p>
      </div>
      <div className="flex h-[340px] items-center justify-center gap-3 border-y border-border/80 bg-background p-4">
        {children}
      </div>
    </section>
  );
}

export default function HomePage() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const { isTourVisible, tourSteps, completeTour, skipTour, startTour } = useHomeTour({
    isAuthenticated: isLoggedIn,
    authLoading,
  });

  // State for timeline
  const [allCAs, setAllCAs] = useState<CA[]>([]);
  const [isLoadingCAs, setIsLoadingCAs] = useState(true);
  const [errorCAs, setErrorCAs] = useState<string | null>(null);

  // State for summary stats
  const [summaryStats, setSummaryStats] = useState<SummaryStats>({
    certificates: null,
    cas: null,
    ras: null,
    devices: null,
  });
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [, setErrorStats] = useState<string | null>(null);

  // Device stats feed both the summary count and the Device Status Overview chart.
  const [deviceStats, setDeviceStats] = useState<DeviceStats | null>(null);
  const [isLoadingDeviceStats, setIsLoadingDeviceStats] = useState(true);
  const [errorDeviceStats, setErrorDeviceStats] = useState<string | null>(null);

  // Engines are needed by both
  const [allCryptoEngines, setAllCryptoEngines] = useState<ApiCryptoEngine[]>([]);
  const [isLoadingEngines, setIsLoadingEngines] = useState(true);
  const [errorEngines, setErrorEngines] = useState<string | null>(null);

  const loadInitialData = useCallback(async () => {
    

    setIsLoadingCAs(true);
    setIsLoadingEngines(true);
    setIsLoadingStats(true);
    setIsLoadingDeviceStats(true);
    setErrorCAs(null);
    setErrorEngines(null);
    setErrorStats(null);
    setErrorDeviceStats(null);

    const loadDeviceStats = async () => {
      try {
        const stats = await fetchDeviceStats();
        setDeviceStats(stats);
        setSummaryStats(prev => ({ ...prev, devices: stats.total }));
        setErrorDeviceStats(null);
      } catch (err: any) {
        setErrorDeviceStats(err.message ?? 'Failed to load device status data.');
      } finally {
        setIsLoadingDeviceStats(false);
      }
    };

    try {
      const [
        fetchedCAs,
        enginesData,
        caStats,
        dmsStats,
        certificatesStats,
      ] = await Promise.all([
        fetchAndProcessCAs(),
        fetchCryptoEngines(),
        fetchCaStatsSummary(),
        fetchDmsStats(),
        // Guarded by the certificate read filter, not the CA one: a failure here
        // only blanks the "Issued Certificates" KPI instead of the whole dashboard.
        fetchCertificatesStats().catch((err: unknown) => {
          console.error('Failed to fetch certificate stats:', err);
          return null;
        }),
      ]);

      // Process CAs for timeline
      const flattenedCAs = flattenCAs(fetchedCAs);
      setAllCAs(flattenedCAs);
      setIsLoadingCAs(false);

      // Process engines
      setAllCryptoEngines(enginesData);
      setIsLoadingEngines(false);

      // Process stats for summary card
      setSummaryStats(prev => ({
        ...prev,
        certificates: certificatesStats?.total ?? null,
        cas: caStats.cas.total,
        ras: dmsStats.total,
      }));
      setIsLoadingStats(false);

    } catch (err: any) {
      const errorMessage = err.message || 'Failed to load dashboard data.';
      setErrorCAs(errorMessage);
      setErrorEngines(errorMessage);
      setErrorStats(errorMessage);
      setAllCAs([]);
      setAllCryptoEngines([]);
      setSummaryStats({ certificates: null, cas: null, ras: null, devices: null });
    } finally {
      setIsLoadingCAs(false);
      setIsLoadingEngines(false);
      setIsLoadingStats(false);
    }

    await loadDeviceStats();
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const anyTimelineError = errorCAs || errorEngines;
  const anyTimelineLoading = isLoadingCAs || isLoadingEngines;
  const isReloading = isLoadingCAs || isLoadingEngines || isLoadingStats || isLoadingDeviceStats;


  let timelineContent: React.ReactNode;
  if (anyTimelineError) {
    timelineContent = (
      <TimelinePlaceholder>
        <Alert variant="destructive" className="max-w-lg">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Error Loading Timeline Data</AlertTitle>
          <AlertDescription>
            {anyTimelineError}
            <Button variant="link" onClick={loadInitialData} className="p-0 h-auto ml-1 text-destructive hover:text-destructive/80">Try again?</Button>
          </AlertDescription>
        </Alert>
      </TimelinePlaceholder>
    );
  } else if (anyTimelineLoading) {
    timelineContent = (
      <TimelinePlaceholder>
        <BlockSkeleton label="Loading timeline data…" className="h-full" />
      </TimelinePlaceholder>
    );
  } else {
    timelineContent = <CaExpiryTimeline cas={allCAs} allCryptoEngines={allCryptoEngines} />;
  }

  return (
    <BreadcrumbPage className="space-y-8" items={[{ label: 'Home' }]}>
      <div className="flex items-center justify-start gap-2">
        <Button onClick={loadInitialData} variant="secondary" disabled={isReloading} data-tour="refresh-button">
          <RefreshCw className={cn("mr-2 h-4 w-4", isReloading && "animate-spin")} /> Refresh All
        </Button>
        <TourControl showText size="default" onStartTour={startTour} />
      </div>
      <div className="flex flex-col gap-8 xl:flex-row xl:items-stretch">
        <div className="min-w-0 flex-1" data-tour="ca-timeline">
          {timelineContent}
        </div>
        <div className="w-full xl:max-w-lg xl:flex-none" data-tour="device-chart">
          <DeviceStatusChartCard stats={deviceStats} isLoading={isLoadingDeviceStats} error={errorDeviceStats} />
        </div>
      </div>
      <div data-tour="summary-stats">
        <SummaryStatsCard stats={summaryStats} isLoading={isLoadingStats} />
      </div>

      <TourOverlay
        steps={tourSteps}
        isVisible={isTourVisible}
        onComplete={completeTour}
        onSkip={skipTour}
      />
    </BreadcrumbPage>
  );
}
