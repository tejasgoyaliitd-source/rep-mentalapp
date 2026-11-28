import type { Metadata } from "next";

import { FitnessScreen } from "@/components/fitness/fitness-screen";

export const metadata: Metadata = { title: "Thinking fitness" };

export default function Page() {
  return <FitnessScreen />;
}
