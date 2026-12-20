import Image from "next/image";
import styles from "./ReceiptNotice.module.css";

export function ReceiptNotice() {
  return (
    <section id="tax-receipts" className="section" aria-labelledby="receipt-heading">
      <div className={styles.notice}>
        <Image className={styles.art} src="/brand/receipt-envelope-2026.webp"
          alt="" width={800} height={640} unoptimized />
        <div>
          <h2 id="receipt-heading">Request your <em>2026 tax receipt</em></h2>
          <p>
            In the Masjid Bilal app, open <strong>Donate</strong> and tap <strong>Request a tax receipt</strong>.
            Submit your donation details. If your email app opens, tap <strong>Send</strong>.
          </p>
          <p>Receipts will be issued in January or February.</p>
          <div className={styles.actions}>
            <a href="/download">Get the app</a>
            <a href="/brand/tax-receipts-2026.png" download>Download poster</a>
          </div>
        </div>
      </div>
    </section>
  );
}
