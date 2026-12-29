'use client';

import { useState } from 'react';
import ChatwithAgentView from './view';
import { initialState, getValues } from './logic';

export default function ChatwithAgentScreen() {
  const [state, set] = useState(initialState);
  const setState = (patch) => set((old) => ({ ...old, ...patch }));
  return <ChatwithAgentView v={getValues(state, setState)} />;
}
