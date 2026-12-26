import { ConnectivityFallback } from "../../components/ui/ConnectivityFallback";

export default function AppLoading() {
  return (
    <main className="space-y-6">
      <ConnectivityFallback variant="page" cards={4} rows={6} cols={5} />
    </main>
  );
}
