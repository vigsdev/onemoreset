import { Suspense } from "react";
import { ProgressPage } from "@/components/oms/screens";

export default function Page() {
  return (
    <Suspense fallback={<main className="min-h-screen" />}>
      <ProgressPage />
    </Suspense>
  );
}
