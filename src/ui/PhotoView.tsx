// รูปต้นฉบับในแผงซ้าย กดแล้วดูเต็มจอ
import { Expand } from "lucide-react";
import { useRef, useState } from "react";
import { t } from "../lib/lang";
import { ImageViewer } from "../viewer/ImageViewer";
import type { Photo } from "./useArt";

export function PhotoView({ photo }: { photo: Photo }) {
  const el = useRef<HTMLImageElement>(null);
  const [from, setFrom] = useState<DOMRect | null>(null);
  return (
    <>
      <button
        type="button"
        className="group relative grid h-36 w-full cursor-zoom-in place-items-center overflow-hidden bg-[color-mix(in_oklab,var(--text)_8%,var(--panel))] hover:bg-tint"
        aria-label={t("ดูรูปเต็มจอ")}
        title={t("กดเพื่อดูรูปเต็มจอ")}
        onClick={() => setFrom(el.current?.getBoundingClientRect() ?? null)}
      >
        <img ref={el} src={photo.url} alt={photo.name} draggable={false} className="max-h-36 max-w-full" />
        <span className="absolute right-1.5 bottom-1.5 grid size-7 place-items-center rounded-[3px] bg-panel text-ink shadow group-hover:bg-accent group-hover:text-onaccent">
          <Expand size={16} />
        </span>
      </button>
      {from && (
        <ImageViewer
          src={photo.url}
          name={photo.file.name}
          size={photo.file.size}
          format={photo.file.type.replace("image/", "").toUpperCase()}
          origin={from}
          onClose={() => setFrom(null)}
        />
      )}
    </>
  );
}
