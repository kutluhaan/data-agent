'use client';

import { useEffect, useState } from 'react';
import ChatwithAgentView from './view';
import { initialState, getValues, loadVersions } from './logic';

export default function ChatwithAgentScreen() {
  const [state, set] = useState(initialState);
  const setState = (patch) => set((old) => ({ ...old, ...patch }));

  // The version list comes from the backend rather than being hardcoded here, so
  // adding a rung to the ablation ladder does not mean editing the frontend.
  useEffect(() => { loadVersions(setState); }, []);

  return <ChatwithAgentView v={getValues(state, setState)} />;
}
