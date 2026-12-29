'use client';

import { useEffect, useState } from 'react';
import PipelineView from './view';
import { initialState, getValues, load } from './logic';

export default function PipelineScreen() {
  const [state, set] = useState(initialState);
  const setState = (patch) => set((old) => ({ ...old, ...patch }));

  useEffect(() => { load(setState); }, []);

  const v = getValues(state, setState);

  if (v.error) {
    return (
      <section style={{ background: '#fff', border: '1px solid #e8e6e3', borderLeft: '3px solid #b23a48', borderRadius: '10px', padding: '12px' }}>
        <b>The run history is not available</b>
        <div style={{ color: '#75645a', marginTop: '2px' }}>{v.error}</div>
      </section>
    );
  }
  if (!v.loaded) {
    return (
      <section style={{ background: '#fff', border: '1px solid #e8e6e3', borderRadius: '10px', padding: '12px', color: '#75645a' }}>
        Reading the run history…
      </section>
    );
  }

  return <PipelineView v={v} />;
}
