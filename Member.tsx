import { useState, useEffect, useRef } from "react";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
} from "framer-motion";
import {
  Heart,
  X,
  Star,
  MapPin,
  SlidersHorizontal,
  ArrowLeft,
  Send,
  Compass,
  MessagesSquare,
  User,
  Ellipsis,
} from "lucide-react";
import { db, type Profile, type Person, age } from "./data";
import ProfileForm, { Media } from "./ProfileForm";

type Message = { id: number; sender: string; body: string };
function Room({
  person,
  me,
  back,
  menu,
  fail,
}: {
  person: Person;
  me: string;
  back: () => void;
  menu: () => void;
  fail: (s: string) => void;
}) {
  const [messages, set] = useState<Message[]>([]),
    [text, type] = useState(""),
    end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!db) return;
    const client = db;
    let active = true;
    async function read() {
      const { data, error } = await client
        .from("messages")
        .select("id,sender,body")
        .eq("room", person.room)
        .order("id", { ascending: false })
        .limit(200);
      if (active) {
        if (error) fail(error.message);
        else set(data.reverse());
      }
    }
    const channel = client
      .channel("chat:" + person.room)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: "room=eq." + person.room,
        },
        read,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") read();
      });
    read();
    return () => {
      active = false;
      client.removeChannel(channel);
    };
  }, [person.room, fail]);
  useEffect(
    () => end.current?.scrollIntoView({ block: "nearest" }),
    [messages],
  );
  return (
    <div className="stack">
      <div className="flex justify-between">
        <button aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        {person.name}
        <button aria-label="Safety" onClick={menu}>
          <Ellipsis />
        </button>
      </div>
      <div className="chat">
        {messages.map((m) => (
          <p className={m.sender === me ? "mine" : ""} key={m.id}>
            {m.body}
          </p>
        ))}
        <div ref={end} />
      </div>
      <form
        className="flex gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim()) return;
          const body = text.trim();
          type("");
          const { error } = await db!
            .from("messages")
            .insert({ room: person.room, sender: me, body });
          if (error) {
            type(body);
            fail(error.message);
          }
        }}
      >
        <input
          value={text}
          maxLength={1500}
          onChange={(e) => type(e.target.value)}
          placeholder="Say hello…"
        />
        <button aria-label="Send">
          <Send />
        </button>
      </form>
    </div>
  );
}
function Card({
  person,
  act,
  menu,
}: {
  person: Person;
  act: (s: string) => void;
  menu: () => void;
}) {
  const x = useMotionValue(0),
    rotate = useTransform(x, [-250, 250], [-16, 16]),
    like = useTransform(x, [0, 90], [0, 1]),
    pass = useTransform(x, [-90, 0], [1, 0]),
    [page, go] = useState(0);
  const count = person.photos.length + Number(!!person.video);
  return (
    <motion.div
      className="deck"
      drag="x"
      dragSnapToOrigin
      style={{ x, rotate }}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={(_, i) => {
        if (Math.abs(i.offset.x) > 85) act(i.offset.x > 0 ? "like" : "pass");
      }}
    >
      <Media
        key={page}
        path={person.photos[page] || person.video}
        video={page === person.photos.length}
      />
      <div className="absolute top-4 left-4 right-4 flex justify-between">
        <button className="chip glass" onClick={() => go((page + 1) % count)}>
          {page + 1} / {count} →
        </button>
        <button aria-label="Safety" className="chip glass" onClick={menu}>
          <Ellipsis />
        </button>
      </div>
      <motion.b style={{ opacity: like, color: "var(--red)" }}>LIKE</motion.b>
      <motion.b style={{ opacity: pass, color: "#50dcff" }}>PASS</motion.b>
      <div className="details glass">
        <h3>
          {person.name}, {person.age}
        </h3>
        {person.city} ·{" "}
        {person.km == null ? "Same city" : person.km + " km away"}
        <p>{person.bio}</p>
        <div className="flex flex-wrap gap-1">
          {person.interests.map((t) => (
            <span className="chip glass" key={t}>
              {t}
            </span>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
export default function Member({
  initial,
  leave,
}: {
  initial: Profile;
  leave: () => void;
}) {
  const [me, set] = useState(initial),
    [view, open] = useState(initial.dob ? "Discover" : "Edit"),
    [sheet, show] = useState(""),
    [notice, say] = useState(""),
    [people, fill] = useState<Person[]>([]),
    [rooms, update] = useState<Person[]>([]),
    [person, pick] = useState<Person>(),
    [loading, load] = useState(false),
    [busy, wait] = useState(false),
    [direction, dir] = useState(1);
  const [filters, change] = useState({
      radius: me.radius,
      min: 18,
      max: 99,
      city: "",
    }),
    [draft, edit] = useState(filters),
    [refresh, reload] = useState(0);
  const top = people[0];
  async function save(p: Profile) {
    if (db) {
      const { error } = await db.from("profiles").upsert(p);
      if (error) throw error;
    } else localStorage.ouxi = JSON.stringify({ ...p, lat: null, lon: null });
    set(p);
    open("Discover");
  }
  async function logout() {
    if (db) await db.auth.signOut({ scope: "local" });
    leave();
  }
  async function remove() {
    try {
      if (db) {
        const bucket = db.storage.from("media");
        for (;;) {
          const { data, error } = await bucket.list(me.id);
          if (error) throw error;
          if (!data.length) break;
          const res = await bucket.remove(
            data.map((a) => me.id + "/" + a.name),
          );
          if (res.error) throw res.error;
        }
        const { error } = await db.rpc("delete_me");
        if (error) throw error;
      } else localStorage.removeItem("ouxi");
      await logout();
    } catch (e) {
      say((e as Error).message);
    }
  }
  useEffect(() => {
    if (!db || !["Discover", "Chats"].includes(view)) return;
    let active = true;
    load(true);
    const chats = view === "Chats";
    const read = () =>
      db!
        .rpc("browse", {
          chats,
          km_limit: filters.radius,
          min_age: filters.min,
          max_age: filters.max,
          city_filter: filters.city.trim(),
        })
        .then(({ data, error }) => {
          if (!active) return;
          load(false);
          if (error) say(error.message);
          else (chats ? update : fill)(data || []);
        });
    read();
    const timer = chats ? setInterval(read, 12000) : undefined;
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [view, filters, refresh]);
  async function act(action: string) {
    if (!db || busy) return;
    navigator.vibrate?.(12);
    const target = view === "Room" ? person : top;
    if (!target) return;
    wait(true);
    dir(action === "pass" ? -1 : 1);
    const { data, error } = await db.rpc("react_to", {
      target: target.id,
      action,
    });
    wait(false);
    show("");
    if (error) return say(error.message);
    fill((arr) => arr.filter((a) => a.id !== target.id));
    if (view === "Room") open("Chats");
    if (action === "report") say("Reported and blocked.");
    if (data) {
      pick({ ...target, room: data });
      show("Match");
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (view === "Discover" && !sheet) {
        if (e.key === "ArrowRight") act("like");
        if (e.key === "ArrowLeft") act("pass");
        if (e.key === "ArrowUp") act("super");
      }
      if (e.key === "Escape") show("");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function filter() {
    edit(filters);
    show("Filters");
  }
  async function invite() {
    try {
      if (navigator.share)
        await navigator.share({
          title: "Meet me on Ouxi",
          url: location.origin,
        });
      else {
        await navigator.clipboard.writeText(location.origin);
        say("Invite link copied.");
      }
    } catch {
      say("Share this link: " + location.origin);
    }
  }
  const empty = (
    <div className="stack text-center panel glass py-16">
      <MapPin className="mx-auto" size={42} />
      <h3>No one nearby yet</h3>
      <p>
        {me.photos.length
          ? "Try a wider search or invite a friend."
          : "Add a photo in your profile to become visible."}
      </p>
      <button className="pill white" onClick={invite}>
        Invite a friend
      </button>
      <button className="pill glass" onClick={filter}>
        Widen search radius
      </button>
      <button onClick={() => reload((n) => n + 1)}>Refresh</button>
    </div>
  );
  return (
    <main className="member">
      <div className="shell stack">
        <div className="flex justify-between items-center">
          <span className="brand">
            <img width={38} src="/mark.svg" alt="" />
            Ouxi
          </span>
          {!db && <small>Local preview</small>}
          {view === "Discover" && (
            <button aria-label="Filters" onClick={filter}>
              <SlidersHorizontal />
            </button>
          )}
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {view === "Edit" ? (
              <ProfileForm
                initial={me}
                save={save}
                cancel={() => (me.dob ? open("Profile") : logout())}
              />
            ) : view === "Profile" ? (
              <div className="stack panel glass">
                {me.photos.length > 0 && (
                  <div className="thumb w-28">
                    <Media path={me.photos[0]} />
                  </div>
                )}
                <h3>
                  {me.name}, {age(me.dob)}
                </h3>
                <p>
                  {me.city} · {filters.radius} km radius
                </p>
                <small>
                  Exact location hidden · Selfie verification coming soon
                </small>
                <button className="pill white" onClick={() => open("Edit")}>
                  Edit profile
                </button>
                <button className="pill glass" onClick={filter}>
                  Discovery settings
                </button>
                <button onClick={logout}>Log out</button>
                <button
                  className="text-red-400"
                  onClick={() => show("Delete account")}
                >
                  Delete account
                </button>
              </div>
            ) : view === "Room" && person ? (
              <Room
                person={person}
                me={me.id}
                back={() => open("Chats")}
                menu={() => show("Safety")}
                fail={say}
              />
            ) : view === "Chats" ? (
              <div className="stack panel glass">
                <h3>Messages</h3>
                {rooms.map((r) => (
                  <button
                    className="pill glass"
                    key={r.id}
                    onClick={() => {
                      pick(r);
                      open("Room");
                    }}
                  >
                    {r.name} · {r.city}
                  </button>
                ))}
                {!rooms.length && (
                  <p>
                    {loading ? "Loading…" : "Your matches will appear here."}
                  </p>
                )}
              </div>
            ) : loading ? (
              <p>Looking nearby…</p>
            ) : !top ? (
              empty
            ) : (
              <>
                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div
                    key={top.id}
                    variants={{
                      out: (d: number) => ({
                        x: 350 * d,
                        opacity: 0,
                        rotate: d * 14,
                      }),
                    }}
                    exit="out"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", damping: 26, stiffness: 220 }}
                  >
                    <Card person={top} act={act} menu={() => show("Safety")} />
                  </motion.div>
                </AnimatePresence>
                <div className="flex justify-center gap-5 mt-4">
                  {[X, Star, Heart].map((Icon, i) => (
                    <button
                      className="pill glass"
                      disabled={busy}
                      key={i}
                      aria-label={["Pass", "Super like", "Like"][i]}
                      onClick={() => act(["pass", "super", "like"][i])}
                    >
                      <Icon color={["#50dcff", "white", "tomato"][i]} />
                    </button>
                  ))}
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
        {view !== "Edit" && (
          <div className="tabs glass">
            {[Compass, MessagesSquare, User].map((Icon, i) => {
              const t = ["Discover", "Chats", "Profile"][i];
              return (
                <button
                  key={t}
                  aria-pressed={view === t}
                  onClick={() => open(t)}
                >
                  <Icon />
                  {t}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <AnimatePresence>
        {sheet && (
          <motion.div
            className="shade"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => show("")}
          >
            <motion.div
              className="panel glass stack"
              role="dialog"
              aria-label={sheet}
              initial={{ y: 70 }}
              animate={{ y: 0 }}
              exit={{ y: 70 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                aria-label="Close"
                className="absolute right-6 top-6"
                onClick={() => show("")}
              >
                <X />
              </button>
              <h3>{sheet === "Match" ? "It’s a match." : sheet}</h3>
              {sheet === "Filters" ? (
                <>
                  <label>
                    Radius · {draft.radius} km
                    <input
                      type="range"
                      min="1"
                      max="250"
                      value={draft.radius}
                      onChange={(e) =>
                        edit({ ...draft, radius: +e.target.value })
                      }
                    />
                  </label>
                  <small>
                    Distance applies when both members share location. Otherwise
                    discovery is city-based.
                  </small>
                  <div className="flex gap-3">
                    {(["min", "max"] as const).map((k) => (
                      <label key={k}>
                        {k === "min" ? "Minimum" : "Maximum"} age
                        <input
                          type="number"
                          min={18}
                          max={119}
                          value={draft[k]}
                          onChange={(e) =>
                            edit({ ...draft, [k]: +e.target.value })
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <input
                    placeholder="City filter (optional)"
                    value={draft.city}
                    onChange={(e) => edit({ ...draft, city: e.target.value })}
                  />
                  <button
                    className="pill white"
                    disabled={
                      draft.min < 18 || draft.max > 119 || draft.max < draft.min
                    }
                    onClick={async () => {
                      try {
                        await save({ ...me, radius: draft.radius });
                        change(draft);
                        show("");
                      } catch (e) {
                        say((e as Error).message);
                      }
                    }}
                  >
                    Apply filters
                  </button>
                </>
              ) : sheet === "Delete account" ? (
                <>
                  <p>
                    Permanently delete your profile, media and conversations?
                  </p>
                  <button onClick={remove}>Yes, delete permanently</button>
                </>
              ) : sheet === "Match" ? (
                <>
                  <motion.img
                    initial={{ scale: 0.3, rotate: -40 }}
                    animate={{ scale: 1, rotate: 0 }}
                    src="/mark.svg"
                    className="mx-auto w-28"
                  />
                  <button
                    className="pill white"
                    onClick={() => {
                      show("");
                      open("Room");
                    }}
                  >
                    Chat with {person?.name}
                  </button>
                </>
              ) : (
                <>
                  <button onClick={() => act("block")}>Block member</button>
                  <button onClick={() => act("report")}>
                    Report and block
                  </button>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {notice && (
        <button className="toast glass" onClick={() => say("")}>
          {notice} ×
        </button>
      )}
    </main>
  );
}
