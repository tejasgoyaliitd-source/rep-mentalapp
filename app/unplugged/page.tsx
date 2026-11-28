import type { Metadata } from "next";

import { UnpluggedScreen } from "@/components/unplugged/unplugged-screen";

export const metadata: Metadata = { title: "Unplugged rep" };

export default function Page() {
  return <UnpluggedScreen />;
}
