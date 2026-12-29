import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { DetailedProduct } from "../../engine/store/Products";
import { useEffect, useState } from "react";
import {
  brand,
  catalog,
  money,
  seats,
  stations,
  store,
  zones,
} from "../../engine/store/layout";
import { presence } from "../../engine/store/presence";
import { usePortal } from "../../engine/Portals";
import { purchase, visitMarket } from "../../infrastructure/store";
import { request } from "../../infrastructure/taxiApi";
import { listen, speak, syncWallet } from "../taxi";
import "./store.css";
const recipes = [
  [
    "Coffee",
    "Place a cup below the spout.",
    "Choose black coffee and press Brew.",
    "Collect your cup.",
  ],
  [
    "Cup Noodles",
    "Peel the lid halfway.",
    "Fill to the line with hot water.",
    "Close the lid and let it steep.",
  ],
  [
    "Instant Ramen",
    "Empty the noodles into a bowl.",
    "Add seasoning and water.",
    "Press Cook and collect the bowl.",
  ],
  [
    "Bento Box",
    "Remove the outer wrapper and vent the lid.",
    "Select the meal setting.",
    "Use caution when removing the hot tray.",
  ],
  [
    "Bottled Water",
    "Put a cup under the chute.",
    "Press the ice lever.",
    "Release the lever and add water.",
  ],
];
function answer(q: string) {
  const text = q.toLowerCase();
  const p =
    catalog.find((a) => text.includes(a.title.toLowerCase())) ??
    catalog.find((a) =>
      a.title.toLowerCase().includes(text.replace(/[?]/g, "")),
    );
  if (/ingredient|peanut|allerg/.test(text))
    return "I can't confirm allergens. Please check the ingredient label before buying.";
  if (/sale|promotion/.test(text)) return "These are regular prices today.";
  if (/recommend/.test(text))
    return "Try the Spicy Ramen in aisle 03. It's $2.25.";
  if (/heat|warm/.test(text))
    return "Of course. The microwave is beside the noodle station on the right.";
  if (/card|cash/.test(text)) return "Yes, we accept cash and cards.";
  if (!p)
    return "What are you looking for? Try asking about milk, a sandwich or bottled water.";
  return (
    p.title +
    " is in " +
    p.category +
    (p.id >= 64 ? " at the back" : " in aisle " + (Math.floor(p.id / 8) + 1)) +
    ". It costs " +
    money(p.price) +
    "."
  );
}
const total = (ids: number[]) =>
  ids.reduce((sum, id) => sum + catalog[id].price, 0);
function change(panel: string) {
  store.setState({ panel });
}

export default function StorePanel() {
  const { panel, items, owned, basket, eating } = store();
  const seat = usePortal((s) => s.seated);
  const [note, notify] = useState("");
  useEffect(() => {
    let done = false,
      timer = 0;
    async function sync() {
      const { x, z, yaw } = presence.getState();
      const current = usePortal.getState().seated;
      try {
        const result = await visitMarket({
          x,
          z,
          yaw,
          seat: current ? seats.indexOf(current) : -1,
        });
        if (done) return;
        presence.setState({ others: result.others });
        if (
          !result.accepted &&
          current &&
          current === usePortal.getState().seated
        ) {
          window.dispatchEvent(
            new KeyboardEvent("keydown", { code: "Escape" }),
          );
          notify("That seat is taken.");
        }
      } catch {
        if (!done) notify("Offline · shared seats unavailable");
      }
      if (!done) timer = window.setTimeout(sync, 400);
    }
    request()
      .then(sync)
      .catch(() => notify("Wallet offline"));
    function key(e: KeyboardEvent) {
      if (e.code === "Escape") change("");
    }
    window.addEventListener("keydown", key);
    return () => {
      done = true;
      clearTimeout(timer);
      window.removeEventListener("keydown", key);
      void visitMarket({ x: 0, z: 0, yaw: 0, seat: -2 }).catch(() => {});
      store.setState({ items: [], panel: "", basket: false, eating: "" });
    };
  }, []);
  return (
    <div className="gs">
      <div className="gsTools">
        <b>{brand}</b>
        <button onClick={() => change("Basket")}>
          {basket ? "Basket" : "Shopping list"} · {items.length} ·{" "}
          {money(total(items))}
        </button>
        <button onClick={() => change("My purchases")}>
          Bag · {owned.length}
        </button>
        <button onClick={() => change("Ask staff")}>
          {seat ? "Talk to a customer" : "Ask staff"}
        </button>
        {note}
      </div>
      {seat && (
        <div className="gsMeal">
          {eating || "Window seat"}{" "}
          {owned.map((id, i) => {
            const p = catalog[id];
            return id >= 32 && id < 48 ? null : (
              <button
                key={i}
                onClick={() =>
                  store.setState({
                    owned: owned.filter((_, j) => j !== i),
                    eating: "Enjoying " + p.title,
                  })
                }
              >
                {id >= 64 && id < 80 ? "Drink" : "Eat"} {p.title}
              </button>
            );
          })}
        </div>
      )}
      {panel && <Panel key={panel} />}
    </div>
  );
}

