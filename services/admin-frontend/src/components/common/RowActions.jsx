import { Edit, Trash2 } from 'lucide-react'

// Canonical Edit/Delete icon-button pair for table rows — kept identical
// across every list page in the Admin Panel (blue pencil-in-box + red
// trash, p-1.5/rounded/size-14, no visible border). Extra per-row actions
// (e.g. "Manage copies", "Rename") stay page-specific and are passed via
// `children`, rendered before Edit/Delete.
export default function RowActions({ onEdit, onDelete, editTitle = 'Edit', deleteTitle = 'Delete', children }) {
  return (
    <div className="flex items-center gap-1">
      {children}
      {onEdit && (
        <button onClick={onEdit} title={editTitle} className="p-1.5 hover:bg-blue-50 rounded text-blue-600">
          <Edit size={14} />
        </button>
      )}
      {onDelete && (
        <button onClick={onDelete} title={deleteTitle} className="p-1.5 hover:bg-red-50 rounded text-red-500">
          <Trash2 size={14} />
        </button>
      )}
    </div>
  )
}
