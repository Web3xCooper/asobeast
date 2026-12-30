import { getImageProps } from "next/image";

const ICON_SIZE = 128;
const LOAD_TIMEOUT_MS = 3000;
const MARK_SRC = "/brand/mark.png";

async function loadImage(
  src: string,
  timeoutMs?: number,
): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = src;
  const decoded = image.decode().then(
    () => image,
    () => null,
  );
  if (timeoutMs === undefined) return decoded;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    return await Promise.race([decoded, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function optimizedIconSrc(iconUrl: string): string | null {
  try {
    return getImageProps({
      src: iconUrl,
      alt: "",
      width: ICON_SIZE,
      height: ICON_SIZE,
    }).props.src;
  } catch {
    return null;
  }
}

export async function loadCardIcon(
  iconUrl: string | null,
): Promise<HTMLImageElement | null> {
  const src = iconUrl === null ? null : optimizedIconSrc(iconUrl);
  return src === null ? null : loadImage(src, LOAD_TIMEOUT_MS);
}

export const loadCardMark = (): Promise<HTMLImageElement | null> =>
  loadImage(MARK_SRC);
