import { PenLine } from 'lucide-react'
import BookMasterCRUD from './BookMasterCRUD'
import { inventoryApi } from '../../services/api'

export default function AuthorMaster() {
  return (
    <BookMasterCRUD
      title="Authors"
      subtitle="Manage authors used in the inventory catalog"
      icon={PenLine}
      queryKey="inv-authors"
      api={{
        list: inventoryApi.authors,
        create: inventoryApi.createAuthor,
        update: inventoryApi.updateAuthor,
        remove: inventoryApi.deleteAuthor,
      }}
      secondaryField="bio"
      secondaryLabel="Bio"
      secondaryPlaceholder="Optional short bio"
      itemLabel="Author"
      addLabel="Add Author"
    />
  )
}
