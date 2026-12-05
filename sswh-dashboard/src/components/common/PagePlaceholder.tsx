import styles from './PagePlaceholder.module.css'

interface PagePlaceholderProps {
  description: string
  title: string
}

export function PagePlaceholder({ description, title }: PagePlaceholderProps) {
  return (
    <section className={styles['fp-page']} aria-labelledby="page-title">
      <p className={styles['fp-eyebrow']}>Smart Sustainable Water Harvesting</p>
      <h1 className={styles['fp-title']} id="page-title">
        {title}
      </h1>
      <p className={styles['fp-description']}>{description}</p>
    </section>
  )
}
