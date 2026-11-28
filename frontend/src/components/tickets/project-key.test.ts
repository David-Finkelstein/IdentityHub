import { describe, expect, it } from 'vitest';
import { formatProjectOption, resolveProjectKey } from './project-key';

const projects = [
  { key: 'SEC', name: 'Security' },
  { key: 'OPS', name: 'Platform Ops' },
];

describe('project-key helpers', () => {
  it('formats option labels', () => {
    expect(formatProjectOption(projects[0])).toBe('SEC — Security');
  });

  it('resolves datalist composite values', () => {
    expect(resolveProjectKey('SEC — Security', projects)).toBe('SEC');
  });

  it('resolves raw keys and names', () => {
    expect(resolveProjectKey('OPS', projects)).toBe('OPS');
    expect(resolveProjectKey('Security', projects)).toBe('SEC');
  });

  it('passes through unknown typed keys', () => {
    expect(resolveProjectKey('CUSTOM', projects)).toBe('CUSTOM');
  });
});