import Empty from '../components/Empty';

export const metadata = { title: 'Overview' };

// This page is the agent's scorecard. There is no agent yet, so it stays empty.
// Accuracy, latency and cost go here only once they have been measured by
// backend/eval against the 50-question set -- never estimated.
export default function Page() {
  return (
    <Empty
      title="No agent runs yet"
      lead="This page scores the agent: how often it answers correctly, how fast, and at what cost. The agent is not built yet, so there is nothing to score."
      will={[
        "Accuracy across the 50-question test set, version by version",
        "Median and p95 latency per question",
        "Tokens and cost per correct answer",
        "How often it asks instead of guessing, and how often it blocks an unsafe request",
      ]}
      ready={["Warehouse loaded", "SQL guard tested 16/16", "50 questions written"]}
    />
  );
}
