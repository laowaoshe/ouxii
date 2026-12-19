import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import Lenis from "lenis";
import { LiquidMetal } from "@paper-design/shaders-react";
import {
  ArrowDown,
  ArrowUpRight,
  ArrowRight,
  Check,
  Menu,
  X,
  Heart,
  Star,
  ShieldCheck,
  MessageCircle,
  MapPin,
  Video,
  Navigation,
  UserRound,
  Mail,
} from "lucide-react";
import { db, empty, type Profile } from "./data";
import { glassMap } from "./glass";
const Scene = lazy(() => import("./Scene")),
  Member = lazy(() => import("./Member"));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fx =
  !reduced &&
  navigator.hardwareConcurrency > 2 &&
  !!document
    .createElement("canvas")
    .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
const map = glassMap();
export function Logo() {
  return (
    <span className="brand">
      <span className="mark">
        {fx && (
          <LiquidMetal
            shape="none"
            width={44}
            height={44}
            colorTint="#ff5031"
            colorBack="#00000000"
            speed={0.45}
            repetition={2}
            fit="contain"
          />
        )}
      </span>
      Ouxi
    </span>
  );
}
function Google() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.19 3.32v2.77h3.57c2.09-1.92 3.26-4.76 3.26-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77C14.73 18.23 13.48 18.6 12 18.6c-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.07a6.6 6.6 0 0 1 0-4.14V7.09H2.15a11 11 0 0 0 0 9.82Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.4c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.53 10.53 0 0 0 12 1a11 11 0 0 0-9.85 6.09l3.69 2.84C6.71 7.33 9.14 5.4 12 5.4Z"
      />
    </svg>
  );
}
function Sound() {
  const [on, set] = useState(false);
  useEffect(() => {
    if (!on) return;
    const ctx = new AudioContext(),
      gain = ctx.createGain();
    gain.connect(ctx.destination);
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.025, ctx.currentTime + 1);
    [110, 110.4, 164.81, 220, 277.18, 329.63].forEach((f) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = f;
      osc.connect(gain);
      osc.start();
    });
    return () => {
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
      setTimeout(() => ctx.close(), 350);
    };
  }, [on]);
  return (
    <button
      className={"sound " + (on ? "playing" : "")}
      onClick={() => set(!on)}
    >
      <span>
        {[6, 14, 21, 10, 17, 7].map((i) => (
          <i key={i} style={{ height: i, animationDelay: i * -0.08 + "s" }} />
        ))}
      </span>
      Sound {on ? "on" : "off"}
    </button>
  );
}
const steps = [
  [Mail, "Sign in with Google", "One tap to start, or use an email link."],
  [
    UserRound,
    "Set up your profile",
    "Your photos, your interests, a little about you.",
  ],
  [
    Navigation,
    "Meet people near you",
    "Find someone in your city and see where it goes.",
  ],
] as const;
const features = [
  [MapPin, "Closer by", "Discover people in your city or set your own radius."],
  [
    ShieldCheck,
    "Real profiles",
    "Google or email verification to join. Selfie checks coming soon.",
  ],
  [Video, "Video intros", "Let your voice and energy do the talking."],
  [
    MessageCircle,
    "Private chat",
    "Only mutual matches can start a conversation.",
  ],
] as const;
const links = ["How it works", "Features", "Pricing"];
function Landing({ preview }: { preview: () => void }) {
  const [modal, show] = useState(""),
    [menu, toggle] = useState(false),
    [notice, say] = useState(""),
    [busy, wait] = useState(false);
  const progress = useRef(0),
    dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (reduced) return;
    const lenis = new Lenis({ autoRaf: true, anchors: true, lerp: 0.095 });
    lenis.on("scroll", (e) => (progress.current = e.progress));
    return () => lenis.destroy();
  }, []);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
    say("");
  }, [modal]);
  async function login(email?: string) {
    if (!db) {
      show("Continue with Google");
      return;
    }
    wait(true);
    try {
      const redirectTo = location.origin + location.pathname;
      const { error } = email
        ? await db.auth.signInWithOtp({
            email,
            options: {
              emailRedirectTo: redirectTo,
              shouldCreateUser: modal !== "Log in",
            },
          })
        : await db.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo },
          });
      if (error) throw error;
      if (email) say("Check your email for a secure sign-in link.");
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const actions = (
    <div className="actions">
      <button className="pill white" disabled={busy} onClick={() => login()}>
        <Google />
        Continue with Google
      </button>
      <button className="glass pill" onClick={() => show("Sign up")}>
        Sign up <ArrowUpRight size={19} />
      </button>
    </div>
  );
  const nav = links.map((l, i) => (
    <a key={l} onClick={() => toggle(false)} href={"#s" + i}>
      {l}
    </a>
  ));
  return (
    <main
      id="top"
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== "mouse") return;
        const card = (e.target as Element).closest<HTMLElement>(
          "article,.pill",
        );
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--x", `${e.clientX - rect.x}px`);
        card.style.setProperty("--y", `${e.clientY - rect.y}px`);
      }}
    >
      <div className={fx ? "back" : "back still"}>
        {fx && (
          <Suspense fallback={<div className="still" />}>
            <Scene progress={progress} />
          </Suspense>
        )}
      </div>
      <section className="hero">
        <header>
          <a href="#top">
            <Logo />
          </a>
          <nav className="glass">{nav}</nav>
          <div className="flex items-center gap-4">
            <button className="pill glass login" onClick={() => show("Log in")}>
              Log in <ArrowUpRight size={17} />
            </button>
            <button
              className="md:hidden"
              aria-label="Menu"
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
          {menu && <aside className="panel glass">{nav}</aside>}
        </header>
        <motion.div
          className="copy"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="eyebrow">
            <b />
            Dating, reimagined
          </div>
          <h1>
            Real people.
            <br />
            <em>Real chemistry.</em>
          </h1>
          <p>
            Meet people nearby who feel right.
            <br />
            Less noise. More connection.
          </p>
          {actions}
        </motion.div>
        <div className="base">
          <a href="#s0">
            <span className="glass">
              <ArrowDown size={18} />
            </span>
            Scroll to explore
          </a>
          <Sound />
        </div>
      </section>
      <div className="lower">
        {[steps, features].map((list, i) => (
          <section key={i} id={"s" + i}>
            <div className="eyebrow">
              <b />
              {links[i]}
            </div>
            <h2>
              {i ? "Made for the " : "Three steps to "}
              <em>{i ? "spark." : "hello."}</em>
            </h2>
            <div className="cards">
              {list.map(([Icon, title, body], j) => (
                <article className="glass panel" key={title}>
                  <div className="flex justify-between">
                    <Icon />
                    {!i && <small>0{j + 1}</small>}
                  </div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </section>
        ))}
        <section className="preview">
          <h2>
            Trust your
            <br />
            <em>instinct.</em>
          </h2>
          <div className="phone panel glass">
            <strong>Ouxi</strong>
            <div className="abstract">
              <img src="/mark.svg" alt="" />
              Find your
              <br />
              frequency.
            </div>
            <div className="flex justify-evenly">
              <X />
              <Star color="cyan" />
              <Heart color="coral" />
            </div>
          </div>
        </section>
        <section>
          <div className="eyebrow">
            <b />
            Our promise
          </div>
          <h2>
            Real people. No fakes.
            <br />
            Your privacy, <em>always.</em>
          </h2>
          <p>We never show your exact location. You choose what to share.</p>
        </section>
        <section id="s2">
          <div className="eyebrow">
            <b />
            Pricing
          </div>
          <h2>
            Choose your <em>pace.</em>
          </h2>
          <div className="cards">
            {["Free", "Plus", "Premium"].map((plan, i) => (
              <article
                className={"glass panel " + (i === 1 ? "hot" : "")}
                key={plan}
              >
                <h3>{plan}</h3>
                <h3>
                  ${[0, 9, 19][i]} <small>/ month</small>
                </h3>
                {[
                  ["Nearby discovery", "Matches and chat"],
                  ["Everything in Free", "Unlimited rewinds"],
                  ["Everything in Plus", "Priority discovery"],
                ][i].map((t) => (
                  <p className="flex gap-2 items-center" key={t}>
                    <Check size={15} />
                    {t}
                  </p>
                ))}
                <button
                  className="pill glass mt-8"
                  disabled={!!i}
                  onClick={() => show("Sign up")}
                >
                  {i ? "Coming soon" : "Sign up"}
                </button>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h2>
            Feel the <em>spark.</em>
          </h2>
          {actions}
        </section>
        <footer>
          <a href="#top">Ouxi ↑</a>
          <button onClick={() => show("Privacy")}>Privacy & safety</button>18+
        </footer>
      </div>
      {modal && (
        <dialog
          data-lenis-prevent
          ref={dialog}
          onClose={() => show("")}
          onClick={(e) => {
            if (e.target === dialog.current) show("");
          }}
        >
          <div className="panel glass stack">
            <button
              aria-label="Close"
              className="absolute right-6 top-6"
              onClick={() => show("")}
            >
              <X />
            </button>
            <Logo />
            <h3>{modal}</h3>
            {modal === "Privacy" ? (
              <p>
                Ouxi is for adults only. Your profile is visible to eligible
                members. Location is optional. With permission, Photon processes
                coordinates for city lookup and Ouxi uses them for approximate
                distance. Remove location data, block members, or delete your
                account at any time.
              </p>
            ) : db ? (
              <>
                <button
                  disabled={busy}
                  className="pill white"
                  onClick={() => login()}
                >
                  <Google />
                  Continue with Google
                </button>
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    login(String(new FormData(e.currentTarget).get("email")));
                  }}
                >
                  <input
                    type="email"
                    name="email"
                    required
                    placeholder="Email address"
                  />
                  <button className="pill glass" disabled={busy}>
                    Continue with email <ArrowRight size={18} />
                  </button>
                </form>
                <small role="status">
                  {notice || "By continuing you confirm you’re 18 or older."}
                </small>
              </>
            ) : (
              <>
                <p>
                  Google and email sign-in need a connected Supabase project.
                  Explore on this device without creating a public account.
                </p>
                <button className="pill white" onClick={preview}>
                  Try local preview <ArrowRight size={18} />
                </button>
                <small>18+ only · Saved in this browser</small>
              </>
            )}
          </div>
        </dialog>
      )}
    </main>
  );
}
export default function App() {
  const [profile, set] = useState<Profile | null | undefined>(
      db ? undefined : null,
    ),
    [error, fail] = useState("");
  useEffect(() => {
    if (!db) return;
    let active = true,
      uid = "";
    const { data } = db.auth.onAuthStateChange((_, session) => {
      if (!active) return;
      if (uid && session?.user.id === uid) return;
      uid = session?.user.id || "";
      if (!session) {
        set(null);
        return;
      }
      const u = session.user;
      setTimeout(async () => {
        const { data, error } = await db!
          .from("profiles")
          .select("*")
          .eq("id", u.id)
          .maybeSingle();
        if (!active || uid !== u.id) return;
        if (error) fail(error.message);
        else
          set(
            data || {
              ...empty,
              id: u.id,
              name: u.user_metadata.full_name || "",
              photos: [u.user_metadata.avatar_url].filter(Boolean),
            },
          );
      }, 0);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [!!profile]);
  const loader = (
    <div className="min-h-screen grid place-content-center">
      <Logo />
      {error && (
        <button onClick={() => location.reload()}>{error} · Retry</button>
      )}
    </div>
  );
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <svg width="0" height="0" className="absolute">
        <filter id="liquid" x="0" y="0" width="100%" height="100%">
          <feImage
            href={map}
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="map"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="map"
            scale="9"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>
      <AnimatePresence mode="wait">
        <motion.div
          key={profile ? "member" : "site"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {profile === undefined ? (
            loader
          ) : profile ? (
            <Suspense fallback={loader}>
              <Member initial={profile} leave={() => set(null)} />
            </Suspense>
          ) : (
            <Landing
              preview={() =>
                set(JSON.parse(localStorage.ouxi || "null") || empty)
              }
            />
          )}
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}
