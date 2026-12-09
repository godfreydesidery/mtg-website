import { CargoFormPage, cargoFormMetadata } from "../../cargo/_components/form-page";

export const generateMetadata = () => cargoFormMetadata("sea", "order");

export default function SeaCargoOrderPage() {
  return <CargoFormPage mode="sea" kind="order" />;
}
