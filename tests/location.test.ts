// @vitest-environment node
import { describe, expect, it, vi, afterEach } from "vitest";
import request from "supertest";
import { createApp } from "../server/app";

const app = createApp();

describe("Public Location & Geocoding API Integration", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("validates reverse geocoding coordinates strictly", async () => {
    const bad = await request(app).get("/api/location/reverse?lat=abc&lng=75");
    expect(bad.status).toBe(400);

    const outOfRange = await request(app).get("/api/location/reverse?lat=120&lng=75");
    expect(outOfRange.status).toBe(400);
  });

  it("validates 6-digit Indian PIN format cleanly", async () => {
    const bad = await request(app).get("/api/location/pincode/123");
    expect(bad.status).toBe(400);
  });

  it("parses Indian PIN lookup via Postal PIN & Zippopotam public APIs", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.includes("api.postalpincode.in/pincode/560001")) {
          return new Response(
            JSON.stringify([
              {
                Status: "Success",
                PostOffice: [
                  { Name: "Bengaluru G.P.O.", District: "Bengaluru", State: "Karnataka", Block: "Bengaluru" },
                ],
              },
            ]),
            { status: 200 }
          );
        }
        if (url.includes("api.zippopotam.us/IN/560001")) {
          return new Response(
            JSON.stringify({ places: [{ latitude: "12.9767", longitude: "77.5713" }] }),
            { status: 200 }
          );
        }
        return new Response("{}", { status: 404 });
      })
    );

    const res = await request(app).get("/api/location/pincode/560001");
    expect(res.status).toBe(200);
    expect(res.body.state).toBe("Karnataka");
    expect(res.body.district).toBe("Bengaluru");
    expect(res.body.area).toBe("Bengaluru G.P.O.");
    expect(res.body.lat).toBeCloseTo(12.9767, 3);
  });

  it("falls back safely to local Indian city coordinates when external geocoding is offline", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      })
    );

    const res = await request(app).get("/api/location/search?q=Hubballi");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.results)).toBe(true);
    expect(res.body.results.length).toBeGreaterThan(0);
    expect(res.body.results[0].lat).toBeCloseTo(15.3647, 2);
  });

  it("resolves network city via ipwho.is and Nominatim reverse geocoding", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.includes("ipwho.is")) {
          return new Response(
            JSON.stringify({
              success: true,
              city: "Hubballi",
              region: "Karnataka",
              country: "India",
              postal: "580021",
              latitude: 15.3477616,
              longitude: 75.1337818,
            }),
            { status: 200 }
          );
        }
        if (url.includes("nominatim.openstreetmap.org/reverse")) {
          return new Response(
            JSON.stringify({
              address: { state: "Karnataka", state_district: "Dharwad District", city: "Hubballi" },
            }),
            { status: 200 }
          );
        }
        return new Response("{}", { status: 404 });
      })
    );

    const res = await request(app).get("/api/location/ip");
    expect(res.status).toBe(200);
    expect(res.body.city).toBe("Hubballi");
    expect(res.body.district).toBe("Dharwad");
    expect(res.body.state).toBe("Karnataka");
    expect(res.body.source).toBe("ipwho.is");
  });
});
