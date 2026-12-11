import { useState, useEffect } from "react";
import { CalendarDays, MapPin } from "lucide-react";
import { formatPrice, formatEventDateTime } from "../../lib/format";
import { getCategoryImage } from "./categoryImages";

const FALLBACK_IMAGE = getCategoryImage("default");

export default function EventImage({ event, className = "", alt }) {
  const [failed, setFailed] = useState(false);
  const src = failed ? FALLBACK_IMAGE : getCategoryImage(event?.category);

  useEffect(() => {
    setFailed(false);
  }, [event?.id]);

  return (
    <img
      src={src}
      alt={alt || `${event?.name || "Event"} cover image`}
      loading="lazy"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}

export { FALLBACK_IMAGE };
