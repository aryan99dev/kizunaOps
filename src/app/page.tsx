import { Workspace } from "@/components/workspace";
import { getSnapshot } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Page() {
  const snapshot = await getSnapshot();
  return <Workspace initialSnapshot={snapshot} />;
}
