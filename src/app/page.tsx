import InfoSheet from "@/components/InfoSheet";
import LayerToggles from "@/components/LayerToggles";
import PersistPrefs from "@/components/PersistPrefs";
import UrlSync from "@/components/UrlSync";
import LocationBootstrap from "@/components/LocationBootstrap";
import ObjectSearch from "@/components/ObjectSearch";
import LocationPicker from "@/components/LocationPicker";
import Sky from "@/components/Sky";
import TimeControls from "@/components/TimeControls";

export default function Home() {
  return (
    <main className="fixed inset-0 bg-[#03050d]">
      <Sky />
      <PersistPrefs />
      <UrlSync />
      <LocationBootstrap />
      <div className="pointer-events-none absolute left-0 top-0 flex max-h-full flex-col gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <LocationPicker />
        <ObjectSearch />
        <InfoSheet />
      </div>
      <div className="pointer-events-none absolute right-0 top-0 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <LayerToggles />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <TimeControls />
      </div>
    </main>
  );
}
