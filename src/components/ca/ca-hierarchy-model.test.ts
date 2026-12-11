import { describe, it, expect } from 'vitest'
import { buildHierarchyModel } from './ca-hierarchy-model'
import { buildKeyGraph, findCrossSignGroups } from './ca-key-graph'
import type { CA } from '@/lib/ca-data'

const size = { width: (n: number) => 100 * n, height: 50 }

function makeCa(overrides: Partial<CA> = {}): CA {
  return {
    id: 'ca', name: 'CA', status: 'active', expires: '2099-01-01T00:00:00Z', issuer: 'Self-signed',
    serialNumber: '01', keyAlgorithm: 'ECDSA (P-256)', subjectDN: { common_name: 'X' }, ...overrides,
  }
}

const ids = (roots: { id: string; children?: unknown[] }[]): unknown =>
  roots.map(r => (r.children?.length ? [r.id, ids(r.children as never)] : r.id))

describe('buildHierarchyModel', () => {
  const rootA = makeCa({ id: 'rootA', subjectKeyId: 'ka', authorityKeyId: 'ka', subjectDN: { common_name: 'A' } })
  const rootB = makeCa({ id: 'rootB', subjectKeyId: 'kb', authorityKeyId: 'kb', subjectDN: { common_name: 'B' } })
  const xA = makeCa({ id: 'x-a', issuer: 'rootA', subjectKeyId: 'kx', authorityKeyId: 'ka' })
  const xB = makeCa({ id: 'x-b', issuer: 'rootB', subjectKeyId: 'kx', authorityKeyId: 'kb' })
  const leaf = makeCa({ id: 'leaf', issuer: 'x-a', subjectKeyId: 'kl', authorityKeyId: 'kx' })
  const tree = [{ ...rootA, children: [{ ...xA, children: [leaf] }] }, { ...rootB, children: [xB] }]

  it('is the CA tree itself without groups', () => {
    const model = buildHierarchyModel(tree, [], size)

    expect(ids(model.roots)).toEqual([['rootA', [['x-a', ['leaf']]]], ['rootB', ['x-b']]])
    expect(model.groups).toEqual([])
    expect(model.plain.map(ca => ca.id)).toEqual(['rootA', 'x-a', 'leaf', 'rootB', 'x-b'])
  })

  it('pulls cross-signed CAs into one node under the first issuer and keeps every issuer edge', () => {
    const groups = findCrossSignGroups(buildKeyGraph(tree, [], []))
    const model = buildHierarchyModel(tree, groups, size)

    expect(groups.map(g => g.map(ca => ca.id).sort())).toEqual([['x-a', 'x-b']])
    expect(ids(model.roots)).toEqual([['rootA', [['group:x-a', ['leaf']]]], 'rootB'])
    expect(model.roots[0].children![0]).toMatchObject({ width: 200, height: 50 })
    expect(model.plain.map(ca => ca.id)).toEqual(['rootA', 'leaf', 'rootB'])
    expect(model.edges.map(e => e.id)).toEqual(['rootA->x-a', 'x-a->leaf', 'rootB->x-b'])
  })

  it('does not nest mutually cross-signing roots under each other', () => {
    const a = makeCa({ id: 'a', subjectKeyId: 'ka', authorityKeyId: 'ka' })
    const b = makeCa({ id: 'b', subjectKeyId: 'kb', authorityKeyId: 'kb' })
    const aByB = makeCa({ id: 'a-by-b', issuer: 'b', subjectKeyId: 'ka', authorityKeyId: 'kb' })
    const bByA = makeCa({ id: 'b-by-a', issuer: 'a', subjectKeyId: 'kb', authorityKeyId: 'ka' })
    const cas = [{ ...a, children: [bByA] }, { ...b, children: [aByB] }]
    const model = buildHierarchyModel(cas, findCrossSignGroups(buildKeyGraph(cas, [], [])), size)

    expect(model.groups).toHaveLength(2)
    expect(model.roots.length).toBeGreaterThanOrEqual(1)
    const count = (nodes: { children?: unknown[] }[]): number => nodes.reduce((sum, n) => sum + 1 + count((n.children ?? []) as never), 0)
    expect(count(model.roots)).toBe(2)
  })
})
