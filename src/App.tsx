import { Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef } from "react";
import { attachNativeBackButtonHandler } from "./lib/native";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import SosButton from "./components/SosButton";
import DemoBanner from "./components/DemoBanner";
import Sidebar from "./components/Sidebar";
import MobileTabBar from "./components/MobileTabBar";
import RouteSeo from "./components/RouteSeo";
import { useAuth } from "./context/AuthContext";
import Home from "./pages/Home";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Donate from "./pages/Donate";
import FindDonors from "./pages/FindDonors";
import Request from "./pages/Request";
import BloodAvailability from "./pages/BloodAvailability";
import LiveMap from "./pages/LiveMap";
import BloodBankDashboard from "./pages/BloodBankDashboard";
import DonorCircle from "./pages/DonorCircle";
import DonorCard from "./pages/DonorCard";
import HemoHeroes from "./pages/HemoHeroes";
import DonationHistory from "./pages/DonationHistory";
import Eligibility from "./pages/Eligibility";
import Tracker from "./pages/Tracker";
import Assistant from "./pages/Assistant";
import Camps from "./pages/Camps";
import Analytics from "./pages/Analytics";
import Profile from "./pages/Profile";
import AdminDashboard from "./pages/AdminDashboard";
import About from "./pages/About";
import HowItWorks from "./pages/HowItWorks";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function NativeBackHandler() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  useEffect(() => {
    return attachNativeBackButtonHandler(
      () => pathRef.current,
      () => navigate(-1)
    );
  }, [navigate]);

  return null;
}

export default function App() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const showSidebar = Boolean(user) && pathname !== "/";

  return (
    <>
      <ScrollToTop />
      <NativeBackHandler />
      <RouteSeo />
      <DemoBanner />
      <Navbar />

      <div className={showSidebar ? "mx-auto flex max-w-7xl flex-col gap-6 px-4 lg:flex-row lg:px-6" : ""}>
        {showSidebar && (
          <div className="hidden lg:block lg:pt-24">
            <Sidebar />
          </div>
        )}
        <div className={showSidebar ? "min-w-0 flex-1" : ""}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/donate" element={<Donate />} />
            <Route path="/donors" element={<FindDonors />} />
            <Route path="/request" element={<Request />} />
            <Route path="/availability" element={<BloodAvailability mode="all" />} />
            <Route path="/hospitals" element={<BloodAvailability mode="hospitals" />} />
            <Route path="/map" element={<LiveMap />} />
            <Route path="/blood-bank" element={<BloodBankDashboard />} />
            <Route path="/donor-circle" element={<DonorCircle />} />
            <Route path="/donor-card" element={<DonorCard />} />
            <Route path="/verify/:donorCode" element={<DonorCard />} />
            <Route path="/hemo-heroes" element={<HemoHeroes />} />
            <Route path="/donation-history" element={<DonationHistory />} />
            <Route path="/eligibility" element={<Eligibility />} />
            <Route path="/tracker" element={<Tracker />} />
            <Route path="/tracker/:id" element={<Tracker />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/camps" element={<Camps />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/about" element={<About />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
          </Routes>
        </div>
      </div>

      <Footer />
      <SosButton />
      <MobileTabBar />
    </>
  );
}
