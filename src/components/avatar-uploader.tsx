import { useEffect, useRef, useState } from "react";
import { Camera, Upload, ZoomIn } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";

const LEGACY_KEY = "ufa.avatar";
const CHANGE = "ufa:avatar-change";
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const avatarKey = (userId: string) => `${LEGACY_KEY}.${userId}`;

/** Avatars stay in this browser, one per account. */
function readAvatar(userId: string): string | null {
  const own = localStorage.getItem(avatarKey(userId));
  const legacy = localStorage.getItem(LEGACY_KEY);
  if (!legacy) return own;
  // Older versions kept one picture for everybody; hand it to a single account.
  localStorage.removeItem(LEGACY_KEY);
  if (own) return own;
  localStorage.setItem(avatarKey(userId), legacy);
  return legacy;
}

export function useStoredAvatar() {
  const userId = useAuth().user?.id;
  const [avatar, setAvatar] = useState<string | null>(null);
  useEffect(() => {
    const refresh = () => setAvatar(userId ? readAvatar(userId) : null);
    refresh();
    window.addEventListener(CHANGE, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(CHANGE, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [userId]);
  return avatar;
}

type Props = {
  fallback: string;
  onClose: () => void;
};

export function AvatarUploader({ fallback, onClose }: Props) {
  const userId = useAuth().user?.id;
  const [error, setError] = useState("");
  const [src, setSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const onFile = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please choose an image file.");
    if (file.size > MAX_FILE_BYTES) return setError("Please choose an image under 5 MB.");
    setError("");
    const reader = new FileReader();
    reader.onerror = () => setError("That image could not be read.");
    reader.onload = () => {
      setSrc(String(reader.result));
      setZoom(1);
      setPos({ x: 0, y: 0 });
    };
    reader.readAsDataURL(file);
  };

  const save = () => {
    const img = imgRef.current;
    if (!img?.naturalWidth || !src || !userId) return;
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // base scale to "cover" the 256x256 box
    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    const baseScale = Math.max(size / natW, size / natH);
    const scale = baseScale * zoom;
    const drawW = natW * scale;
    const drawH = natH * scale;
    const cx = size / 2 + pos.x;
    const cy = size / 2 + pos.y;

    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    ctx.restore();

    const dataUrl = canvas.toDataURL("image/png");
    try {
      localStorage.setItem(avatarKey(userId), dataUrl);
    } catch {
      return setError("This browser has no space left to store the picture.");
    }
    window.dispatchEvent(new Event(CHANGE));
    onClose();
  };

  const remove = () => {
    if (userId) localStorage.removeItem(avatarKey(userId));
    window.dispatchEvent(new Event(CHANGE));
    onClose();
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { sx: e.clientX, sy: e.clientY, px: pos.x, py: pos.y };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    setPos({
      x: dragRef.current.px + (e.clientX - dragRef.current.sx),
      y: dragRef.current.py + (e.clientY - dragRef.current.sy),
    });
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[
      e.key
    ];
    if (!step) return;
    e.preventDefault();
    setPos((p) => ({ x: p.x + step[0]!, y: p.y + step[1]! }));
  };
  const stopDrag = () => {
    dragRef.current = null;
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>Profile picture</DialogTitle>
        <DialogDescription>
          Stored in this browser only. It is not uploaded to a server.
        </DialogDescription>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {!src ? (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="grid w-full place-items-center gap-2 rounded-sm border border-dashed border-border bg-background py-10 text-muted-foreground transition-colors hover:border-accent/40 hover:text-accent"
          >
            <Upload className="size-6" />
            <span className="text-sm font-semibold">Choose an image</span>
            <span className="font-mono text-[10px]">PNG · JPG · WebP · up to 5MB</span>
            <span className="font-mono text-[10px] text-muted-foreground">Current: {fallback}</span>
          </button>
        ) : (
          <>
            <div
              className="relative mx-auto size-64 touch-none cursor-grab overflow-hidden rounded-full border-2 border-accent/40 bg-secondary active:cursor-grabbing"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={stopDrag}
              onPointerCancel={stopDrag}
              onKeyDown={onKeyDown}
              tabIndex={0}
              role="group"
              aria-label="Picture position. Use the arrow keys to move it."
            >
              <img
                ref={imgRef}
                src={src}
                alt=""
                draggable={false}
                style={{
                  transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px)) scale(${zoom})`,
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  minWidth: "100%",
                  minHeight: "100%",
                  objectFit: "cover",
                  pointerEvents: "none",
                  userSelect: "none",
                }}
              />
            </div>
            <div className="flex items-center gap-3">
              <ZoomIn className="size-4 text-muted-foreground" />
              <input
                type="range"
                aria-label="Zoom"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1 accent-[color:var(--accent)]"
              />
              <span className="font-mono text-[10px] text-muted-foreground">
                {zoom.toFixed(2)}x
              </span>
            </div>
            <p className="text-center font-mono text-[10px] text-muted-foreground">
              Drag the image to reposition · the visible circle is your final avatar.
            </p>
          </>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0] ?? null)}
        />

        <div className="flex flex-wrap gap-2">
          {src && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-background px-3 py-2 text-xs font-semibold hover:border-accent/40"
            >
              <Camera className="size-3.5" /> Replace
            </button>
          )}
          <button
            type="button"
            onClick={remove}
            className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-background px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-destructive"
          >
            Reset to initials
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!src}
            className="ml-auto rounded-sm bg-accent px-4 py-2 text-xs font-bold text-accent-foreground transition-opacity disabled:opacity-40"
          >
            Save avatar
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
