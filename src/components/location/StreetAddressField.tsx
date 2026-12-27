import { useEffect, useRef, useState } from "react";
import { LocateFixed, MapPin, X } from "lucide-react";
import { AppSpinner } from "@/components/ui/AppSpinner";
import { fieldClass } from "@/features/onboarding/onboardingConstants";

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
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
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
    setShowSuggestions(false);
    setGeoMessage("Exact map pin saved for riders and emergency dispatch.");
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage("Location access is not supported by this browser.");
      return;
    }

    setIsLocating(true);
    setGeoMessage(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lon = Number(position.coords.longitude.toFixed(6));
        onCoordinatesChange({ latitude: lat, longitude: lon });

        try {
          const res = await fetch(`/api/geocode?lat=${lat}&lon=${lon}`);
          if (res.ok) {
            const data = (await res.json()) as { results?: GeocodeResult[] };
            const top = data.results?.[0];
            if (top) {
              skipNextSearchRef.current = true;
              onAddressChange(top.street || top.label);
              onLocationResolved?.(top);
              setGeoMessage("Current street and GPS pin captured.");
              setIsLocating(false);
              return;
            }
          }
          setGeoMessage("GPS pin saved. Add your street name and nearest landmark below.");
        } catch {
          setGeoMessage("GPS pin saved. Add your street name and nearest landmark below.");
        } finally {
          setIsLocating(false);
        }
      },
      (err) => {
        setIsLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoMessage("Location permission denied. Type your street name to search instead.");
        } else {
          setGeoMessage("Could not read GPS signal. Type your street name to search instead.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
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
        <div className="flex items-center justify-between gap-2 rounded-md border border-[#B7CCD3] bg-[#F4F8F9] px-3 py-1.5 text-xs text-[#263840]">
          <span className="flex items-center gap-1.5 truncate">
            <MapPin size={13} strokeWidth={1.6} className="shrink-0 text-[#0B5F73]" />
            <span className="font-mono tabular-nums">
              Pin: {latitude.toFixed(5)}, {longitude.toFixed(5)}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              onCoordinatesChange({ latitude: undefined, longitude: undefined });
              setGeoMessage(null);
            }}
            className="inline-flex items-center gap-1 text-[#465A63] hover:text-[#0C1A21]"
          >
            <X size={12} /> Clear
          </button>
        </div>
      )}

      {geoMessage && (
        <p className="text-xs text-[#465A63]">{geoMessage}</p>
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
