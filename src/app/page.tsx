import { ControlTower } from "@/components/ControlTower";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ mock?: string }>;
}) {
  const params = await searchParams;
  const initialMockMode = params.mock === "1";
  return <ControlTower initialMockMode={initialMockMode} />;
}
