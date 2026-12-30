import { ResultsFallback } from "../../_components/results";

export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 lg:py-8">
      <ResultsFallback />
    </div>
  );
}
