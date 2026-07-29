import { Layers } from 'lucide-react'
import BookMasterCRUD from './BookMasterCRUD'
import { inventoryApi } from '../../services/api'

export default function CategoryMaster() {
  return (
    <BookMasterCRUD
      title="Book Categories"
      subtitle="Manage book categories used in the inventory catalog"
      icon={Layers}
      queryKey="inv-categories"
      api={{
        list: inventoryApi.categories,
        create: inventoryApi.createCategory,
        update: inventoryApi.updateCategory,
        remove: inventoryApi.deleteCategory,
      }}
      secondaryField="description"
      secondaryLabel="Description"
      secondaryPlaceholder="Optional description"
      itemLabel="Category"
      addLabel="Add Category"
    />
  )
}
