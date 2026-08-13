import useConfirmDialogStore from '../store/confirmDialogStore'

// Shared confirmation used by every "Delete" action in the Admin Panel.
// Backed by a single globally-mounted shadcn/ui (Radix) AlertDialog — see
// ConfirmDialogProvider — instead of the browser's window.confirm()/alert().
export function confirmDelete(text, opts = {}) {
  return useConfirmDialogStore.getState().request(text, opts)
}
