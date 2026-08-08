// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { PredictionBuilder } from './PredictionBuilder.tsx';

function Harness({ labels }: { readonly labels: readonly string[] }): React.JSX.Element {
  const [prediction, setPrediction] = useState<readonly string[]>([]);
  return <PredictionBuilder labels={labels} prediction={prediction} onChange={setPrediction} />;
}

const isDisabled = (element: HTMLElement): boolean => (element as HTMLButtonElement).disabled;

describe('PredictionBuilder', () => {
  it('appends bank labels to the prediction in click order', () => {
    render(<Harness labels={['alpha', 'beta', 'gamma']} />);

    fireEvent.click(screen.getByRole('button', { name: "Add 'beta' to prediction" }));
    fireEvent.click(screen.getByRole('button', { name: "Add 'alpha' to prediction" }));

    const steps = screen.getAllByRole('button', { name: /Remove '/ });
    expect(steps.map((step) => step.textContent)).toEqual(['beta ×', 'alpha ×']);
  });

  it('disables a bank label once it is used', () => {
    render(<Harness labels={['alpha', 'beta']} />);

    const alphaChip = screen.getByRole('button', { name: "Add 'alpha' to prediction" });
    fireEvent.click(alphaChip);

    expect(isDisabled(alphaChip)).toBe(true);
  });

  it('removes a step when clicked and frees its bank label', () => {
    render(<Harness labels={['alpha', 'beta']} />);

    fireEvent.click(screen.getByRole('button', { name: "Add 'alpha' to prediction" }));
    fireEvent.click(screen.getByRole('button', { name: "Add 'beta' to prediction" }));
    fireEvent.click(screen.getByRole('button', { name: "Remove 'alpha' from prediction" }));

    const steps = screen.getAllByRole('button', { name: /Remove '/ });
    expect(steps.map((step) => step.textContent)).toEqual(['beta ×']);
    expect(
      isDisabled(screen.getByRole('button', { name: "Add 'alpha' to prediction" })),
    ).toBe(false);
  });

  it('lets a bank label go unused — the trap scenarios depend on it', () => {
    render(<Harness labels={['runs', 'never runs']} />);

    fireEvent.click(screen.getByRole('button', { name: "Add 'runs' to prediction" }));

    const steps = screen.getAllByRole('button', { name: /Remove '/ });
    expect(steps).toHaveLength(1);
    expect(
      isDisabled(screen.getByRole('button', { name: "Add 'never runs' to prediction" })),
    ).toBe(false);
  });
});
