import { useEffect } from "react";
import { useLocation } from "react-router-dom";

interface RouteMeta {
  title: string;
  description: string;
  robots?: string;
}

const DEFAULT_META: RouteMeta = {
  title: "LifeLink — Blood Connect | Smart Blood Donor & Emergency Blood Availability Portal",
  description:
    "Connect voluntary blood donors, patients, hospitals, and verified blood banks across India with live availability maps, smart compatibility matching, verified donation certificates, and 22 Indian languages.",
  robots: "index, follow",
};

const ROUTE_META: Array<{ match: (path: string) => boolean; meta: RouteMeta }> = [
  {
    match: (p) => p === "/",
    meta: DEFAULT_META,
  },
  {
    match: (p) => p === "/donors",
    meta: {
      title: "Find Blood Donors | LifeLink — Blood Connect",
      description:
        "Search voluntary blood donors by blood group, smart compatibility, state, district, and approximate distance with privacy protection.",
    },
  },
  {
    match: (p) => p === "/map",
    meta: {
      title: "Live 3-Layer Blood Availability Map | LifeLink — Blood Connect",
      description:
        "Interactive live map showing nearby donors, verified blood banks, and hospitals across India with PIN search, city presets, and navigation.",
    },
  },
  {
    match: (p) => p === "/request",
    meta: {
      title: "Emergency Blood Request | LifeLink — Blood Connect",
      description:
        "Submit an urgent blood request by group, component, units, and hospital location to match donors and verified blood banks fast.",
    },
  },
  {
    match: (p) => p === "/donate",
    meta: {
      title: "Become a Voluntary Blood Donor | LifeLink — Blood Connect",
      description:
        "Register as a voluntary blood donor (18+) with location PIN pinning, health advisories, and emergency notification consent.",
    },
  },
  {
    match: (p) => p === "/availability" || p === "/hospitals",
    meta: {
      title: "Blood Bank Stock & Nearby Hospitals | LifeLink — Blood Connect",
      description:
        "Check verified blood bank component availability and locate nearby hospitals across Indian states and districts.",
    },
  },
  {
    match: (p) => p === "/donation-history",
    meta: {
      title: "Verified Donation History & Certificates | LifeLink — Blood Connect",
      description:
        "View verified completed blood donations and verify or download official LifeLink Blood Connect Certificates of Appreciation.",
    },
  },
  {
    match: (p) => p.startsWith("/tracker"),
    meta: {
      title: "Emergency Rescue Tracker | LifeLink — Blood Connect",
      description:
        "Track emergency blood requests across 7 coordination stages from submission and verification through blood bank confirmation.",
    },
  },
  {
    match: (p) => p === "/donor-circle",
    meta: {
      title: "Smart Emergency Donor Circle | LifeLink — Blood Connect",
      description:
        "Coordinate radius-filtered emergency donor outreach and live availability responses for critical blood needs.",
    },
  },
  {
    match: (p) => p === "/donor-card" || p.startsWith("/verify/"),
    meta: {
      title: "Digital Donor Identity Card | LifeLink — Blood Connect",
      description:
        "View and verify digital voluntary blood donor identity cards with QR code verification and privacy-safe details.",
      robots: "noindex, nofollow",
    },
  },
  {
    match: (p) => p === "/hemo-heroes",
    meta: {
      title: "HemoHeroes Recognition & Badges | LifeLink — Blood Connect",
      description:
        "Explore voluntary donor recognition milestones including First-Time Hero, Life Saver, Community Champion, and safe donation reminders.",
    },
  },
  {
    match: (p) => p === "/eligibility",
    meta: {
      title: "Donor Eligibility Awareness Guide | LifeLink — Blood Connect",
      description:
        "Preliminary blood donation awareness check covering age, weight, and donation interval before formal medical screening.",
    },
  },
  {
    match: (p) => p === "/camps",
    meta: {
      title: "Blood Donation Camps & Drives | LifeLink — Blood Connect",
      description:
        "Discover and register for upcoming voluntary blood donation camps hosted by colleges, NGOs, and hospitals.",
    },
  },
  {
    match: (p) => p === "/analytics",
    meta: {
      title: "Blood Demand & Shortage Early Warning Analytics | LifeLink — Blood Connect",
      description:
        "Inspect regional blood group stock distribution, request demand trends, and projected shortage early-warning indicators.",
    },
  },
  {
    match: (p) => p === "/assistant",
    meta: {
      title: "Blood Donation Guidance Assistant | LifeLink — Blood Connect",
      description:
        "Get clear answers on voluntary blood donation procedures, eligibility intervals, compatibility groups, and portal navigation.",
    },
  },
  {
    match: (p) => p === "/about",
    meta: {
      title: "About LifeLink — Blood Connect",
      description:
        "Learn how LifeLink connects voluntary blood donors, patients, hospitals, and verified blood banks safely and transparently.",
    },
  },
  {
    match: (p) => p === "/how-it-works",
    meta: {
      title: "How LifeLink Works | LifeLink — Blood Connect",
      description:
        "Step-by-step overview of donor registration, smart blood matching, 3-layer live availability maps, and verified donation certificates.",
    },
  },
  {
    match: (p) => p === "/auth" || p === "/profile" || p === "/admin" || p === "/blood-bank" || p === "/dashboard",
    meta: {
      title: "Portal Workspace | LifeLink — Blood Connect",
      description: DEFAULT_META.description,
      robots: "noindex, nofollow",
    },
  },
];

function upsertMeta(selector: string, attrName: "name" | "property", attrValue: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

export default function RouteSeo() {
  const { pathname } = useLocation();

  useEffect(() => {
    const matched = ROUTE_META.find((item) => item.match(pathname))?.meta ?? DEFAULT_META;
    document.title = matched.title;
    upsertMeta('meta[name="description"]', "name", "description", matched.description);
    upsertMeta('meta[name="robots"]', "name", "robots", matched.robots ?? "index, follow");
    upsertMeta('meta[property="og:title"]', "property", "og:title", matched.title);
    upsertMeta('meta[property="og:description"]', "property", "og:description", matched.description);
    upsertMeta('meta[name="twitter:title"]', "name", "twitter:title", matched.title);
    upsertMeta('meta[name="twitter:description"]', "name", "twitter:description", matched.description);
  }, [pathname]);

  return null;
}
