import { CargoFormPage, cargoFormMetadata } from "../../cargo/_components/form-page";

export const generateMetadata = () => cargoFormMetadata("air", "freight");

export default function AirCargoFreightPage() {
  return <CargoFormPage mode="air" kind="freight" />;
}
