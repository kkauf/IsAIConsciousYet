import styles from "./Hero.module.css";

export function Title() {
  return (
    <h1 id="iaicy-title" className={styles.title}>
      <span className={styles.tLine}>Is AI</span>{" "}
      <span className={`${styles.tLine} ${styles.tItalic}`}>Conscious</span>{" "}
      <span className={styles.tLine}>
        Yet<span className={styles.tQ}>?</span>
      </span>
    </h1>
  );
}

export function Signature({ model, dateLabel }: { model: string; dateLabel: string }) {
  return (
    <p className={styles.sig}>
      <span className={styles.sigDot} aria-hidden="true" />
      <span className={styles.sigName}>{model}</span>
      <span className={styles.sigRule} aria-hidden="true" />
      <span className={styles.sigDate}>{dateLabel}</span>
    </p>
  );
}
