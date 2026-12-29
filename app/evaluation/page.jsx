import { AGENT_ENABLED } from '../../components/features';
import Empty from '../../components/Empty';
import EvaluationScreen from './screen';

export const metadata = { title: 'Evaluation' };

export default function Page() {
  // No agent yet, so this pane stays empty instead of showing invented numbers.
  if (!AGENT_ENABLED) {
    return (
      <Empty
        title={"Not evaluated yet"}
        lead={"The 50-question test set is written, but nothing has been run against it. Accuracy, latency and cost are measured, never estimated."}
        will={["Accuracy across the 50 questions, per version",
        "Pass or fail for each question, with the failure reason",
        "Latency, tokens and cost per correct answer",
        "A category by difficulty breakdown"]}
        ready={["50 questions loaded", "Grading is execution accuracy", "Reference SQL: not written"]}
      />
    );
  }
  return <EvaluationScreen />;
}
