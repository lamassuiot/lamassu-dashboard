import { SiKubernetes } from 'react-icons/si';
import { cn } from '@/lib/utils';

/** Kubernetes logo shown in front of principals that represent k8s workloads. */
export function K8sWorkloadIcon({ className }: Readonly<{ className?: string }>) {
  return (
    <span title="Kubernetes workload" className="inline-flex shrink-0">
      <SiKubernetes aria-label="Kubernetes workload" className={cn('h-4 w-4 text-[#326CE5]', className)} />
    </span>
  );
}
