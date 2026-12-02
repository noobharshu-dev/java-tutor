import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

export const metadata: Metadata = {
  title: "RootCause — Debug What You Misunderstand",
  description:
    "Adaptive cognitive diagnostic tutor that pinpoints flawed mental models from your written reasoning and schedules targeted practice.",
  openGraph: {
    title: "RootCause — Debug What You Misunderstand",
    description:
      "Adaptive cognitive diagnostic tutor that pinpoints flawed mental models from your written reasoning and schedules targeted practice.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-[#F6F3EC] text-[#1C1917] antialiased selection:bg-[#D94F2B]/15 selection:text-[#1C1917]">
        {children}
      </body>
    </html>
  );
}
