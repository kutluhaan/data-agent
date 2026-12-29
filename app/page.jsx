import Empty from '../components/Empty';
import Overview from '../components/Overview';
import { LIVE } from '../components/features';

export const metadata = { title: 'Overview' };

// The agent's scorecard. Accuracy, latency and cost come from backend/eval having
// actually run the question set -- never estimated, and never shown at all until
// a run exists to show.
export default function Page() {
  if (!LIVE.overview) {
    return (
      <Empty
        title="No agent runs yet"
        lead="This page scores the agent: how often it answers correctly, how fast, and at what cost. Nothing has been measured yet."
        will={[
          "Accuracy across the question set, version by version",
          "Median and p95 latency per question",
          "Tokens spent per correct answer",
          "How often it asks instead of guessing, and how often it blocks an unsafe request",
        ]}
        ready={["Warehouse loaded", "SQL guard tested 16/16", "57 questions written"]}
      />
    );
  }
  return <Overview />;
}
