'use client';

import { useState } from 'react';
import DataExplorerView from './view';
import { initialState, getValues } from './logic';

export default function DataExplorerScreen() {
  const [state, set] = useState(initialState);
  const setState = (patch) => set((old) => ({ ...old, ...patch }));
  return <DataExplorerView v={getValues(state, setState)} />;
}
