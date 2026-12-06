import Sky from "@/components/Sky";
import TimeControls from "@/components/TimeControls";

export default function Home() {
  return (
    <main className="fixed inset-0 bg-[#03050d]">
      <Sky />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <TimeControls />
      </div>
    </main>
  );
}
