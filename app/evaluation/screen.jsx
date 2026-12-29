'use client';

import { useState } from 'react';
import EvaluationView from './view';
import { initialState, getValues } from './logic';

export default function EvaluationScreen() {
  const [state, set] = useState(initialState);
  const setState = (patch) => set((old) => ({ ...old, ...patch }));
  return <EvaluationView v={getValues(state, setState)} />;
}
