import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FlowChart Flow - GitHub PRs for SOPs",
  description: "Import a checklist/SOP, generate a structured workflow spec, then review, comment, version, diff, and approve it asynchronously.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
