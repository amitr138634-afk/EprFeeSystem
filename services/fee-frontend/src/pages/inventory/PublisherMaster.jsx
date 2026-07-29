import { Building2 } from 'lucide-react'
import BookMasterCRUD from './BookMasterCRUD'
import { inventoryApi } from '../../services/api'

export default function PublisherMaster() {
  return (
    <BookMasterCRUD
      title="Publishers"
      subtitle="Manage publishers used in the inventory catalog"
      icon={Building2}
      queryKey="inv-publishers"
      api={{
        list: inventoryApi.publishers,
        create: inventoryApi.createPublisher,
        update: inventoryApi.updatePublisher,
        remove: inventoryApi.deletePublisher,
      }}
      secondaryField="address"
      secondaryLabel="Address"
      secondaryPlaceholder="Optional address"
      itemLabel="Publisher"
      addLabel="Add Publisher"
    />
  )
}
