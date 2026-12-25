import { Suspense } from "react";
import { Home } from "@/components/oms/home";

export default function Page() {
  return (
    <Suspense fallback={<main className="min-h-screen" />}>
      <Home />
    </Suspense>
  );
}
