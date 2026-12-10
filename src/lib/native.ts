import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { Share } from "@capacitor/share";
import { App as CapApp } from "@capacitor/app";

export interface DetectedCoords {
  lat: number;
  lng: number;
  accuracy: number;
  native: boolean;
}

export class GeoLocateError extends Error {
  code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export async function getNativeAwarePosition(timeoutMs = 10000): Promise<DetectedCoords> {
  if (Capacitor.isNativePlatform()) {
    const status = await Geolocation.checkPermissions();
    if (status.location !== "granted" && status.coarseLocation !== "granted") {
      const req = await Geolocation.requestPermissions({ permissions: ["location"] });
      if (req.location !== "granted" && req.coarseLocation !== "granted") {
        throw new GeoLocateError(1, "Location permission denied.");
      }
    }
    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: timeoutMs,
      maximumAge: 0,
    });
    return {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: pos.coords.accuracy ?? 15,
      native: true,
    };
  }

  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    throw new GeoLocateError(2, "Geolocation is not supported in this browser.");
  }

  return new Promise<DetectedCoords>((resolve, reject) => {
    let best: GeolocationPosition | null = null;
    let settled = false;

    const finish = (pos: GeolocationPosition | null, err?: GeolocationPositionError) => {
      if (settled) return;
      settled = true;
      navigator.geolocation.clearWatch(watchId);
      window.clearTimeout(timer);
      if (!pos) {
        reject(new GeoLocateError(err?.code ?? 2, err?.message || "Could not determine GPS coordinates."));
        return;
      }
      resolve({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        native: false,
      });
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!best || pos.coords.accuracy < best.coords.accuracy) {
          best = pos;
        }
        if (pos.coords.accuracy <= 250) {
          finish(pos);
        }
      },
      (err) => {
        if (best) finish(best);
        else finish(null, err);
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 }
    );

    const timer = window.setTimeout(() => {
      finish(best);
    }, Math.min(2200, timeoutMs));
  });
}

export async function shareNativeOrWeb(payload: {
  title: string;
  text: string;
  url: string;
}): Promise<"shared" | "copied" | "cancelled"> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
        dialogTitle: payload.title,
      });
      return "shared";
    } catch {
      return "cancelled";
    }
  }

  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share(payload);
      return "shared";
    } catch {
      return "cancelled";
    }
  }

  if (typeof navigator !== "undefined" && navigator.clipboard) {
    await navigator.clipboard.writeText(`${payload.text}\nVerify: ${payload.url}`);
    return "copied";
  }

  return "cancelled";
}

export function attachNativeBackButtonHandler(getPathname: () => string, goBack: () => void): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }
  const listenerPromise = CapApp.addListener("backButton", () => {
    const currentPath = getPathname();
    if (currentPath !== "/" && window.history.length > 1) {
      goBack();
    } else {
      void CapApp.exitApp();
    }
  });

  return () => {
    void listenerPromise.then((handle) => handle.remove());
  };
}
