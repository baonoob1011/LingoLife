import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CafeVocabularyHoverPreview } from "../src/features/city/CafeVocabularyHoverPreview";
import { ObjectVocabCard } from "../src/features/city/ObjectVocabCard";
import { CAFE_OBJECTS } from "../src/engine/cafeObjects";
import { usePortal } from "../src/engine/Portals";
import "../src/style.css";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 600_000 } },
});

function VocabularySmokeHarness() {
  const inspectingId = usePortal((state) => state.inspectingId);
  const [showTrigger, setShowTrigger] = useState(true);
  const espressoMachine = CAFE_OBJECTS.find(
    (object) => object.id === "espresso-machine",
  );

  return (
    <>
      {showTrigger && (
        <button
          type="button"
          onClick={() => {
            if (espressoMachine)
              usePortal.setState({
                hoveredObject: espressoMachine,
                inspectingId: null,
              });
            setShowTrigger(false);
          }}
        >
          Simulate espresso machine hover
        </button>
      )}
      <CafeVocabularyHoverPreview sceneId={51} />
      {inspectingId && <ObjectVocabCard objectId={inspectingId} sceneId={51} />}
    </>
  );
}

createRoot(document.getElementById("vocabulary-smoke-root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <VocabularySmokeHarness />
    </QueryClientProvider>
  </StrictMode>,
);
