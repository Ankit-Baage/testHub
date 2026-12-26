import { ConnectivityFallback } from "../components/ui/ConnectivityFallback";

export default function RootLoading() {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-16">
      <ConnectivityFallback variant="hero" />
      <div className="ui-card mt-6 space-y-4 p-6">
        <div className="ui-skeleton h-6 w-40" />
        <div className="ui-skeleton h-10 w-full" />
        <div className="ui-skeleton h-10 w-full" />
        <div className="ui-skeleton h-10 w-28" />
      </div>
    </main>
  );
}
