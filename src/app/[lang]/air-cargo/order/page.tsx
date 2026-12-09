import { CargoFormPage, cargoFormMetadata } from "../../cargo/_components/form-page";

export const generateMetadata = () => cargoFormMetadata("air", "order");

export default function AirCargoOrderPage() {
  return <CargoFormPage mode="air" kind="order" />;
}
