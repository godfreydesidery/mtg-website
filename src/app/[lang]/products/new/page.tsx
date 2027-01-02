import { CollectionPage, collectionMetadata } from "../_components/collection-page";

export const generateMetadata = () => collectionMetadata("new");

export default function Page() {
  return <CollectionPage which="new" />;
}
