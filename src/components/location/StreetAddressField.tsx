import { useEffect, useRef, useState } from "react";
import { ExternalLink, LocateFixed, MapPin, X } from "lucide-react";
import { AppSpinner } from "@/components/ui/AppSpinner";
import { fieldClass } from "@/features/onboarding/onboardingConstants";

const MAX_DISPATCH_ACCURACY_METERS = 150;

function formatAccuracy(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return "";
  return meters >= 1000
    ? `~${(meters / 1000).toFixed(1)} km`
    : `±${Math.round(meters)} m`;
}

export interface GeocodeResult {
  label: string;
  street: string;
  area: string;
  state: string;
  lat: number;
  lon: number;
}

interface StreetAddressFieldProps {
  address: string;
  landmark?: string;
  latitude?: number;
  longitude?: number;
  stateHint?: string;
  lgaHint?: string;
  hasError?: boolean;
  onAddressChange: (value: string) => void;
  onLandmarkChange: (value: string) => void;
  onCoordinatesChange: (coords: { latitude?: number; longitude?: number }) => void;
  onLocationResolved?: (result: GeocodeResult) => void;
}

export function StreetAddressField({
  address,
  landmark = "",
  latitude,
  longitude,
  stateHint,
  lgaHint,
  hasError = false,
  onAddressChange,
  onLandmarkChange,
  onCoordinatesChange,
  onLocationResolved,
}: StreetAddressFieldProps) {
  const [suggestions, setSuggestions] = useState<GeocodeResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [geoIsWarning, setGeoIsWarning] = useState(false);
  const skipNextSearchRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }

    const query = address.trim();
    if (query.length < 4) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const params = new URLSearchParams({ q: query });
        if (lgaHint) params.set("lga", lgaHint);
        if (stateHint) params.set("state", stateHint);

        const res = await fetch(`/api/geocode?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { results?: GeocodeResult[] };
        const items = Array.isArray(data.results) ? data.results : [];
        setSuggestions(items);
        setShowSuggestions(items.length > 0);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setSuggestions([]);
        }
      } finally {
        setIsSearching(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [address, lgaHint, stateHint]);

  const handleSelectSuggestion = (item: GeocodeResult) => {
    skipNextSearchRef.current = true;
    const formatted = item.street || item.label;
    onAddressChange(formatted);
    onCoordinatesChange({ latitude: item.lat, longitude: item.lon });
    onLocationResolved?.(item);
    setAccuracyMeters(null);
    setShowSuggestions(false);
    setGeoIsWarning(false);
    setGeoMessage("Map pin saved. Tap Verify on map to confirm before saving.");
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoIsWarning(true);
      setGeoMessage("Location access is not supported by this browser.");
      return;
    }

    setIsLocating(true);
    setGeoMessage(null);
    setGeoIsWarning(false);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lon = Number(position.coords.longitude.toFixed(6));
        const accuracy = Number(position.coords.accuracy);

        if (Number.isFinite(accuracy) && accuracy > MAX_DISPATCH_ACCURACY_METERS) {
          setIsLocating(false);
          setGeoIsWarning(true);
          setGeoMessage(
            `Approximate network location (${formatAccuracy(accuracy)} off) was ignored because it is not accurate enough for ambulance or rider dispatch. Type your street name above or use a phone with GPS.`,
          );
          return;
        }

        onCoordinatesChange({ latitude: lat, longitude: lon });
        setAccuracyMeters(Number.isFinite(accuracy) ? accuracy : null);

        try {
          const res = await fetch(`/api/geocode?lat=${lat}&lon=${lon}`);
          if (res.ok) {
            const data = (await res.json()) as { results?: GeocodeResult[] };
            const top = data.results?.[0];
            if (top) {
              skipNextSearchRef.current = true;
              onAddressChange(top.street || top.label);
              onLocationResolved?.(top);
              setGeoIsWarning(false);
              setGeoMessage(
                `GPS pin captured${accuracy ? ` (${formatAccuracy(accuracy)})` : ""}. Tap Verify on map to confirm.`,
              );
              setIsLocating(false);
              return;
            }
          }
          setGeoIsWarning(false);
          setGeoMessage("GPS pin saved. Add your street name and nearest landmark below.");
        } catch {
          setGeoIsWarning(false);
          setGeoMessage("GPS pin saved. Add your street name and nearest landmark below.");
        } finally {
          setIsLocating(false);
        }
      },
      (err) => {
        setIsLocating(false);
        setGeoIsWarning(true);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoMessage("Location permission denied. Type your street name to search instead.");
        } else {
          setGeoMessage("Could not read GPS signal. Type your street name to search instead.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const hasCoords = typeof latitude === "number" && typeof longitude === "number";

  return (
    <div className="space-y-3" ref={containerRef}>
      <div className="relative space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="onboarding-street-address" className="block text-sm font-medium text-[#0C1A21]">
            Street address
          </label>
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={isLocating}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B5F73] hover:underline disabled:opacity-60"
          >
            {isLocating ? (
              <AppSpinner />
            ) : (
              <LocateFixed size={13} strokeWidth={1.6} />
            )}
            <span>{isLocating ? "Locating..." : "Use my GPS"}</span>
          </button>
        </div>

        <input
          id="onboarding-street-address"
          name="address"
          autoComplete="street-address"
          placeholder="House number and street name"
          value={address}
          onChange={(e) => {
            onAddressChange(e.target.value);
            if (geoMessage) setGeoMessage(null);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setShowSuggestions(true);
          }}
          className={fieldClass(hasError)}
        />

        {isSearching && (
          <p className="text-xs text-[#465A63]">Searching nearby Nigerian streets...</p>
        )}

        {showSuggestions && suggestions.length > 0 && (
          <ul
            role="listbox"
            className="absolute z-40 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-[#B7CCD3] bg-white p-1 shadow-md"
          >
            {suggestions.map((item, idx) => (
              <li key={`${item.lat}-${item.lon}-${idx}`}>
                <button
                  type="button"
                  onClick={() => handleSelectSuggestion(item)}
                  className="flex w-full items-start gap-2 rounded-sm px-2.5 py-2 text-left text-sm text-[#0C1A21] hover:bg-[#DDECEF]"
                >
                  <MapPin size={14} strokeWidth={1.6} className="mt-0.5 shrink-0 text-[#0B5F73]" />
                  <span className="min-w-0 leading-snug">
                    <span className="block truncate font-medium">{item.street || item.label}</span>
                    {item.area && (
                      <span className="block truncate text-xs text-[#465A63]">{item.area}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {hasCoords && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#B7CCD3] bg-[#F4F8F9] px-3 py-1.5 text-xs text-[#263840]">
          <span className="flex items-center gap-1.5 truncate">
            <MapPin size={13} strokeWidth={1.6} className="shrink-0 text-[#0B5F73]" />
            <span className="font-mono tabular-nums">
              Pin: {latitude.toFixed(5)}, {longitude.toFixed(5)}
              {accuracyMeters !== null ? ` (${formatAccuracy(accuracyMeters)})` : ""}
            </span>
          </span>
          <div className="flex shrink-0 items-center gap-3">
            <a
              href={`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#0B5F73] hover:underline"
            >
              Verify on map
              <ExternalLink size={11} strokeWidth={1.6} />
            </a>
            <button
              type="button"
              onClick={() => {
                onCoordinatesChange({ latitude: undefined, longitude: undefined });
                setAccuracyMeters(null);
                setGeoMessage(null);
                setGeoIsWarning(false);
              }}
              className="inline-flex items-center gap-1 text-[#465A63] hover:text-[#0C1A21]"
            >
              <X size={12} /> Clear
            </button>
          </div>
        </div>
      )}

      {geoMessage && (
        <p
          className={
            geoIsWarning
              ? "rounded-md border border-[#B7CCD3] border-l-[3px] border-l-[#B42318] bg-white px-3 py-2 text-xs leading-relaxed text-[#263840]"
              : "text-xs text-[#465A63]"
          }
        >
          {geoMessage}
        </p>
      )}

      <div className="space-y-1.5">
        <label htmlFor="onboarding-landmark" className="block text-sm font-medium text-[#0C1A21]">
          Nearest landmark <span className="font-normal text-[#465A63]">(optional)</span>
        </label>
        <input
          id="onboarding-landmark"
          name="landmark"
          placeholder="e.g. Opposite Total filling station, gate colour, junction"
          value={landmark}
          onChange={(e) => onLandmarkChange(e.target.value)}
          className={fieldClass(false)}
        />
      </div>
    </div>
  );
}
