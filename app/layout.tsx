import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { TooltipProvider } from "@/components/ui/tooltip";
import { RepositoryProvider } from "@/lib/db/provider";

import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const ENTERED_SCRIPT = `try{var s=localStorage;var e=s.getItem("reps:data-mode")==="demo";for(var i=0;!e&&i<s.length;i++){var k=s.key(i)||"";if(k.indexOf("sb-")===0&&k.slice(-11)==="-auth-token")e=true}if(e)document.documentElement.dataset.entered="1"}catch(_){}`;

export const metadata: Metadata = {
  title: {
    default: "Reps: a gym for your thinking",
    template: "%s · Reps",
  },
  description: "Do one rep of your own thinking first, then get AI help.",
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} antialiased`} suppressHydrationWarning>
      <head>
        {/* Before first paint: mark returning visitors so "/" shows the gym skeleton, not the landing. */}
        <script dangerouslySetInnerHTML={{ __html: ENTERED_SCRIPT }} />
      </head>
      <body>
        <RepositoryProvider>
          <TooltipProvider delayDuration={150}>
            <AppShell>{children}</AppShell>
          </TooltipProvider>
        </RepositoryProvider>
        <Toaster
          theme="light"
          position="top-center"
          toastOptions={{
            classNames: {
              toast:
                "!rounded-xl !border-border !bg-surface !text-foreground !shadow-card !font-sans",
            },
          }}
        />
      </body>
    </html>
  );
}
