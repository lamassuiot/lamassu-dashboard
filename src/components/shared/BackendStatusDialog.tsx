
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from "@/components/ui/button";
import { Skeleton } from '@/components/ui/skeleton';
import { RefreshCw } from "lucide-react";
import { apiFetch } from '@/lib/api-client';
import {
    get_KMS_API_BASE_URL,
    get_AUTHZ_API_BASE_URL,
    get_CA_API_BASE_URL,
    get_DEV_MANAGER_API_BASE_URL,
    get_DMS_MANAGER_API_BASE_URL,
    get_ALERTS_API_BASE_URL,
    get_VA_API_BASE_URL
} from '@/lib/api-domains';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { DateDisplay } from '@/components/shared/DateDisplay';

interface ServiceStatus {
    name: string;
    url: string;
    status: 'ok' | 'error' | 'loading';
    version?: string;
    build?: string;
    build_time?: string;
    errorDetails?: string;
}

const servicesToCheck = [
    { name: 'KMS Service', url: get_KMS_API_BASE_URL() },
    { name: 'CA Service', url: get_CA_API_BASE_URL() },
    { name: 'Device Manager', url: get_DEV_MANAGER_API_BASE_URL() },
    { name: 'DMS Manager', url: get_DMS_MANAGER_API_BASE_URL() },
    { name: 'Alerts Service', url: get_ALERTS_API_BASE_URL() },
    { name: 'Validation Authority', url: get_VA_API_BASE_URL() },
    { name: 'Authorization Service', url: get_AUTHZ_API_BASE_URL() },
];

function StatusDot({ status }: { status: ServiceStatus['status'] }) {
    if (status === 'loading') {
        return <Skeleton className="h-2 w-2 rounded-full" />;
    }
    if (status === 'ok') {
        return (
            <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
        );
    }
    return <span className="inline-flex rounded-full h-2 w-2 bg-destructive" />;
}

export const BackendStatusContent: React.FC = () => {
    const [statuses, setStatuses] = useState<ServiceStatus[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [lastChecked, setLastChecked] = useState<Date | null>(null);

    const fetchStatuses = useCallback(async () => {
        setIsLoading(true);
        setStatuses(servicesToCheck.map(s => ({ ...s, status: 'loading' })));

        await Promise.all(
            servicesToCheck.map(async (service): Promise<ServiceStatus> => {
                let result: ServiceStatus;
                try {
                    const healthCheckUrl = `${service.url.substring(0, service.url.lastIndexOf('/'))}/health`;
                    const response = await apiFetch(healthCheckUrl);

                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status} ${response.statusText}`);
                    }

                    const data = await response.json();

                    if (data.health === false) {
                        result = {
                            ...service,
                            status: 'error',
                            version: data.version,
                            build: data.build,
                            build_time: data.build_time,
                            errorDetails: 'Service reported unhealthy',
                        };
                    } else {
                        result = {
                            ...service,
                            status: 'ok',
                            version: data.version,
                            build: data.build,
                            build_time: data.build_time,
                        };
                    }
                } catch (error: any) {
                    result = {
                        ...service,
                        status: 'error',
                        errorDetails: error.message || 'Connection failed',
                    };
                }
                setStatuses(current => current.map(item => item.name === service.name ? result : item));
                return result;
            })
        );

        setLastChecked(new Date());
        setIsLoading(false);
    }, []);

    useEffect(() => {
        fetchStatuses();
    }, [fetchStatuses]);

    const operational = statuses.filter(s => s.status === 'ok').length;
    const total = statuses.length;
    const checked = statuses.filter(s => s.status !== 'loading').length;

    const columns = "grid grid-cols-[20px_1fr_110px_90px_220px] items-center gap-x-3 px-5";

    return (
        <section className="border-t pb-3">
            <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2.5">
                <div className="flex items-baseline gap-2">
                    <h3 className="text-sm font-semibold text-foreground">Backend Services</h3>
                    <span className="text-xs text-muted-foreground" role="status">
                        {isLoading ? `Checking services… ${checked} / ${total}` : `${operational} / ${total} operational`}
                    </span>
                    {!isLoading && lastChecked && (
                        <span className="text-xs text-muted-foreground/70">· checked {format(lastChecked, 'HH:mm:ss')}</span>
                    )}
                </div>
                <Button variant="outline" size="sm" onClick={fetchStatuses} disabled={isLoading}>
                    <RefreshCw className={cn("h-3 w-3 mr-1.5", isLoading && "animate-spin")} />
                    Refresh
                </Button>
            </div>
            <div className="overflow-x-auto">
                <div className="min-w-[640px]">
                    <div className={cn(columns, "py-1.5 bg-muted/40 border-y border-border")}>
                        <div />
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">Service</span>
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">Version</span>
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">Commit</span>
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">Built</span>
                    </div>

                    <div className="divide-y divide-border border-b border-border">
                        {statuses.map(service => (
                            <div
                                key={service.name}
                                className={cn(columns, "min-h-10 py-2", service.status === 'error' && "bg-destructive/5")}
                            >
                                <div className="flex items-center" aria-label={`${service.name}: ${service.status}`}>
                                    <StatusDot status={service.status} />
                                </div>

                                <div className="min-w-0">
                                    <p className="truncate text-sm font-medium" title={service.url}>{service.name}</p>
                                    {service.errorDetails && (
                                        <p className="truncate text-xs text-destructive" title={service.errorDetails}>{service.errorDetails}</p>
                                    )}
                                </div>

                                <div>
                                    {service.status === 'loading'
                                        ? <Skeleton className="h-5 w-12" />
                                        : service.version
                                            ? <span className="font-mono text-sm text-foreground">{service.version}</span>
                                            : <span className="text-sm text-muted-foreground">—</span>
                                    }
                                </div>

                                <div>
                                    {service.status === 'loading'
                                        ? <Skeleton className="h-5 w-14" />
                                        : service.build
                                            ? <span className="font-mono text-sm text-foreground" title={service.build}>{service.build.substring(0, 7)}</span>
                                            : <span className="text-sm text-muted-foreground">—</span>
                                    }
                                </div>

                                <div>
                                    {service.status === 'loading'
                                        ? <Skeleton className="h-5 w-40" />
                                        : service.build_time
                                            ? <DateDisplay date={service.build_time} showRelative className="flex-row items-baseline gap-2 whitespace-nowrap text-sm" relativeClassName="text-xs" />
                                            : <span className="text-sm text-muted-foreground">—</span>
                                    }
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
};
