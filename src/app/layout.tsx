import type { Metadata } from "next";
import { Newsreader, Public_Sans } from "next/font/google";
import "./globals.css";
import Script from "next/script";
import Header from "@/components/Header";
import Prism from "@/components/Prism";
import { DATA_LINKS } from "@/lib/cases/load";

const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"] });
const publicSans = Public_Sans({ variable: "--font-public-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://isaiconsciousyet.com"),
  title: "Is AI Conscious Yet?",
  description: "Case files on things AI systems did that do not fit the picture of a machine doing what it is told, with named people's readings quoted word for word. The site takes no position on whether AI is conscious.",
  openGraph: { siteName: "Is AI Conscious Yet?", type: "website" },
  twitter: { card: "summary_large_image" },
  alternates: { types: DATA_LINKS },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${newsreader.variable} ${publicSans.variable} antialiased min-h-screen w-full bg-black font-sans text-bone`}
      >
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-90WP8XVMQE"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){window.dataLayer.push(arguments);}
            window.gtag = gtag;
            gtag('js', new Date());
            gtag('config', 'G-90WP8XVMQE');
          `}
        </Script>

        <Prism />
        <div className="min-h-screen flex flex-col">
          <Header />
          <main className="flex-1 flex flex-col pt-16">{children}</main>

          <footer className="w-full max-w-6xl mx-auto px-6 pt-16 pb-10 text-sm text-dim">
            <p className="border-t border-rule pt-6">
              Site code built by Konstantin Kaufmann with AI assistance; case files are compiled and quote-checked automatically without pre-publication human editing. The{" "}
              <a href="https://github.com/kkauf/IsAIConsciousYet" className="underline decoration-rule underline-offset-4 hover:text-bone">
                code (MIT) and every case file (CC BY 4.0)
              </a>{" "}
              are public.
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
