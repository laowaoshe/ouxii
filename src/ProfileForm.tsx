import { useEffect, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Camera, MapPin, X, ArrowRight, ChevronLeft } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { db, type Profile, age } from "./data";
const titles = [
  "What’s your name?",
  "When’s your birthday?",
  "Who are you looking for?",
  "Where’s home?",
  "Show your world.",
  "A little about you.",
];
const genders = ["Woman", "Man", "Nonbinary"];
const endpoint = "https://photon.komoot.io/";
async function upload(id: string, blob: Blob) {
  if (!db)
    return await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  const path = id + "/" + crypto.randomUUID();
  const { error } = await db.storage
    .from("media")
    .upload(path, blob, { contentType: blob.type });
  if (error) throw error;
  return path;
}
export function Media({
  path,
  video = false,
}: {
  path: string;
  video?: boolean;
}) {
  const [src, set] = useState("");
  useEffect(() => {
    let live = true;
    if (
      /^https:\/\/lh[0-9]+\.googleusercontent\.com\//.test(path) ||
      (!db && path.startsWith("data:image/"))
    )
      set(path);
    else
      db?.storage
        .from("media")
        .createSignedUrl(path, 3600)
        .then(({ data }) => {
          if (live) set(data?.signedUrl || "");
        });
    return () => {
      live = false;
    };
  }, [path]);
  return !src ? null : video ? (
    <video controls playsInline src={src} />
  ) : (
    <img
      loading="lazy"
      draggable={false}
      referrerPolicy="no-referrer"
      src={src}
      alt="Profile"
    />
  );
}
export default function ProfileForm({
  initial,
  save,
  cancel,
}: {
  initial: Profile;
  save: (p: Profile) => Promise<void>;
  cancel: () => void;
}) {
  const [p, set] = useState(initial),
    [step, go] = useState(0),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [cities, list] = useState<string[]>([]),
    [query, search] = useState("");
  const [photo, load] = useState(""),
    [crop, move] = useState({ x: 0, y: 0 }),
    [zoom, scale] = useState(1),
    [area, select] = useState<Area>();
  function patch(v: Partial<Profile>) {
    set((o) => ({ ...o, ...v }));
    warn("");
  }
  useEffect(() => {
    if (query.length < 2) return;
    const c = new AbortController();
    const t = setTimeout(
      () =>
        fetch(
          endpoint + "api/?layer=city&limit=5&q=" + encodeURIComponent(query),
          { signal: c.signal },
        )
          .then((r) => r.json())
          .then((r) =>
            list(
              Array.from(
                new Set<string>(
                  r.features.map(
                    ({
                      properties: f,
                    }: {
                      properties: { name: string; country: string };
                    }) => [f.name, f.country].filter(Boolean).join(", "),
                  ),
                ),
              ),
            ),
          )
          .catch(() => {}),
      350,
    );
    return () => {
      clearTimeout(t);
      c.abort();
    };
  }, [query]);
  async function run(fn: () => Promise<void>) {
    wait(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn((e as Error).message || "Please try again.");
    } finally {
      wait(false);
    }
  }
  function locate() {
    run(async () => {
      if (!navigator.geolocation)
        throw Error("Location unavailable. Enter a city instead.");
      const {
        coords: { latitude: lat, longitude: lon },
      } = await new Promise<GeolocationPosition>((ok, no) =>
        navigator.geolocation.getCurrentPosition(ok, no, { timeout: 9000 }),
      );
      const r = await fetch(endpoint + `reverse?lat=${lat}&lon=${lon}&limit=1`);
      const f = (await r.json()).features[0]?.properties;
      if (!f?.city && !f?.name) throw Error("Enter your city manually.");
      patch({
        city: [f.city || f.name, f.country].filter(Boolean).join(", "),
        lat,
        lon,
      });
      search("");
      list([]);
    });
  }
  function choose(file?: File) {
    if (!file || p.photos.length >= 6 || photo) return;
    if (!file.type.startsWith("image/") || file.size > 15000000)
      return warn("Choose an image under 15 MB.");
    load(URL.createObjectURL(file));
    move({ x: 0, y: 0 });
    scale(1);
  }
  function close() {
    URL.revokeObjectURL(photo);
    load("");
  }
  function apply() {
    run(async () => {
      if (!area) return;
      const img = new Image();
      img.src = photo;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = Math.min(900, area.width);
      c.height = c.width * 1.25;
      c.getContext("2d")!.drawImage(
        img,
        area.x,
        area.y,
        area.width,
        area.height,
        0,
        0,
        c.width,
        c.height,
      );
      const blob = await new Promise<Blob>((ok, no) =>
        c.toBlob(
          (v) => (v ? ok(v) : no(Error("Invalid image"))),
          "image/jpeg",
          0.8,
        ),
      );
      patch({ photos: [...p.photos, await upload(p.id, blob)] });
      close();
    });
  }
  function next() {
    if (step === 1 && !(age(p.dob) >= 18 && age(p.dob) < 120))
      return warn(
        "Ouxi is for people 18 and older. Please check your birthday.",
      );
    if (![p.name.trim(), p.dob, p.gender, p.city.trim(), true, true][step])
      return warn("Please fill this in to continue.");
    warn("");
    if (step === 5)
      run(() => save({ ...p, name: p.name.trim(), city: p.city.trim() }));
    else go(step + 1);
  }
  const field = [
    <input
      aria-label="Name"
      value={p.name}
      maxLength={45}
      placeholder="First name"
      onChange={(e) => patch({ name: e.target.value })}
    />,
    <>
      <input
        aria-label="Birthday"
        type="date"
        value={p.dob}
        onChange={(e) => patch({ dob: e.target.value })}
      />
      <small>18+ only. Only your age appears on your profile.</small>
    </>,
    <>
      {(["gender", "preference"] as const).map((k) => (
        <label key={k}>
          {k === "gender" ? "I am" : "I’d like to meet"}
          <select value={p[k]} onChange={(e) => patch({ [k]: e.target.value })}>
            <option disabled value="">
              Select
            </option>
            {k === "preference" && <option>Everyone</option>}
            {genders.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
      ))}
    </>,
    <>
      <input
        aria-label="City"
        placeholder="Search or enter a city"
        value={p.city}
        onChange={(e) => {
          search(e.target.value);
          list([]);
          patch({ city: e.target.value, lat: null, lon: null });
        }}
      />
      {cities.map((city) => (
        <button
          key={city}
          onClick={() => {
            patch({ city, lat: null, lon: null });
            search("");
            list([]);
          }}
        >
          {city}
        </button>
      ))}
      <small>
        Optional: share coordinates with Photon to find your city and Ouxi for
        approximate distances. Exact location is always hidden. City search ©
        OpenStreetMap contributors.
      </small>
      <button
        className="pill glass"
        onClick={p.lat == null ? locate : () => patch({ lat: null, lon: null })}
      >
        <MapPin size={17} />
        {p.lat == null ? "Use my location" : "Remove coordinates"}
      </button>
    </>,
    <>
      <div className="grid grid-cols-3 gap-3">
        {p.photos.map((path, i) => (
          <div key={i} className="thumb">
            <Media path={path} />
            <button
              aria-label="Remove photo"
              onClick={() =>
                patch({ photos: p.photos.filter((_, j) => j !== i) })
              }
            >
              <X size={18} />
            </button>
          </div>
        ))}
      </div>
      {p.photos.length < 6 && (
        <label
          className="pill glass cursor-pointer"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            choose(e.dataTransfer.files[0]);
          }}
        >
          <Camera />
          Add or drop a photo
          <input
            hidden
            type="file"
            accept="image/*"
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      )}
      <small>
        Up to six photos. First is your main photo. You’ll need a photo to
        appear in discovery. Automated review is not yet available.
      </small>
      {p.video ? (
        <button onClick={() => patch({ video: "" })}>Remove video intro</button>
      ) : (
        db && (
          <label className="cursor-pointer">
            + Add video intro (MP4, up to 10 MB)
            <input
              hidden
              type="file"
              accept="video/mp4"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  run(async () => {
                    if (f.size > 10000000)
                      throw Error("Choose a smaller video");
                    patch({ video: await upload(p.id, f) });
                  });
              }}
            />
          </label>
        )
      )}
    </>,
    <>
      <textarea
        placeholder="Your bio"
        maxLength={350}
        rows={3}
        value={p.bio}
        onChange={(e) => patch({ bio: e.target.value })}
      />
      <div className="flex gap-2 flex-wrap">
        {"Art Music Travel Food Books Fitness Gaming Outdoors Film Coffee Design Dancing"
          .split(" ")
          .map((t) => (
            <button
              className="chip glass"
              aria-pressed={p.interests.includes(t)}
              key={t}
              onClick={() =>
                patch({
                  interests: p.interests.includes(t)
                    ? p.interests.filter((i) => i !== t)
                    : [...p.interests, t],
                })
              }
            >
              {t}
            </button>
          ))}
      </div>
    </>,
  ][step];
  return (
    <div className="panel stack glass">
      <div className="flex justify-between">
        <button
          aria-label="Back"
          onClick={() => {
            warn("");
            step ? go(step - 1) : cancel();
          }}
        >
          <ChevronLeft />
        </button>
        <small>{step + 1} / 6</small>
      </div>
      <progress value={step + 1} max={6} />
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          className="stack"
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
        >
          <h3>{titles[step]}</h3>
          {field}
        </motion.div>
      </AnimatePresence>
      {photo && (
        <div className="stack">
          <div className="relative h-64">
            <Cropper
              image={photo}
              aspect={0.8}
              crop={crop}
              zoom={zoom}
              onCropChange={move}
              onZoomChange={scale}
              onCropComplete={(_, pixels) => select(pixels)}
            />
          </div>
          <input
            aria-label="Zoom"
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => scale(+e.target.value)}
          />
          <button disabled={busy} className="pill white" onClick={apply}>
            Use photo
          </button>
          <button onClick={close}>Cancel</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!photo && (
        <button disabled={busy} className="white pill" onClick={next}>
          {busy ? "Please wait…" : step === 5 ? "Save profile" : "Continue"}
          <ArrowRight size={18} />
        </button>
      )}
    </div>
  );
}
