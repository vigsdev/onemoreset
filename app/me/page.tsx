import { Suspense } from "react";
import { MePage } from "@/components/oms/screens";

export default function Page() {
  return (
    <Suspense fallback={<main className="min-h-screen" />}>
      <MePage />
    </Suspense>
  );
}
