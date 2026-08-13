import { create } from 'zustand'

// Backs the imperative confirmDelete() API (src/utils/confirmDelete.js) with
// a single globally-mounted <AlertDialog/> (see ConfirmDialogProvider) —
// Radix's AlertDialog is declarative, so this store is what lets ~20 call
// sites across the app keep doing `await confirmDelete(text)` unchanged.
const useConfirmDialogStore = create((set, get) => ({
  open: false,
  title: '',
  description: '',
  confirmText: 'Yes, delete it',
  cancelText: 'Cancel',
  _resolve: null,

  request: (description, opts = {}) =>
    new Promise((resolve) => {
      set({
        open: true,
        title: opts.title || 'Delete this?',
        description,
        confirmText: opts.confirmButtonText || 'Yes, delete it',
        cancelText: 'Cancel',
        _resolve: resolve,
      })
    }),

  confirm: () => {
    get()._resolve?.(true)
    set({ open: false, _resolve: null })
  },

  cancel: () => {
    get()._resolve?.(false)
    set({ open: false, _resolve: null })
  },
}))

export default useConfirmDialogStore
