import { AGENT_ENABLED } from '../../components/features';
import Empty from '../../components/Empty';
import PipelineScreen from './screen';

export const metadata = { title: 'Pipeline' };

export default function Page() {
  // No agent yet, so this pane stays empty instead of showing invented numbers.
  if (!AGENT_ENABLED) {
    return (
      <Empty
        title={"No run yet"}
        lead={"The six-step graph runs per question. No question has been asked, so there is no trace to show."}
        will={["Understand, Find Tables, Write SQL, Guard and Run, Check, Pick Widget",
        "Pass, repair or block status for every step",
        "The SQL repair loop, up to two attempts",
        "The result shape and the widget spec it produced"]}
        ready={["Guard tested 16/16", "Read-only transactions", "Repair loop designed"]}
      />
    );
  }
  return <PipelineScreen />;
}
