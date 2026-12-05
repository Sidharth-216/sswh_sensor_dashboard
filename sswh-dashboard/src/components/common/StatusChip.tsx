import { AlertTriangle, CheckCircle2, CircleHelp, XCircle } from 'lucide-react'
import type { QualityStatus } from '../../lib/status'
import styles from './StatusChip.module.css'

interface StatusChipProps {
  label?: string
  status: QualityStatus
}

const statusContent = {
  good: { label: 'Good', Icon: CheckCircle2 },
  warning: { label: 'Warning', Icon: AlertTriangle },
  bad: { label: 'Bad', Icon: XCircle },
  unknown: { label: 'No reading', Icon: CircleHelp },
}

export function StatusChip({ label, status }: StatusChipProps) {
  const { Icon } = statusContent[status]
  return (
    <span
      className={`${styles['fp-chip']} ${styles[`fp-${status}`]}`}
      data-status={status}
    >
      <Icon aria-hidden="true" size={14} strokeWidth={2.2} />
      <span>{label ?? statusContent[status].label}</span>
    </span>
  )
}
