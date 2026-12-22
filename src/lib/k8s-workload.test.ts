import { describe, it, expect } from 'vitest'
import { isK8sWorkloadPrincipal } from './k8s-workload'

describe('isK8sWorkloadPrincipal', () => {
  it.each([
    'authz', 'ca', 'kms', 'va', 'device-manager', 'dms-manager', 'alerts', 'aws-connector-test',
  ])('matches description k8s:workload:%s', (component) => {
    expect(isK8sWorkloadPrincipal({ name: 'X Workload (k8s resource)', description: `k8s:workload:${component}` })).toBe(true)
  })

  it('matches the pattern in the name', () => {
    expect(isK8sWorkloadPrincipal({ name: 'k8s:workload:ca' })).toBe(true)
  })

  it.each([
    'k8s:workload:',
    'k8s:workload:ca extra',
    'prefix k8s:workload:ca',
    'k8s:workload:CA!',
    'k8s:job:ca',
  ])('rejects %s', (value) => {
    expect(isK8sWorkloadPrincipal({ name: 'CA Workload (k8s resource)', description: value })).toBe(false)
  })

  it('rejects principals without description', () => {
    expect(isK8sWorkloadPrincipal({ name: 'CA Workload (k8s resource)' })).toBe(false)
  })
})
