/**
 * SPOILERS. Prints the actual execution order of every scenario.
 *
 * Run with: pnpm reveal:event-loop
 * (See SOLUTIONS.md for the explanations behind each order.)
 */
import { runScenario } from './harness.ts';
import { scenariosFor } from './scenarios.ts';

console.log('=== SPOILERS: actual execution orders (Node scenarios) ===');

for (const scenario of scenariosFor('node')) {
  const events = await runScenario(scenario.run);

  console.log(`\n${scenario.id} — ${scenario.title}`);
  for (const [index, label] of events.entries()) {
    console.log(`  ${String(index + 1).padStart(2)}. ${label}`);
  }
}