function Panel() {
  const { panel, items, owned, basket } = store();
  const zone = zones.find((z) => z.name === panel);
  const [product, select] = useState(zone?.items[0]);
  const [yaw, rotate] = useState(0.16);
  const [vi, translate] = useState(false);
  const [step, next] = useState(0);
  const [line, say] = useState("");
  const [text, input] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, save] = useState<Awaited<ReturnType<typeof purchase>>>();
  const recipe = recipes[stations.indexOf(panel)];
  const checkout = panel === "Checkout" || panel === "Self-checkout";
  const list = receipt?.items ?? (panel === "My purchases" ? owned : items);
  function ask(q: string) {
    const reply = answer(q);
    say(reply);
    speak(reply);
  }
  async function pay(method: string) {
    setBusy(true);
    try {
      const result = await purchase(items, method);
      save(result);
      store.setState({ items: [], owned: [...owned, ...result.items] });
      void request()
        .then(syncWallet)
        .catch(() => say("Refresh your wallet to see the balance."));
    } catch (e) {
      say(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section role="dialog" aria-label={panel}>
      <button disabled={busy} className="gsClose" onClick={() => change("")}>
        Close panel · Esc
      </button>
      <small>{brand}　/　MAPLE STREET</small>
      <h2>{receipt ? "Receipt" : panel}</h2>
      <p>To leave the store, close this panel, walk to EXIT, then press E.</p>
      {panel === "Pick up basket" && (
        <button onClick={() => store.setState({ basket: true, panel: "" })}>
          Take a basket
        </button>
      )}
      {zone && product && (
        <>
          <div
            className="gsModel"
            onPointerDown={(e) =>
              e.currentTarget.setPointerCapture(e.pointerId)
            }
            onPointerMove={(e) => {
              if (e.buttons) rotate((y) => y + e.movementX * 0.02);
            }}
          >
            <Canvas
              frameloop="demand"
              dpr={[1, 1.5]}
              camera={{ position: [0, 0, 3], fov: 38 }}
            >
              <hemisphereLight intensity={2.35} />
              <directionalLight position={[3, 4, 5]} intensity={2.7} />
              <directionalLight position={[-4, 1, -2]} intensity={3} />
              <Suspense fallback={null}>
                <DetailedProduct product={product} yaw={yaw} />
              </Suspense>
            </Canvas>
            <small>Drag to rotate</small>
          </div>
          <div className="gsGrid">
            {zone.items.map((p) => (
              <button
                key={p.id}
                aria-pressed={p.id === product.id}
                onClick={() => {
                  select(p);
                  rotate(0.16);
                  translate(false);
                }}
              >
                {p.title}
              </button>
            ))}
          </div>
          <h3>
            {product.title}　{money(product.price)}
          </h3>
          <p>
            {product.category} · {product.size}
          </p>
          <p>Could I get some {product.title.toLowerCase()}, please?</p>
          <button onClick={() => speak(product.title)}>▶ Pronounce</button>
          <button onClick={() => translate(!vi)}>
            {vi ? product.vi : "Tiếng Việt"}
          </button>
          <button
            className="gsBuy"
            disabled={items.length >= 60}
            onClick={() =>
              store.setState({ basket: true, items: [...items, product.id] })
            }
          >
            {basket ? "Add to basket" : "Take basket & add"} ·{" "}
            {items.filter((i) => i === product.id).length}
          </button>
        </>
      )}
      {(checkout || panel === "Basket" || panel === "My purchases") && (
        <>
          {receipt && (
            <p>
              #{receipt.revision} · Paid by {receipt.method}
            </p>
          )}
          {!list.length && <p>Nothing here yet.</p>}
          {[...new Set(list)].map((id) => (
            <p key={id}>
              {catalog[id].title} × {list.filter((x) => x === id).length} ·{" "}
              {money(catalog[id].price)} each{" "}
              {!receipt && panel !== "My purchases" && (
                <button
                  disabled={busy}
                  onClick={() =>
                    store.setState({
                      items: items.filter((_, i) => i !== items.indexOf(id)),
                    })
                  }
                >
                  Remove
                </button>
              )}
            </p>
          ))}
          <h3>Total　{money(receipt?.total ?? total(list))}</h3>
          {checkout &&
            !receipt &&
            !!items.length &&
            (panel === "Checkout" && step < 2 ? (
              <>
                <p>
                  {step
                    ? "Would you like a bag?"
                    : "Did you find everything you needed?"}
                </p>
                <button onClick={() => next(step + 1)}>
                  {step ? "Yes, please." : "Yes, thank you."}
                </button>
              </>
            ) : (
              ["Cash", "Card"].map((method) => (
                <button
                  disabled={busy}
                  key={method}
                  onClick={() => pay(method)}
                >
                  Pay by {method}
                </button>
              ))
            ))}
        </>
      )}
      {recipe && (
        <>
          <p>
            {recipe[0]} · {step < 3 ? recipe[step + 1] : "Ready to enjoy!"}
          </p>
          {step < 3 && (
            <button
              onClick={() => {
                const i = owned.findIndex(
                  (id) =>
                    catalog[id].title === recipe[0] ||
                    (panel === "Use microwave" && id >= 80 && id < 88),
                );
                if (i < 0) {
                  say("Please purchase " + recipe[0] + " first.");
                  return;
                }
                next(step + 1);
                if (step === 2)
                  store.setState({
                    eating: "Prepared " + catalog[owned[i]].title,
                  });
              }}
            >
              Step {step + 1} · Continue
            </button>
          )}
        </>
      )}
      {panel.startsWith("Ask") && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <p>How can I help you?</p>
          <input
            placeholder="Where can I find milk?"
            value={text}
            onChange={(e) => input(e.target.value)}
          />
          <button>Ask</button>
          <button type="button" onClick={() => listen(ask, say)}>
            Mic
          </button>
        </form>
      )}
      {line && <p>{line}</p>}
    </section>
  );
}
