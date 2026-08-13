import { Trash2 } from 'lucide-react'
import useConfirmDialogStore from '../../store/confirmDialogStore'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from '../ui/alert-dialog'

// Mounted once in main.jsx alongside <Toaster/> — renders the single shared
// AlertDialog that every confirmDelete() call across the app opens.
export default function ConfirmDialogProvider() {
  const { open, title, description, confirmText, cancelText, confirm, cancel } = useConfirmDialogStore()

  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next) cancel() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-100 animate-icon-pop">
            <Trash2 className="h-6 w-6 text-red-600" />
          </div>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={cancel}>{cancelText}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={confirm}>{confirmText}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
