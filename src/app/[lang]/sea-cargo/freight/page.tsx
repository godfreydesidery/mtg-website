import { CargoFormPage, cargoFormMetadata } from "../../cargo/_components/form-page";

export const generateMetadata = () => cargoFormMetadata("sea", "freight");

export default function SeaCargoFreightPage() {
  return <CargoFormPage mode="sea" kind="freight" />;
}
