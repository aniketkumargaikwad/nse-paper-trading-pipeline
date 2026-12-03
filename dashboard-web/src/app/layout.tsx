import type { Metadata } from "next";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import Nav from "@/components/Nav";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Strategy lab", template: "%s | Strategy lab" },
  description: "Every strategy tested on NSE history, and how the best ones are doing in paper trading.",
};

// Applied before the page paints, so a saved dark/light choice never flashes.
const THEME = `try{var t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <div className="shell">
          <Nav />
          <main id="main">{children}</main>
        </div>
      </body>
    </html>
  );
}
