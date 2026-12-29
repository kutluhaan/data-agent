'use client';

import { useState } from 'react';
import PipelineView from './view';
import { initialState, getValues } from './logic';

export default function PipelineScreen() {
  const [state, set] = useState(initialState);
  const setState = (patch) => set((old) => ({ ...old, ...patch }));
  return <PipelineView v={getValues(state, setState)} />;
}
