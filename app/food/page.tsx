import { Suspense } from "react";
import { FoodPage } from "@/components/oms/screens";

export default function Page() {
  return (
    <Suspense fallback={<main className="min-h-screen" />}>
      <FoodPage />
    </Suspense>
  );
}
