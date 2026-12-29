import { AGENT_ENABLED } from '../../components/features';
import Empty from '../../components/Empty';
import ChatwithAgentScreen from './screen';

export const metadata = { title: 'Chat with Agent' };

export default function Page() {
  // No agent yet, so this pane stays empty instead of showing invented numbers.
  if (!AGENT_ENABLED) {
    return (
      <Empty
        title={"No conversation yet"}
        lead={"The agent is not built yet, so nothing has been asked and nothing has been answered."}
        will={["Your question and the agent's one-sentence answer",
        "The SQL it wrote, and the rows it came back with",
        "A six-step trace with per-step timing",
        "The widget it picked for the result shape"]}
        ready={["Warehouse loaded", "SQL guard ready", "Read-only role ready"]}
      />
    );
  }
  return <ChatwithAgentScreen />;
}
