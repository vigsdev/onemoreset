import { Suspense } from "react";
import { Setup } from "@/components/oms/setup";

export default function Page() {
  return (
    <Suspense fallback={<main className="min-h-screen" />}>
      <Setup />
    </Suspense>
  );
}
