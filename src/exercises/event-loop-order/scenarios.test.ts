import { describe, expect, it } from 'vitest';

import { scenarios, scenariosFor } from './scenarios.ts';

describe('scenario registry', () => {
  it('has unique ids', () => {
    const ids = scenarios.map((scenario) => scenario.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('declares at least one environment and a code mirror for every scenario', () => {
    for (const scenario of scenarios) {
      expect(scenario.environments.length).toBeGreaterThan(0);
      expect(scenario.code.trim().length).toBeGreaterThan(0);
    }
  });

  it('keeps the Node-only nextTick scenario out of the browser set', () => {
    const browserIds = scenariosFor('browser').map((scenario) => scenario.id);

    expect(browserIds).not.toContain('11-node-next-tick');
  });

  it('keeps browser-only scenarios out of the Node set', () => {
    const nodeIds = scenariosFor('node').map((scenario) => scenario.id);

    expect(nodeIds).not.toContain('13-animation-frames');
    expect(nodeIds).not.toContain('14-message-channel');
    expect(nodeIds).toContain('11-node-next-tick');
  });

  it('preserves registry order when filtering', () => {
    const nodeIds: readonly string[] = scenariosFor('node').map((scenario) => scenario.id);
    const registryOrder = scenarios
      .filter((scenario) => nodeIds.includes(scenario.id))
      .map((scenario) => scenario.id);

    expect(nodeIds).toEqual(registryOrder);
  });
});
