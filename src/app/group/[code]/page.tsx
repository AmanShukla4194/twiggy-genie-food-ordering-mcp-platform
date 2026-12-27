import { GroupOrderClient } from "@/components/GroupOrderClient";

export const dynamic = "force-dynamic";

export default async function GroupOrderPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <GroupOrderClient code={code} />;
}
