import { describe, expect, it } from 'vitest';

import { runScenario } from './harness.ts';
import { scenarios, scenariosFor } from './scenarios.ts';
import { runSimulation } from './sim/engine.ts';
import { simScripts } from './sim/sim-scripts.ts';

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

  it('keeps every label bank alphabetized', () => {
    for (const scenario of scenarios) {
      expect(scenario.labels).toEqual([...scenario.labels].sort());
    }
  });

  it('includes every label that actually runs in the label bank', async () => {
    for (const scenario of scenariosFor('browser')) {
      const { logs } = runSimulation(simScripts[scenario.id]);
      for (const label of logs) {
        expect(scenario.labels, `${scenario.id} bank is missing '${label}'`).toContain(label);
      }
    }

    // Node-only scenarios have no sim script; check against real execution.
    const nextTick = scenarios.find((scenario) => scenario.id === '11-node-next-tick');
    expect(nextTick).toBeDefined();
    if (nextTick !== undefined) {
      const events = await runScenario(nextTick.run);
      for (const label of events) {
        expect(nextTick.labels).toContain(label);
      }
    }
  });

  it('preserves registry order when filtering', () => {
    const nodeIds: readonly string[] = scenariosFor('node').map((scenario) => scenario.id);
    const registryOrder = scenarios
      .filter((scenario) => nodeIds.includes(scenario.id))
      .map((scenario) => scenario.id);

    expect(nodeIds).toEqual(registryOrder);
  });
});
