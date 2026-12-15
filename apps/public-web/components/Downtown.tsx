import styles from "./HomePrayer.module.css";

export function Downtown({ light }: { light: number }) {
  return (
    <span className={styles.city} aria-hidden="true">
      <span style={{ opacity: 1 - light }} />
    </span>
  );
}
