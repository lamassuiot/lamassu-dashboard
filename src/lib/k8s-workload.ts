import type { Principal } from '@/types/authz';

/** Exact marker used by Kubernetes workload principals: `k8s:workload:<component>`. */
const K8S_WORKLOAD_PATTERN = /^k8s:workload:[a-z0-9]+(?:[.-][a-z0-9]+)*$/;

/** True when the principal's name or description is exactly `k8s:workload:<component>`. */
export function isK8sWorkloadPrincipal(principal: Pick<Principal, 'name' | 'description'>): boolean {
  return [principal.name, principal.description].some(
    (value) => value !== undefined && K8S_WORKLOAD_PATTERN.test(value.trim()),
  );
}
