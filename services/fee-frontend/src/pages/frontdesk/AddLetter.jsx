import { useQuery } from '@tanstack/react-query'
import { Mail } from 'lucide-react'
import { frontdeskApi } from '../../services/api'
import HRMCandidateTable from './HRMCandidateTable'

export default function AddLetter() {
  const { data: candidates = [], isLoading } = useQuery({
    queryKey: ['hrm-candidates', { interview_status: 'scheduled' }],
    queryFn: () => frontdeskApi.hrmCandidates({ interview_status: 'scheduled' }).then(r => r.data.results || r.data),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="page-icon"><Mail size={20} /></div>
        <div>
          <h1 className="page-title">Add Letter</h1>
          <p className="page-sub">Candidates with an interview scheduled — mark the outcome as Selected or Rejected</p>
        </div>
      </div>

      <HRMCandidateTable
        candidates={candidates}
        isLoading={isLoading}
        selectMode="decision"
        queryKey={['hrm-candidates', { interview_status: 'scheduled' }]}
      />
    </div>
  )
}
