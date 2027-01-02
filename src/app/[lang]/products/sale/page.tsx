import { CollectionPage, collectionMetadata } from "../_components/collection-page";

export const generateMetadata = () => collectionMetadata("sale");

export default function Page() {
  return <CollectionPage which="sale" />;
}
