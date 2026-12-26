import { preload } from "react-dom";
import styles from "./season-greetings.module.css";
import SeasonGreetingsEffects from "./season-greetings-effects";

const pageUrl = "https://www.cropptechcommercestore.com/season-greetings";
const shareMessage = `🎄 Season’s Greetings from CroppTech Commerce Store! 🎁✨

May your Christmas be filled with joy, love and beautiful moments. Thank you for being part of our journey. We wish you a wonderful festive season and a New Year filled with happiness, growth and success.

Celebrate the season with us: ${pageUrl}`;

export const metadata = {
  title: "Season’s Greetings | CroppTech Commerce Store",
  description: "A festive season greeting from CroppTech Commerce Store. Wishing you joy, love and a beautiful New Year.",
  alternates: { canonical: pageUrl },
  openGraph: {
    title: "Season’s Greetings from CroppTech Commerce Store",
    description: "Warm wishes for a joyful Christmas and a beautiful New Year. With love, CroppTech Commerce Store.",
    url: pageUrl,
    siteName: "CroppTech Commerce Store",
    type: "website"
  },
  twitter: {
    card: "summary",
    title: "Season’s Greetings | CroppTech Commerce Store",
    description: "Warm festive wishes from CroppTech Commerce Store."
  }
};

export default function SeasonGreetingsPage() {
  // Start fetching the first instrumental while the greeting page is rendering.
  preload("https://commons.wikimedia.org/wiki/Special:Redirect/file/We_Wish_you_a_Merry_Christmas_(ISRC_USUAN1100369).mp3", { as: "audio", crossOrigin: "anonymous" });
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  return (
    <main className={styles.page}>
      <SeasonGreetingsEffects />
      <div className={styles.brand} aria-label="CroppTech Commerce Store"><span className={styles.brandName}>CroppTech</span><span className={styles.brandDescriptor}>Commerce Store</span></div>
      <section className={styles.card}>
        <div className={styles.christmasIcons} aria-label="Christmas tree and gift">
          <span aria-hidden="true">🎄</span>
          <span className={styles.iconSparkle} aria-hidden="true">✦</span>
          <span aria-hidden="true">🎁</span>
        </div>
        <p className={styles.eyebrow}>WITH WARMEST WISHES</p>
        <h1>Season’s<br /><em>Greetings.</em></h1>
        <div className={styles.rule} />
        <p className={styles.message}>
          May this festive season bring you joy, peace and beautiful moments
          with the people who matter most.
        </p>
        <p className={styles.message}>
          Thank you for being part of our journey. Your support means so much
          to us, and we look forward to sharing more beauty, elegance and
          exclusively bespoke designs with you.
        </p>
        <p className={styles.wish}>Merry Christmas &amp; a Prosperous New Year.</p>
        <p className={styles.signature}>With love, <strong>CroppTech Commerce Store</strong></p>
        <div className={styles.actions}>
          <a className={styles.share} href={whatsappUrl} target="_blank" rel="noreferrer">SHARE GREETINGS ↗</a>
          <a className={styles.visit} href="/">VISIT OUR STORE</a>
        </div>
      </section>
      <footer className={styles.footer}>
        BESPOKE LINEN, TAILORED FOR YOU · CROPPTECH COMMERCE STORE
        <span className={styles.musicCredit}>Christmas instrumental: Kevin MacLeod · New Year instrumental: John Bartmann</span>
      </footer>
    </main>
  );
}
