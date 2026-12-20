import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "TripSplit — Travel together. Settle smarter.",
    template: "%s · TripSplit",
  },
  description:
    "Keep shared trip expenses clear with exact-paisa splits, itemized GST and simple settlements.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
