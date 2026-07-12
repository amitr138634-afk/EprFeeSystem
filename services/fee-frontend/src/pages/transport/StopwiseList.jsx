import { Building2 } from 'lucide-react'
import TransportUsageReport from './TransportUsageReport'

export default function StopwiseList() {
  return (
    <TransportUsageReport
      icon={Building2}
      title="Stop-wise List"
      subtitle="Pick a stop to see which students board there — filter further by class or section"
      showStopFilter
    />
  )
}
