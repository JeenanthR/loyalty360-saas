import React, { useState, useEffect } from "react";
import {
  LayoutDashboard, Gift, CreditCard, ShieldCheck, Store, Users, QrCode,
  Sparkles, LogOut, Check, Copy, ArrowRight, Plus, Award, TrendingUp,
  Zap, CheckCircle2, AlertCircle, RefreshCw, Search, Trash2,
  Megaphone, Activity, AlertTriangle, Receipt, Ticket, Crown, Mail
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid
} from "recharts";
import { apiRequest } from "./services/api";

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("loyalty360_user") || "null"));
  const [availableStores, setAvailableStores] = useState([]);


  const [business, setBusiness] = useState(() => JSON.parse(localStorage.getItem("loyalty360_business") || "null"));
  const [isRegister, setIsRegister] = useState(false);
  const [authView, setAuthView] = useState("landing");
  const [portalMode, setPortalMode] = useState("general");
  const [demoBill, setDemoBill] = useState(4500);
  const [demoStoreIdx, setDemoStoreIdx] = useState(0);
  const [activeNode, setActiveNode] = useState(0);
  const [pendingOtpEmail, setPendingOtpEmail] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    name: "", email: "", password: "", role: "business",
    businessName: "", businessId: "", phone: "", whatsappOptIn: true
  });

  const fetchStoresList = async () => {
    try {
      const list = await apiRequest("/auth/stores");
      if (Array.isArray(list)) {
        setAvailableStores(list);
        if (list.length > 0) {
          setFormData((prev) => ({ ...prev, businessId: prev.businessId || list[0]._id }));
        }
      }
    } catch {}
  };

  useEffect(() => {
    fetchStoresList();
  }, [authView, isRegister, formData.role]);


  useEffect(() => {
    if (!user || user.role !== "cashier") return;
    const bId = typeof user.businessId === "object" ? (user.businessId?._id || "") : (user.businessId || "");
    const bName = business?.businessName || "";
    apiRequest(`/loyalty/store-customers?businessId=${bId}&businessName=${encodeURIComponent(bName)}`)
      .then((res) => {
        if (res?.customers && Array.isArray(res.customers)) {
          setStoreCustomers(res.customers);
        }
      })
      .catch(() => {});
  }, [user, business]);

  // Dashboard states
  const [analytics, setAnalytics] = useState(null);
  const [rewards, setRewards] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [customerWallet, setCustomerWallet] = useState(null);
  const [adminOverview, setAdminOverview] = useState(null);
  const [platformUsers, setPlatformUsers] = useState([]);
  const [promoteEmail, setPromoteEmail] = useState("");

  // Super Admin filters & broadcast
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [broadcastInput, setBroadcastInput] = useState("");
  const [globalBanner, setGlobalBanner] = useState(null);

  // Forms & Interactive POS / Customer states
  const [rewardForm, setRewardForm] = useState({ title: "", pointsRequired: 100, description: "" });
  const [custRegForm, setCustRegForm] = useState({ name: "", email: "", phone: "" });
  const [posForm, setPosForm] = useState({ customerEmail: "", amountSpent: 1000, rewardId: "" });
  const [storeCustomers, setStoreCustomers] = useState([]);
  const [posMode, setPosMode] = useState("earn");
  const [lastPosReceipt, setLastPosReceipt] = useState(null);
  const [generatedVoucher, setGeneratedVoucher] = useState(null);

  useEffect(() => {
    fetch((import.meta.env.VITE_API_URL || "https://loyalty360-saas-server.vercel.app/api") + "/auth/stores")
      .then((r) => r.json())
      .then((list) => {
        if (Array.isArray(list)) {
          setAvailableStores(list);
          if (list.length > 0) {
            setFormData((prev) => ({ ...prev, businessId: prev.businessId || list[0]._id }));
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (message || error) {
      const t = setTimeout(() => { setMessage(""); setError(""); }, 4500);
      return () => clearTimeout(t);
    }
  }, [message, error]);

  useEffect(() => {
    if (!user) return;
    setActiveTab("overview");
    loadRoleData();
  }, [user]);

  const loadRoleData = async () => {
    try {
      const banner = await apiRequest("/analytics/broadcast").catch(() => null);
      if (banner) setGlobalBanner(banner);

      if (user.role === "business") {
        const [ana, rew, txs] = await Promise.all([
          apiRequest("/analytics/business"),
          apiRequest(`/loyalty/rewards/${user.businessId}`),
          apiRequest("/loyalty/transactions")
        ]);
        setAnalytics(ana);
        setRewards(Array.isArray(rew) ? rew : (rew?.rewards || []));
        setTransactions(Array.isArray(txs) ? txs : (txs?.transactions || []));
      } else if (user.role === "cashier") {
        const [rew, txs, custRes] = await Promise.all([
          apiRequest(`/loyalty/rewards/${user.businessId}`),
          apiRequest("/loyalty/transactions"),
          apiRequest(`/loyalty/store-customers?businessId=${typeof user.businessId === "object" ? (user.businessId?._id || "") : (user.businessId || "")}&businessName=${encodeURIComponent(business?.businessName || "")}`).catch(() => ({ customers: [] }))
        ]);
        setRewards(Array.isArray(rew) ? rew : (rew?.rewards || []));
        setTransactions(Array.isArray(txs) ? txs : (txs?.transactions || []));
        const apiCusts = custRes?.customers || [];
        const txList = Array.isArray(txs) ? txs : (txs?.transactions || []);
        const mergedMap = new Map(apiCusts.map((c) => [c.email.toLowerCase(), c]));
        for (const t of txList) {
          const em = t.customer?.email || t.customerEmail;
          if (em && !mergedMap.has(em.toLowerCase())) {
            mergedMap.set(em.toLowerCase(), {
              _id: t.customer?._id || t._id,
              name: t.customer?.name || em.split("@")[0],
              email: em,
              pointsBalance: 0
            });
          }
        }
        const custList = Array.from(mergedMap.values());
        setStoreCustomers(custList);
        if (custList.length > 0 && !posForm.customerEmail) {
          setPosForm((prev) => ({ ...prev, customerEmail: custList[0].email }));
        }
      } else if (user.role === "customer") {
        const wallet = await apiRequest("/loyalty/customer/me");
        setCustomerWallet(wallet);
      } else if (user.role === "admin") {
        const [overview, usersList] = await Promise.all([
          apiRequest("/analytics/admin"),
          apiRequest("/analytics/admin/users")
        ]);
        setAdminOverview(overview);
        setPlatformUsers(usersList || []);
        if (overview?.broadcast?.message) setBroadcastInput(overview.broadcast.message);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Password validation checks
  const pwChecks = {
    length: formData.password.length >= 8,
    upper: /[A-Z]/.test(formData.password),
    lower: /[a-z]/.test(formData.password),
    number: /\d/.test(formData.password),
    special: /[@$!%*?&#^()_\-+=]/.test(formData.password)
  };
  const isPasswordValid = Object.values(pwChecks).every(Boolean);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setError(""); setMessage("");
    if (isRegister && !isPasswordValid) return setError("Please satisfy all 5 password security rules.");
    setAuthLoading(true);
    try {
      const payload = portalMode === "customer" ? { ...formData, role: "customer", portalMode: "customer" } : { ...formData, portalMode: "general" };
      const data = await apiRequest(isRegister ? "/auth/register" : "/auth/login", "POST", payload);
      if (data.requiresVerification) {
        setPendingOtpEmail(data.email);
        setMessage(data.message);
        setAuthLoading(false);
        return;
      }
      completeLogin(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError(""); setAuthLoading(true);
    try {
      const data = await apiRequest("/auth/verify-otp", "POST", { email: pendingOtpEmail, otp: otpInput });
      setPendingOtpEmail(""); setOtpInput("");
      completeLogin(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const completeLogin = (data) => {
    if (portalMode === "customer" && data?.user?.role !== "customer") {
      setError("Access Denied: Only Customer VIP accounts can sign in here. Please use Business / Staff Sign In.");
      return;
    }
    localStorage.setItem("loyalty360_token", data.token);
    localStorage.setItem("loyalty360_user", JSON.stringify(data.user));
    if (data.business) {
      localStorage.setItem("loyalty360_business", JSON.stringify(data.business));
      setBusiness(data.business);
    }
    setUser(data.user);
    setMessage(data.message);
  };

  const handleLogout = () => {
    localStorage.clear();
    setUser(null);
    setBusiness(null);
  };


  const handleRegisterStoreCustomer = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await apiRequest("/loyalty/register-customer", "POST", {
        ...custRegForm,
        businessId: user?.businessId || business?._id,
        ownerId: user?.id || user?._id
      });
      setCustRegForm({ name: "", email: "", phone: "" });
      setMessage(res.message || "Customer registered! Ask them to activate via Customer Portal OTP.");
      loadRoleData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateReward = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await apiRequest("/loyalty/rewards", "POST", {
        ...rewardForm,
        businessId: user?.businessId || business?._id,
        ownerId: user?.id || user?._id
      });
      if (res?.reward) {
        setRewards((prev) => [res.reward, ...prev]);
      }
      setRewardForm({ title: "", pointsRequired: 100, description: "" });
      setMessage("New reward published to catalog!");
      loadRoleData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePosSubmit = async (e) => {
    e.preventDefault();
    try {
      if (posMode === "earn") {
        const pts = Math.floor(Number(posForm.amountSpent) / 1000);
        const res = await apiRequest("/loyalty/earn", "POST", {
          customerEmail: posForm.customerEmail,
          amountSpent: Number(posForm.amountSpent),
          businessId: user?.businessId || business?._id,
          cashierId: user?.id || user?._id
        });
        setLastPosReceipt({
          receiptNo: "L360-" + Math.floor(100000 + Math.random() * 900000),
          customerEmail: posForm.customerEmail,
          type: "EARN",
          amountSpent: Number(posForm.amountSpent),
          points: pts,
          newBalance: res.pointsBalance ?? res.account?.pointsBalance ?? pts,
          time: new Date().toLocaleTimeString()
        });
        setMessage(res.message || "Points issued & E-Receipt emailed!");
      } else {
        const selectedReward = rewards.find((r) => r._id === posForm.rewardId);
        const res = await apiRequest("/loyalty/redeem", "POST", {
          customerEmail: posForm.customerEmail,
          rewardId: posForm.rewardId,
          businessId: user?.businessId || business?._id,
          cashierId: user?.id || user?._id
        });
        setLastPosReceipt({
          receiptNo: "L360-" + Math.floor(100000 + Math.random() * 900000),
          customerEmail: posForm.customerEmail,
          type: "REDEEM",
          rewardTitle: (selectedReward?.title || selectedReward?.name) || "Store Reward",
          points: selectedReward?.pointsRequired || 0,
          newBalance: res.account?.pointsBalance ?? 0,
          time: new Date().toLocaleTimeString()
        });
        setMessage(res.message || "Reward redeemed & E-Receipt emailed!");
      }
      setPosForm((prev) => ({ ...prev }));
      loadRoleData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpgradePolar = async () => {
    try {
      const res = await apiRequest("/integrations/polar/checkout", "POST", { businessId: user?.businessId, successUrl: window.location.origin + "/?polar_success=true&businessId=" + (user?.businessId || "") });
      if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
      } else {
        setMessage(res.message || "Pro Plan Activated!");
        loadRoleData();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("polar_success") === "true" && user) {
      const bizId = params.get("businessId") || user?.businessId;
      apiRequest("/integrations/polar/confirm", "POST", { businessId: bizId })
        .then((res) => {
          if (res.business) setBusiness(res.business);
          else setBusiness((prev) => ({ ...(prev || {}), plan: "pro" }));
          setMessage(res.message || "★ Pro SaaS Plan Activated via Polar!");
          window.history.replaceState({}, "", window.location.pathname);
          if (typeof loadRoleData === "function") loadRoleData();
        })
        .catch(() => {
          setBusiness((prev) => ({ ...(prev || {}), plan: "pro" }));
          window.history.replaceState({}, "", window.location.pathname);
        });
    }
  }, [user]);

  const handlePromoteUser = async (emailToPromote, makeAdmin = true) => {
    try {
      const res = await apiRequest("/analytics/admin/promote", "PATCH", {
        email: emailToPromote,
        makeAdmin
      });
      setMessage(res.message);
      setPromoteEmail("");
      loadRoleData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteUser = async (userId, email) => {
    if (!window.confirm("Delete this user? If this is a Business Owner, their entire Company, Cashiers, Rewards, and Loyalty records will also be permanently deleted!")) return;
    try {
      const res = await apiRequest(`/analytics/admin/users/${userId}`, "DELETE");
      setMessage(res.message);
      loadRoleData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleTenant = async (bizId) => {
    try {
      await apiRequest(`/analytics/admin/business/${bizId}/toggle`, "PATCH");
      setMessage("Tenant status updated.");
      loadRoleData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTogglePlan = async (bizId) => {
    try {
      const res = await apiRequest(`/analytics/admin/business/${bizId}/plan`, "PATCH");
      setMessage(res.message);
      loadRoleData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePublishBroadcast = async (active) => {
    try {
      const res = await apiRequest("/analytics/admin/broadcast", "POST", {
        active,
        message: broadcastInput
      });
      setGlobalBanner(res.broadcast);
      if (!active) setBroadcastInput("");
      setMessage(res.message);
    } catch (err) {
      setError(err.message);
    }
  };

  // Compute Top VIP Customers Leaderboard from real transactions
  const vipLeaderboard = Object.values(
    transactions.reduce((acc, tx) => {
      const email = tx.customer?.email || "member@loyalty360.com";
      const name = tx.customer?.name || email.split("@")[0];
      if (!acc[email]) acc[email] = { name, email, earned: 0, visits: 0 };
      if (tx.type === "earn") {
        acc[email].earned += tx.points || 0;
        acc[email].visits += 1;
      }
      return acc;
    }, {})
  )
    .sort((a, b) => b.earned - a.earned)
    .slice(0, 5);

  const filteredUsers = (platformUsers || []).filter((u) => {
    const matchesSearch =
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.name.toLowerCase().includes(userSearch.toLowerCase());
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const chartData = [
    { day: "Mon", points: 420 },
    { day: "Tue", points: 680 },
    { day: "Wed", points: 540 },
    { day: "Thu", points: 890 },
    { day: "Fri", points: 1120 },
    { day: "Sat", points: 1450 },
    { day: "Sun", points: analytics?.totalPointsIssued || 1280 }
  ];

  // Customer Tier Progress Calculation
  const customerPoints = customerWallet?.accounts?.[0]?.pointsBalance ?? 0;
  const currentTier = customerPoints >= 3000 ? "Platinum" : customerPoints >= 1500 ? "Gold" : customerPoints >= 500 ? "Silver" : "Bronze";
  const nextTierTarget = customerPoints >= 3000 ? 5000 : customerPoints >= 1500 ? 3000 : customerPoints >= 500 ? 1500 : 500;
  const tierProgress = Math.min(100, Math.round((customerPoints / nextTierTarget) * 100));

  // ==================== 1. EDITORIAL EMERALD-NOIR LANDING & SPLIT AUTH ====================
  if (!user) {
    const ContourWaveBg = () => (
      <svg viewBox="0 0 1440 800" fill="none" xmlns="http://www.w3.org/2000/svg"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.34, pointerEvents: "none" }}>
        <path d="M-100 180 C 260 90, 520 290, 880 190 C 1180 110, 1340 230, 1560 160" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.38" />
        <path d="M-100 260 C 280 170, 540 370, 900 270 C 1200 190, 1360 310, 1560 240" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.28" />
        <path d="M-100 350 C 240 260, 560 450, 920 350 C 1220 270, 1350 390, 1560 320" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.22" />
        <path d="M-100 460 C 300 370, 580 560, 940 460 C 1240 380, 1370 500, 1560 430" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.3" />
        <path d="M-100 580 C 260 490, 520 670, 880 570 C 1180 490, 1340 610, 1560 540" stroke="#94a3b8" strokeWidth="1" strokeOpacity="0.25" />
      </svg>
    );

    const GuillocheCardPreview = ({ storeName = "Your Flagship Shop", points = "1,250", holder = "A. VIP MEMBER" }) => (
      <div className="vip-card-3d" style={{ maxWidth: "410px", width: "100%", padding: "1.75rem" }}>
        <svg viewBox="0 0 200 200" style={{ position: "absolute", right: "-28px", top: "-24px", width: "185px", height: "185px", opacity: 0.24, pointerEvents: "none" }}>
          <circle cx="100" cy="100" r="82" stroke="#94a3b8" strokeWidth="1" fill="none" strokeDasharray="4 4" />
          <circle cx="100" cy="100" r="64" stroke="#94a3b8" strokeWidth="1.2" fill="none" />
          <circle cx="100" cy="100" r="46" stroke="#38bdf8" strokeWidth="1" fill="none" strokeDasharray="2 3" />
          <circle cx="100" cy="100" r="26" stroke="rgba(6, 182, 212, 0.14)" strokeWidth="1.4" fill="none" />
          <circle cx="100" cy="100" r="6" fill="#94a3b8" />
        </svg>

        <div style={{ fontSize: "0.66rem", letterSpacing: "0.14em", textTransform: "uppercase", color: "#94a3b8", fontWeight: 700 }}>
          Loyalty Digital Card
        </div>
        <div className="font-editorial" style={{ fontSize: "1.6rem", color: "#ffffff", marginTop: "0.15rem" }}>
          {storeName}
        </div>

        <div style={{ marginTop: "1.75rem" }}>
          <div style={{ fontSize: "0.65rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "#94a3b8", fontWeight: 700 }}>
            Available Points
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: "0.45rem", marginTop: "0.15rem" }}>
            <span className="font-editorial" style={{ fontSize: "3rem", lineHeight: 1, color: "#ffffff" }}>{points}</span>
            <span className="mono" style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>PTS</span>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1.6rem", paddingTop: "0.85rem", borderTop: "1px solid rgba(255,255,255,0.14)", fontSize: "0.72rem", color: "#94a3b8" }}>
          <span className="mono" style={{ letterSpacing: "0.08em" }}>{holder}</span>
          <span className="mono" style={{ opacity: 0.85 }}>•••• 0360 2026</span>
        </div>
      </div>
    );

    if (authView === "landing" && !pendingOtpEmail) {
      return (
        <div style={{
          minHeight: "100vh",
          background: "radial-gradient(circle at 75% 30%, rgba(6, 182, 212, 0.16) 0%, transparent 48%), #06070a",
          color: "#f8fafc",
          position: "relative",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column"
        }}>
          <ContourWaveBg />

          <header style={{
            width: "100%", maxWidth: "1220px", margin: "0 auto",
            padding: "1.45rem 1.75rem", display: "flex", alignItems: "center", justifyContent: "space-between",
            position: "relative", zIndex: 2
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
              <div style={{
                width: 34, height: 34, borderRadius: "50%",
                border: "1.5px solid #38bdf8", background: "rgba(6, 182, 212, 0.16)",
                display: "grid", placeItems: "center", color: "#38bdf8"
              }}>
                <Sparkles size={16} />
              </div>
              <span className="font-editorial" style={{ fontSize: "1.55rem", color: "#ffffff" }}>
                Loyalty<sup style={{ fontSize: "0.7rem", color: "#38bdf8", fontFamily: "JetBrains Mono" }}>360</sup>
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "1.35rem" }}>
              <button
                type="button"
                onClick={() => { setPortalMode("customer"); setIsRegister(false); setFormData({ ...formData, role: "customer" }); setAuthView("auth"); setError(""); }}
                style={{ background: "none", border: "none", color: "#cbd5e1", fontSize: "0.86rem", fontWeight: 600, cursor: "pointer" }}
              >
                Customer portal
              </button>
              <button
                type="button"
                onClick={() => { setPortalMode("general"); setIsRegister(false); setAuthView("auth"); setError(""); }}
                style={{ background: "none", border: "none", color: "#cbd5e1", fontSize: "0.86rem", fontWeight: 600, cursor: "pointer" }}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => { setPortalMode("general"); setIsRegister(true); setAuthView("auth"); setError(""); }}
                className="btn btn-emerald"
                style={{ padding: "0.55rem 1.1rem", borderRadius: "9px", fontSize: "0.84rem" }}
              >
                Start free
              </button>
            </div>
          </header>

          <main style={{
            flex: 1, width: "100%", maxWidth: "1220px", margin: "0 auto",
            padding: "2.5rem 1.75rem 4rem",
            display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
            gap: "3.5rem", alignItems: "center", position: "relative", zIndex: 2
          }}>
            <div>
              <div className="mono" style={{ fontSize: "0.72rem", letterSpacing: "0.14em", textTransform: "uppercase", color: "#38bdf8", fontWeight: 700 }}>
                Customer Loyalty for Growing Businesses
              </div>

              <h1 className="font-editorial" style={{
                fontSize: "clamp(3rem, 5.4vw, 4.65rem)",
                lineHeight: 1.03,
                fontWeight: 400,
                marginTop: "1rem",
                color: "#f8fafc"
              }}>
                Replace the paper card with a{" "}
                <span className="text-luxe-gradient" style={{ fontStyle: "italic", paddingRight: "0.08em" }}>ledger</span>{" "}
                customers love.
              </h1>

              <p style={{ color: "#94a3b8", fontSize: "1.02rem", lineHeight: 1.68, marginTop: "1.35rem", maxWidth: "500px" }}>
                Loyalty360 gives every shop its own points engine, instant QR wallets, automated Gmail e-receipts, and Polar SaaS billing on one secure multi-tenant platform.
              </p>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.9rem", marginTop: "2.1rem" }}>
                <button
                  type="button"
                  onClick={() => { setPortalMode("general"); setIsRegister(true); setFormData({ ...formData, role: "business" }); setAuthView("auth"); setError(""); }}
                  className="btn btn-emerald"
                  style={{ padding: "0.88rem 1.45rem", fontSize: "0.9rem" }}
                >
                  Create a business account <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => { setPortalMode("general"); setIsRegister(false); setAuthView("auth"); setError(""); }}
                  className="btn btn-outline"
                  style={{ padding: "0.88rem 1.4rem", fontSize: "0.9rem" }}
                >
                  Sign in to dashboard
                </button>
              </div>
            </div>

                        {/* Right Interactive Multi-Tenant Hub & Spoke Architecture Matrix (No Card / No Phone) */}
            <div style={{ position: "relative", maxWidth: "490px", width: "100%", justifySelf: "center" }}>
              {(() => {
                const nodes = [
                  {
                    id: 0,
                    tag: "01 • POS ENGINE",
                    title: "Cashier Till Sync",
                    metric: "1 PT / Rs. 1,000",
                    endpoint: "POST /api/loyalty/earn",
                    detail: "Atomic bill calculation & instant tenant ledger write in < 45ms.",
                    color: "#38bdf8"
                  },
                  {
                    id: 1,
                    tag: "02 • QR WALLET",
                    title: "Customer Pass",
                    metric: "Dynamic Tiering",
                    endpoint: "GET /api/loyalty/wallet",
                    detail: "Multi-store point balances, Bronze-to-Platinum velocity & instant QR claim.",
                    color: "#94a3b8"
                  },
                  {
                    id: 2,
                    tag: "03 • SAAS BILLING",
                    title: "Polar.sh Pro Tier",
                    metric: "$29/mo Verified",
                    endpoint: "POST /api/integrations/polar",
                    detail: "Automated checkout sessions, webhook verification & tenant plan unlocks.",
                    color: "#a78bfa"
                  },
                  {
                    id: 3,
                    tag: "04 • DISPATCH",
                    title: "Gmail E-Receipts",
                    metric: "HTML + OTP",
                    endpoint: "SMTP / TLS 1.3 Verified",
                    detail: "Branded transaction invoices & 6-digit security OTPs delivered instantly.",
                    color: "#38bdf8"
                  }
                ];
                const current = nodes[activeNode] || nodes[0];

                return (
                  <div style={{
                    background: "radial-gradient(circle at 50% 42%, rgba(251, 191, 36, 0.09) 0%, rgba(13, 19, 34, 0.96) 72%)",
                    border: "1px solid rgba(148, 163, 184, 0.16)",
                    borderRadius: "24px",
                    padding: "1.5rem",
                    boxShadow: "0 30px 65px -15px rgba(0, 0, 0, 0.75)",
                    position: "relative",
                    overflow: "hidden"
                  }}>
                    {/* Top Telemetry Header */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.15rem" }}>
                      <span className="mono" style={{ fontSize: "0.68rem", color: "#94a3b8", letterSpacing: "0.12em", textTransform: "uppercase" }}>
                        MULTI-TENANT EVENT TOPOLOGY
                      </span>
                      <span className="mono" style={{ fontSize: "0.66rem", color: "#38bdf8", background: "rgba(251,191,36,0.12)", border: "1px solid rgba(251,191,36,0.3)", padding: "0.22rem 0.6rem", borderRadius: "999px", fontWeight: 700 }}>
                        ● {availableStores.length || 1} ACTIVE TENANTS
                      </span>
                    </div>

                    {/* Interactive Hub-and-Spoke Node Diagram */}
                    <div style={{ position: "relative", padding: "0.5rem 0" }}>
                      {/* Connecting SVG Circuit Lines */}
                      <svg viewBox="0 0 440 230" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
                        <line x1="110" y1="55" x2="220" y2="115" stroke={activeNode === 0 ? "#38bdf8" : "rgba(148,163,184,0.18)"} strokeWidth={activeNode === 0 ? "2" : "1"} strokeDasharray={activeNode === 0 ? "none" : "4 4"} />
                        <line x1="330" y1="55" x2="220" y2="115" stroke={activeNode === 1 ? "#94a3b8" : "rgba(148,163,184,0.18)"} strokeWidth={activeNode === 1 ? "2" : "1"} strokeDasharray={activeNode === 1 ? "none" : "4 4"} />
                        <line x1="110" y1="175" x2="220" y2="115" stroke={activeNode === 2 ? "#a78bfa" : "rgba(148,163,184,0.18)"} strokeWidth={activeNode === 2 ? "2" : "1"} strokeDasharray={activeNode === 2 ? "none" : "4 4"} />
                        <line x1="330" y1="175" x2="220" y2="115" stroke={activeNode === 3 ? "#38bdf8" : "rgba(148,163,184,0.18)"} strokeWidth={activeNode === 3 ? "2" : "1"} strokeDasharray={activeNode === 3 ? "none" : "4 4"} />
                        <circle cx="220" cy="115" r="38" fill="none" stroke={current.color} strokeOpacity="0.28" strokeWidth="1" strokeDasharray="3 3" />
                      </svg>

                      {/* Top 2 Spoke Nodes */}
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3.2rem", position: "relative", zIndex: 2 }}>
                        {nodes.slice(0, 2).map((n) => {
                          const isSel = activeNode === n.id;
                          return (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => setActiveNode(n.id)}
                              style={{
                                textAlign: "left",
                                background: isSel ? "rgba(30, 41, 59, 0.96)" : "rgba(17, 24, 39, 0.88)",
                                border: isSel ? `1px solid ${n.color}` : "1px solid rgba(148,163,184,0.15)",
                                borderRadius: "14px",
                                padding: "0.75rem 0.85rem",
                                cursor: "pointer",
                                boxShadow: isSel ? `0 10px 25px -8px ${n.color}55` : "none",
                                transition: "all 0.18s ease"
                              }}
                            >
                              <div className="mono" style={{ fontSize: "0.6rem", color: n.color, fontWeight: 700 }}>{n.tag}</div>
                              <div style={{ fontSize: "0.84rem", fontWeight: 700, color: "#f8fafc", marginTop: "0.18rem" }}>{n.title}</div>
                              <div className="mono" style={{ fontSize: "0.66rem", color: "#94a3b8", marginTop: "0.15rem" }}>{n.metric}</div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Central Core Hub Emblem */}
                      <div style={{ display: "flex", justifyContent: "center", margin: "0.75rem 0", position: "relative", zIndex: 3 }}>
                        <div style={{
                          width: 66, height: 66, borderRadius: "20px",
                          background: "linear-gradient(135deg, #151b2b 0%, #090c14 100%)",
                          border: `1.5px solid ${current.color}`,
                          boxShadow: `0 0 32px ${current.color}44`,
                          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center"
                        }}>
                          <Sparkles size={18} color={current.color} />
                          <span className="mono" style={{ fontSize: "0.58rem", fontWeight: 800, color: "#f8fafc", marginTop: "0.2rem" }}>L360 CORE</span>
                        </div>
                      </div>

                      {/* Bottom 2 Spoke Nodes */}
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3.2rem", position: "relative", zIndex: 2 }}>
                        {nodes.slice(2, 4).map((n) => {
                          const isSel = activeNode === n.id;
                          return (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => setActiveNode(n.id)}
                              style={{
                                textAlign: "left",
                                background: isSel ? "rgba(30, 41, 59, 0.96)" : "rgba(17, 24, 39, 0.88)",
                                border: isSel ? `1px solid ${n.color}` : "1px solid rgba(148,163,184,0.15)",
                                borderRadius: "14px",
                                padding: "0.75rem 0.85rem",
                                cursor: "pointer",
                                boxShadow: isSel ? `0 10px 25px -8px ${n.color}55` : "none",
                                transition: "all 0.18s ease"
                              }}
                            >
                              <div className="mono" style={{ fontSize: "0.6rem", color: n.color, fontWeight: 700 }}>{n.tag}</div>
                              <div style={{ fontSize: "0.84rem", fontWeight: 700, color: "#f8fafc", marginTop: "0.18rem" }}>{n.title}</div>
                              <div className="mono" style={{ fontSize: "0.66rem", color: "#94a3b8", marginTop: "0.15rem" }}>{n.metric}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Bottom Live API Inspector Bar */}
                    <div style={{
                      marginTop: "1.15rem",
                      background: "#0b0d13",
                      border: "1px solid rgba(148,163,184,0.14)",
                      borderRadius: "14px",
                      padding: "0.9rem 1rem"
                    }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", marginBottom: "0.35rem" }}>
                        <code className="mono" style={{ fontSize: "0.72rem", color: current.color, fontWeight: 700 }}>
                          {current.endpoint}
                        </code>
                        <span className="mono" style={{ fontSize: "0.64rem", color: "#94a3b8" }}>CLICK NODE TO INSPECT</span>
                      </div>
                      <p style={{ fontSize: "0.78rem", color: "#cbd5e1", lineHeight: 1.45 }}>
                        {current.detail}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>
          </main>
        </div>
      );
    }

    return (
      <div style={{
        minHeight: "100vh",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
        background: "#06070a",
        color: "#f8fafc"
      }}>
        <div style={{
          background: "radial-gradient(circle at 30% 40%, rgba(139, 92, 246, 0.16) 0%, transparent 55%), #141824",
          borderRight: "1px solid rgba(148, 163, 184, 0.12)",
          padding: "2.5rem clamp(1.5rem, 4vw, 3.5rem)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          position: "relative",
          overflow: "hidden"
        }}>
          <ContourWaveBg />

          <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div
              onClick={() => { setAuthView("landing"); setPendingOtpEmail(""); }}
              style={{ display: "flex", alignItems: "center", gap: "0.6rem", cursor: "pointer" }}
            >
              <div style={{ width: 32, height: 32, borderRadius: "50%", border: "1.5px solid #38bdf8", background: "rgba(6, 182, 212,0.14)", display: "grid", placeItems: "center", color: "#38bdf8" }}>
                <Sparkles size={15} />
              </div>
              <span className="font-editorial" style={{ fontSize: "1.45rem", color: "#ffffff" }}>
                Loyalty<sup style={{ fontSize: "0.68rem", color: "#38bdf8", fontFamily: "JetBrains Mono" }}>360</sup>
              </span>
            </div>

            <button
              type="button"
              onClick={() => { setAuthView("landing"); setPendingOtpEmail(""); }}
              style={{ background: "none", border: "none", color: "#8fa3b8", fontSize: "0.8rem", cursor: "pointer" }}
            >
              ← Overview
            </button>
          </div>

          <div style={{ position: "relative", zIndex: 2, margin: "2.5rem 0" }}>
            <div className="mono" style={{ fontSize: "0.7rem", letterSpacing: "0.14em", textTransform: "uppercase", color: "#38bdf8", fontWeight: 700 }}>
              For Shops, Cafés & Multi-Branch Retail
            </div>
            <h1 className="font-editorial" style={{ fontSize: "clamp(2.5rem, 4vw, 3.45rem)", lineHeight: 1.06, fontWeight: 400, marginTop: "0.75rem" }}>
              Every purchase,{" "}
              <span style={{ color: "#38bdf8", fontStyle: "italic" }}>remembered.</span>
            </h1>

            {/* Live Multi-Tenant Activity Stream + Role Matrix (No Card) */}
            <div style={{ marginTop: "1.85rem", display: "flex", flexDirection: "column", gap: "0.75rem", maxWidth: "460px" }}>
              <div style={{
                background: "rgba(13, 19, 34, 0.94)",
                border: "1px solid rgba(148, 163, 184, 0.16)",
                borderRadius: "16px",
                padding: "1rem 1.15rem",
                boxShadow: "0 20px 45px -12px rgba(0, 0, 0, 0.65)"
              }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.75rem" }}>
                  <span className="mono" style={{ fontSize: "0.66rem", color: "#38bdf8", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" }}>
                    ● LIVE LEDGER TELEMETRY
                  </span>
                  <span className="mono" style={{ fontSize: "0.64rem", color: "#94a3b8" }}>
                    MONGODB ATLAS SYNCED
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
                  {[
                    { badge: "POS TILL", color: "#38bdf8", title: "Bill Rs. 4,500 • Instant Point Accrual", meta: "+45 PTS credited & HTML E-Receipt sent" },
                    { badge: "VIP CLAIM", color: "#94a3b8", title: "Reward Redeemed • Atomic Balance Lock", meta: "Zero double-spend verification passed" },
                    { badge: "POLAR PRO", color: "#a78bfa", title: "Merchant SaaS Tier • Webhook Verified", meta: "Unlimited rewards & multi-cashier active" }
                  ].map((row, idx) => (
                    <div key={idx} style={{
                      background: "#090f1d",
                      border: "1px solid rgba(148, 163, 184, 0.11)",
                      borderRadius: "11px",
                      padding: "0.62rem 0.8rem",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.6rem"
                    }}>
                      <div>
                        <div style={{ fontSize: "0.79rem", fontWeight: 700, color: "#f8fafc" }}>{row.title}</div>
                        <div style={{ fontSize: "0.7rem", color: "#94a3b8", marginTop: "0.1rem" }}>{row.meta}</div>
                      </div>
                      <span className="mono" style={{
                        fontSize: "0.6rem", fontWeight: 800, color: row.color,
                        background: `${row.color}18`, border: `1px solid ${row.color}44`,
                        padding: "0.22rem 0.5rem", borderRadius: "7px", flexShrink: 0
                      }}>
                        {row.badge}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {portalMode !== "customer" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.55rem" }}>
                {[
                  { role: "business", label: "Business Owner", desc: "Store analytics & Polar Pro", accent: "#38bdf8" },
                  { role: "cashier", label: "Cashier POS", desc: "Till billing & redemptions", accent: "#94a3b8" },
                  { role: "customer", label: "VIP Customer", desc: "QR pass & tier rewards", accent: "#38bdf8" },
                  { role: "admin", label: "Super Admin", desc: "Global tenants & audit feed", accent: "#a78bfa" }
                ].map((p) => (
                  <button
                    key={p.role}
                    type="button"
                    onClick={() => {
                      if (p.role !== "admin") {
                        setIsRegister(true);
                        setFormData({ ...formData, role: p.role });
                      } else {
                        setIsRegister(false);
                      }
                    }}
                    style={{
                      textAlign: "left",
                      background: "rgba(17, 24, 39, 0.85)",
                      border: "1px solid rgba(148, 163, 184, 0.14)",
                      borderRadius: "12px",
                      padding: "0.65rem 0.8rem",
                      cursor: "pointer"
                    }}
                  >
                    <div style={{ fontSize: "0.78rem", fontWeight: 700, color: p.accent }}>{p.label}</div>
                    <div style={{ fontSize: "0.69rem", color: "#94a3b8", marginTop: "0.1rem" }}>{p.desc}</div>
                  </button>
                ))}
              </div>

              )}
            </div>
          </div>

          <div style={{ position: "relative", zIndex: 2, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1.1rem", paddingTop: "1.25rem", borderTop: "1px solid rgba(148,163,184,0.12)" }}>
            <div>
              <div className="mono" style={{ fontSize: "0.7rem", color: "#38bdf8", fontWeight: 700 }}>01</div>
              <div style={{ fontSize: "0.84rem", fontWeight: 700, marginTop: "0.2rem" }}>Points at the till</div>
              <div style={{ fontSize: "0.74rem", color: "#8fa3b8", marginTop: "0.15rem" }}>Instant POS calculation on every bill.</div>
            </div>
            <div>
              <div className="mono" style={{ fontSize: "0.7rem", color: "#38bdf8", fontWeight: 700 }}>02</div>
              <div style={{ fontSize: "0.84rem", fontWeight: 700, marginTop: "0.2rem" }}>Rewards on demand</div>
              <div style={{ fontSize: "0.74rem", color: "#8fa3b8", marginTop: "0.15rem" }}>Atomic balance validation at redemption.</div>
            </div>
            <div>
              <div className="mono" style={{ fontSize: "0.7rem", color: "#38bdf8", fontWeight: 700 }}>03</div>
              <div style={{ fontSize: "0.84rem", fontWeight: 700, marginTop: "0.2rem" }}>Branded E-Receipts</div>
              <div style={{ fontSize: "0.74rem", color: "#8fa3b8", marginTop: "0.15rem" }}>Automated Gmail & QR ledger updates.</div>
            </div>
          </div>
        </div>

        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2.5rem 1.75rem",
          background: "#0b0d13"
        }}>
          <div style={{ width: "100%", maxWidth: "415px" }}>
            <div className="mono" style={{ fontSize: "0.7rem", letterSpacing: "0.14em", textTransform: "uppercase", color: "#38bdf8", fontWeight: 700 }}>
              {pendingOtpEmail ? "Security Verification" : portalMode === "customer" ? "VIP Member Portal • Customers Only" : isRegister ? "Workspace Onboarding" : "Business & Staff Sign In"}
            </div>

            <h2 className="font-editorial" style={{ fontSize: "2.35rem", fontWeight: 400, color: "#ffffff", marginTop: "0.3rem" }}>
              {pendingOtpEmail ? "Verify your inbox" : portalMode === "customer" ? (isRegister ? "Join VIP Rewards" : "Customer Sign In") : isRegister ? "Create your ledger" : "Open your ledger"}
            </h2>
            <p style={{ color: "#8fa3b8", fontSize: "0.86rem", marginTop: "0.3rem", marginBottom: "1.65rem" }}>
              {pendingOtpEmail
                ? `Enter the 6-digit verification code sent to ${pendingOtpEmail}`
                : isRegister
                ? "Set up your role workspace with verified Gmail OTP protection."
                : portalMode === "customer" ? "Sign in with your Customer account to view your QR pass, points & rewards." : "Business owners, cashiers, and admins — sign in to your workspace."}
            </p>

            {pendingOtpEmail ? (
              <form onSubmit={handleVerifyOtp} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <input
                  type="text" maxLength={6} placeholder="000000" value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                  className="mono"
                  style={{ textAlign: "center", fontSize: "1.6rem", fontWeight: 700, letterSpacing: "0.4em" }}
                  required
                />
                <button type="submit" disabled={authLoading} className="btn btn-emerald" style={{ width: "100%", padding: "0.9rem" }}>
                  {authLoading ? "Verifying..." : "Verify & Activate Account"} <Check size={17} />
                </button>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem" }}>
                  <span onClick={async () => { const r = await apiRequest("/auth/resend-otp", "POST", { email: pendingOtpEmail }); setMessage(r.message); }} style={{ color: "#38bdf8", fontWeight: 700, cursor: "pointer" }}>Resend OTP</span>
                  <span onClick={() => { setPendingOtpEmail(""); setOtpInput(""); }} style={{ color: "#8fa3b8", cursor: "pointer" }}>Change Email</span>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAuthSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
                {isRegister && (
                  <>
                    <div>
                      <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "0.35rem" }}>Full Name</label>
                      <input type="text" placeholder="Ramesh Jeenanth" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
                    </div>
                    {portalMode === "customer" ? (
                      <div style={{ background: "rgba(6, 182, 212, 0.14)", border: "1px solid rgba(56, 189, 248, 0.35)", borderRadius: "10px", padding: "0.65rem 0.85rem", fontSize: "0.78rem", color: "#38bdf8", fontWeight: 700 }}>
                        ✓ Activate Pre-Registered Store Membership (Gmail OTP)
                      </div>
                    ) : (
                      <div>
                        <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "0.35rem" }}>Portal Role</label>
                        <select value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })}>
                          <option value="business">Business Owner (Tenant Admin)</option>
                          <option value="cashier">Cashier (Store POS Terminal)</option>
                          <option value="customer">Customer (VIP Member Wallet)</option>
                        </select>
                      </div>
                    )}
                    {formData.role === "business" && (
                      <div>
                        <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "0.35rem" }}>Store / Brand Name</label>
                        <input type="text" placeholder="e.g. PizzaHut Colombo" value={formData.businessName} onChange={(e) => setFormData({ ...formData, businessName: e.target.value })} required />
                      </div>
                    )}
                    {formData.role === "cashier" && (
                      <div style={{ display: "grid", gap: "0.65rem" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <label style={{ fontSize: "0.76rem", fontWeight: 600, color: "#cbd5e1" }}>
                            Assigned Store ({availableStores.length} active)
                          </label>
                          <button
                            type="button"
                            onClick={fetchStoresList}
                            style={{ background: "none", border: "none", color: "#38bdf8", fontSize: "0.72rem", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
                          >
                            <RefreshCw size={12} /> Refresh Stores
                          </button>
                        </div>
                        <select
                          value={formData.businessId}
                          onChange={(e) => setFormData({ ...formData, businessId: e.target.value })}
                          required
                        >
                          <option value="">-- Select Store Branch --</option>
                          {availableStores.map((st) => (
                            <option key={st._id} value={st._id}>
                              {st.businessName} (Auto-Fill Tenant ID)
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Auto-filled Unique Tenant ID"
                          value={formData.businessId}
                          onChange={(e) => setFormData({ ...formData, businessId: e.target.value })}
                          className="mono"
                          style={{ fontSize: "0.8rem" }}
                          required
                        />
                      </div>
                    )}
                    {formData.role === "customer" && (
                      <div>
                        <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "0.35rem" }}>WhatsApp Number</label>
                        <input type="text" placeholder="+94771234567" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
                      </div>
                    )}
                  </>
                )}

                <div>
                  <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "0.35rem" }}>Email</label>
                  <input type="email" placeholder="you@business.lk" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} required />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "0.35rem" }}>Password</label>
                  <input type="password" placeholder="••••••••" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} required />
                </div>

                {isRegister && (
                  <div style={{ background: "#0c1324", border: "1px solid rgba(148,163,184,0.16)", borderRadius: "12px", padding: "0.75rem 0.9rem", fontSize: "0.75rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.35rem" }}>
                    <span style={{ color: pwChecks.length ? "#38bdf8" : "#64748b", fontWeight: 600 }}>{pwChecks.length ? "✓" : "○"} 8+ Characters</span>
                    <span style={{ color: pwChecks.upper ? "#38bdf8" : "#64748b", fontWeight: 600 }}>{pwChecks.upper ? "✓" : "○"} 1 Capital (A-Z)</span>
                    <span style={{ color: pwChecks.lower ? "#38bdf8" : "#64748b", fontWeight: 600 }}>{pwChecks.lower ? "✓" : "○"} 1 Small (a-z)</span>
                    <span style={{ color: pwChecks.number ? "#38bdf8" : "#64748b", fontWeight: 600 }}>{pwChecks.number ? "✓" : "○"} 1 Number (0-9)</span>
                    <span style={{ color: pwChecks.special ? "#38bdf8" : "#64748b", fontWeight: 600, gridColumn: "span 2" }}>{pwChecks.special ? "✓" : "○"} 1 Symbol (@$!%*?&#)</span>
                  </div>
                )}

                {error && (
                  <div style={{
                    background: "rgba(244, 63, 94, 0.16)",
                    border: "1px solid rgba(244, 63, 94, 0.55)",
                    color: "#fecdd3",
                    padding: "0.75rem 0.9rem",
                    borderRadius: "11px",
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem"
                  }}>
                    <AlertCircle size={16} style={{ flexShrink: 0 }} />
                    <span>{error}</span>
                  </div>
                )}

                <button type="submit" disabled={authLoading || (isRegister && !isPasswordValid)} className="btn btn-emerald" style={{ width: "100%", padding: "0.92rem", marginTop: "0.35rem", fontSize: "0.9rem" }}>
                  {authLoading ? "Please wait..." : isRegister ? "Send Verification OTP" : "Sign in"} <ArrowRight size={16} />
                </button>

                <div style={{ marginTop: "0.75rem", paddingTop: "1rem", borderTop: "1px solid rgba(148,163,184,0.12)", fontSize: "0.82rem", color: "#94a3b8", display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                  {portalMode === "customer" ? (
                    <>
                      <div>
                        {isRegister ? "Already have a Customer account? " : "New customer? "}
                        <span
                          onClick={() => { setIsRegister(!isRegister); setFormData({ ...formData, role: "customer" }); setError(""); }}
                          style={{ color: "#38bdf8", fontWeight: 700, textDecoration: "underline", cursor: "pointer" }}
                        >
                          {isRegister ? "Customer Sign In" : "Create a Customer VIP account"}
                        </span>
                      </div>
                      <div>
                        Store owner or cashier?{" "}
                        <span
                          onClick={() => { setPortalMode("general"); setIsRegister(false); setError(""); }}
                          style={{ color: "#f8fafc", fontWeight: 700, textDecoration: "underline", cursor: "pointer" }}
                        >
                          Switch to Business / Staff Sign In
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        {isRegister ? "Already have a workspace? " : "New to Loyalty360? "}
                        <span
                          onClick={() => { setIsRegister(!isRegister); setError(""); }}
                          style={{ color: "#f8fafc", fontWeight: 700, textDecoration: "underline", cursor: "pointer" }}
                        >
                          {isRegister ? "Sign in" : "Create a business account"}
                        </span>
                      </div>
                      <div>
                        Shopping with us?{" "}
                        <span
                          onClick={() => { setPortalMode("customer"); setIsRegister(false); setFormData({ ...formData, role: "customer" }); setError(""); }}
                          style={{ color: "#38bdf8", fontWeight: 700, textDecoration: "underline", cursor: "pointer" }}
                        >
                          Open Customer-Only Sign In
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>

        {error && <div className="toast-box" style={{ background: "rgba(127, 29, 29, 0.92)", color: "#fecaca", border: "1px solid #ef4444" }}><AlertCircle size={17} /> {error}</div>}
        {message && <div className="toast-box" style={{ background: "rgba(6, 78, 59, 0.92)", color: "#94a3b8", border: "1px solid #06b6d4" }}><CheckCircle2 size={17} /> {message}</div>}
      </div>
    );
  }

  // ==================== 2. ENTERPRISE SIDEBAR + BENTO SHELL ====================
  const navItems = {
    business: [
      { id: "overview", label: "Command Center", icon: LayoutDashboard },
      { id: "rewards", label: "Rewards Catalog", icon: Gift },
      { id: "leaderboard", label: "VIP Leaderboard", icon: Crown }
    ],
    cashier: [
      { id: "overview", label: "Smart POS Terminal", icon: CreditCard },
      { id: "history", label: "Shift Ledger", icon: Receipt }
    ],
    customer: [
      { id: "overview", label: "VIP Digital Pass", icon: QrCode },
      { id: "vouchers", label: "Claim Vouchers", icon: Ticket }
    ],
    admin: [
      { id: "overview", label: "Global Control Hub", icon: ShieldCheck },
      { id: "audit", label: "Fraud & Audit Feed", icon: Activity }
    ]
  }[user.role] || [];

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {globalBanner?.active && globalBanner?.message && (
        <div style={{ background: "linear-gradient(90deg, #0284c7, #38bdf8)", color: "#ffffff", padding: "0.55rem 1.5rem", fontSize: "0.84rem", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}>
          <Megaphone size={15} /> {globalBanner.message}
        </div>
      )}

      <div style={{ display: "flex", flex: 1, flexWrap: "wrap", gap: "1rem", padding: "1rem" }}>
        {/* Floating Midnight-Indigo Navigation Rail */}
        <aside style={{
          width: "262px",
          background: "linear-gradient(180deg, #070b19 0%, #0d1326 100%)",
          color: "#ffffff",
          padding: "1.4rem 1.05rem",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          borderRadius: "24px",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          boxShadow: "0 20px 45px -15px rgba(7, 11, 25, 0.45)",
          flexShrink: 0
        }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0 0.45rem 1.35rem", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{
                width: 40, height: 40, borderRadius: "12px",
                background: "linear-gradient(135deg, #38bdf8 0%, #8b5cf6 100%)",
                display: "grid", placeItems: "center", fontWeight: 800, fontSize: "0.98rem",
                boxShadow: "0 8px 18px rgba(6, 182, 212, 0.35)"
              }}>L3</div>
              <div>
                <div style={{ fontWeight: 800, fontSize: "1.08rem", letterSpacing: "-0.02em" }}>Loyalty360</div>
                <div style={{ fontSize: "0.68rem", color: "#38bdf8", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em" }}>{user.role} PORTAL</div>
              </div>
            </div>

            <div style={{ fontSize: "0.68rem", fontWeight: 800, color: "#64748b", letterSpacing: "0.08em", textTransform: "uppercase", padding: "1.15rem 0.65rem 0.4rem" }}>
              Workspace Menu
            </div>

            <nav style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`nav-pill ${activeTab === item.id ? "active" : ""}`}
                  >
                    <Icon size={17} /> {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div style={{
            background: "rgba(255, 255, 255, 0.04)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "18px",
            padding: "1rem"
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.65rem" }}>
              <div style={{
                width: 32, height: 32, borderRadius: "10px",
                background: "linear-gradient(135deg, #0284c7, #0284c7)",
                display: "grid", placeItems: "center", fontWeight: 800, fontSize: "0.82rem", flexShrink: 0
              }}>
                {(user.name || "U").charAt(0).toUpperCase()}
              </div>
              <div style={{ overflow: "hidden" }}>
                <div style={{ fontSize: "0.8rem", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user.name}</div>
                <div style={{ fontSize: "0.7rem", color: "#94a3b8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user.email}</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: "0.45rem" }}>
              <button onClick={loadRoleData} className="btn btn-outline" style={{ flex: 1, padding: "0.48rem", background: "rgba(255,255,255,0.06)", color: "#e2e8f0", borderColor: "rgba(255,255,255,0.12)", fontSize: "0.75rem" }}>
                <RefreshCw size={13} /> Sync
              </button>
              <button onClick={handleLogout} className="btn btn-danger" style={{ padding: "0.48rem 0.7rem" }} title="Sign Out">
                <LogOut size={14} />
              </button>
            </div>
          </div>
        </aside>

        {/* Right Main Workspace */}
        <main style={{ flex: 1, minWidth: "320px", padding: "0.4rem 0.75rem 1.75rem", maxWidth: "1260px" }}>
          {/* Glassmorphic Top Workspace Header Bar */}
          <div style={{
            background: "rgba(255, 255, 255, 0.85)",
            backdropFilter: "blur(14px)",
            border: "1px solid rgba(226, 232, 240, 0.95)",
            borderRadius: "20px",
            padding: "0.95rem 1.35rem",
            marginBottom: "1.35rem",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            boxShadow: "0 4px 20px -6px rgba(15, 23, 42, 0.05)"
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <span style={{
                padding: "0.28rem 0.72rem", borderRadius: "999px", fontSize: "0.72rem", fontWeight: 800,
                background: "rgba(6, 182, 212, 0.16)",
                color: "#0284c7", border: "1px solid #94a3b8", textTransform: "uppercase", letterSpacing: "0.05em"
              }}>
                {user.role} Workspace
              </span>
              <span style={{ fontWeight: 800, fontSize: "1.02rem", color: "#11141d" }}>
                {navItems.find((n) => n.id === activeTab)?.label || "Dashboard"}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
              <span style={{
                display: "inline-flex", alignItems: "center", gap: "0.4rem",
                fontSize: "0.75rem", fontWeight: 700, color: "#0284c7",
                background: "rgba(6, 182, 212, 0.14)", padding: "0.32rem 0.75rem", borderRadius: "999px"
              }}>
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#06b6d4" }} /> Cloud Synced
              </span>
              <button type="button" onClick={loadRoleData} className="btn btn-outline" style={{ padding: "0.42rem 0.8rem", fontSize: "0.76rem" }}>
                <RefreshCw size={13} /> Refresh
              </button>
            </div>
          </div>

          {/* ---------- BUSINESS OWNER VIEW ---------- */}
          {user.role === "business" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.4rem" }}>
              <div className="bento" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
                <div>
                  <div style={{ fontSize: "0.74rem", color: "#64748b", fontWeight: 700, textTransform: "uppercase" }}>Active Tenant Storefront</div>
                  <div style={{ fontSize: "1.4rem", fontWeight: 800, marginTop: "0.15rem" }}>{business?.businessName || "My Loyalty Store"}</div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem" }}>
                  <div style={{ background: "#f1f5f9", padding: "0.52rem 0.85rem", borderRadius: "10px", fontSize: "0.8rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ color: "#64748b" }}>Tenant ID:</span>
                    <code className="mono" style={{ fontWeight: 700 }}>{user.businessId}</code>
                    <Copy size={14} style={{ cursor: "pointer", color: "#0284c7" }} onClick={() => { navigator.clipboard.writeText(user.businessId); setMessage("Tenant ID copied for Cashier signup!"); }} />
                  </div>

                  {business?.plan === "pro" ? (
                    <span style={{ background: "rgba(6, 182, 212, 0.14)", color: "#0284c7", border: "1px solid #94a3b8", padding: "0.52rem 0.9rem", borderRadius: "10px", fontWeight: 800, fontSize: "0.82rem" }}>
                      ★ PRO SAAS ACTIVE
                    </span>
                  ) : (
                    <button onClick={handleUpgradePolar} className="btn btn-emerald">
                      <Zap size={15} /> Upgrade to Pro ($29/mo via Polar)
                    </button>
                  )}
                </div>
              </div>

              {activeTab === "overview" && (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "1rem" }}>
                    <div className="kpi-glass">
                      <div style={{ color: "#64748b", fontSize: "0.8rem", fontWeight: 600 }}>Enrolled Members</div>
                      <div style={{ fontSize: "1.9rem", fontWeight: 800, marginTop: "0.35rem" }}>{analytics?.totalCustomers ?? 0}</div>
                      <div style={{ color: "#0284c7", fontSize: "0.76rem", fontWeight: 600, marginTop: "0.25rem" }}>Active tenant wallets</div>
                    </div>
                    <div className="kpi-glass">
                      <div style={{ color: "#64748b", fontSize: "0.8rem", fontWeight: 600 }}>Points Issued</div>
                      <div style={{ fontSize: "1.9rem", fontWeight: 800, marginTop: "0.35rem", color: "#0284c7" }}>{analytics?.totalPointsIssued ?? 0}</div>
                      <div style={{ color: "#64748b", fontSize: "0.76rem", marginTop: "0.25rem" }}>1 pt per Rs. 100 spent</div>
                    </div>
                    <div className="kpi-glass">
                      <div style={{ color: "#64748b", fontSize: "0.8rem", fontWeight: 600 }}>Points Redeemed</div>
                      <div style={{ fontSize: "1.9rem", fontWeight: 800, marginTop: "0.35rem", color: "#a78bfa" }}>{analytics?.totalPointsRedeemed ?? 0}</div>
                      <div style={{ color: "#64748b", fontSize: "0.76rem", marginTop: "0.25rem" }}>Rewards claimed in-store</div>
                    </div>
                    <div className="kpi-glass">
                      <div style={{ color: "#64748b", fontSize: "0.8rem", fontWeight: 600 }}>Published Perks</div>
                      <div style={{ fontSize: "1.9rem", fontWeight: 800, marginTop: "0.35rem" }}>{rewards.length}</div>
                      <div style={{ color: "#64748b", fontSize: "0.76rem", marginTop: "0.25rem" }}>Active catalog rewards</div>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "1.25rem" }}>
                    <div className="bento">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                        <h3 style={{ fontSize: "1rem", fontWeight: 800 }}>Points & Engagement Velocity</h3>
                        <span style={{ fontSize: "0.75rem", color: "#0284c7", fontWeight: 700 }}>Live MongoDB Metrics</span>
                      </div>
                      <div style={{ height: 230 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="day" fontSize={12} />
                            <YAxis fontSize={12} />
                            <Tooltip />
                            <Area type="monotone" dataKey="points" stroke="#94a3b8" fill="#94a3b8" strokeWidth={2.5} />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="bento">
                      <h3 style={{ fontSize: "1rem", fontWeight: 800, marginBottom: "0.9rem" }}>Quick Publish Reward</h3>
                      <form onSubmit={handleCreateReward} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                        <input type="text" placeholder="Reward Title (e.g. Free Iced Latte)" value={rewardForm.title} onChange={(e) => setRewardForm({ ...rewardForm, title: e.target.value })} required />
                        <input type="number" placeholder="Points Required" value={rewardForm.pointsRequired} onChange={(e) => setRewardForm({ ...rewardForm, pointsRequired: Number(e.target.value) })} required />
                        <input type="text" placeholder="Short description" value={rewardForm.description} onChange={(e) => setRewardForm({ ...rewardForm, description: e.target.value })} />
                        <button type="submit" className="btn btn-primary"><Plus size={16} /> Publish to Store Catalog</button>
                      </form>
                    </div>

                    <div className="bento">
                      <h3 style={{ fontSize: "1rem", fontWeight: 800, marginBottom: "0.35rem" }}>Register Store Customer</h3>
                      <p style={{ fontSize: "0.75rem", color: "#94a3b8", marginBottom: "0.85rem" }}>
                        Pre-enroll customer email so they can activate their VIP wallet with Gmail OTP.
                      </p>
                      <form onSubmit={handleRegisterStoreCustomer} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                        <input type="text" placeholder="Customer Full Name" value={custRegForm.name} onChange={(e) => setCustRegForm({ ...custRegForm, name: e.target.value })} required />
                        <input type="email" placeholder="Customer Gmail (e.g. alex@gmail.com)" value={custRegForm.email} onChange={(e) => setCustRegForm({ ...custRegForm, email: e.target.value })} required />
                        <input type="text" placeholder="WhatsApp Number (+9477...)" value={custRegForm.phone} onChange={(e) => setCustRegForm({ ...custRegForm, phone: e.target.value })} />
                        <button type="submit" className="btn btn-emerald"><Users size={16} /> Register Customer to Store</button>
                      </form>
                    </div>
                  </div>

                  <div className="bento">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.9rem" }}>
                      <h3 style={{ fontSize: "1rem", fontWeight: 800 }}>Published Rewards Catalog ({rewards.length})</h3>
                      <button type="button" onClick={() => setActiveTab("rewards")} className="btn btn-outline" style={{ padding: "0.35rem 0.7rem", fontSize: "0.76rem" }}>View Full Catalog</button>
                    </div>
                    {rewards.length === 0 ? (
                      <p style={{ color: "#64748b", fontSize: "0.86rem" }}>No rewards published yet.</p>
                    ) : (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "0.85rem" }}>
                        {rewards.map((r) => (
                          <div key={r._id} style={{ border: "1px solid #e2e8f0", borderRadius: "14px", padding: "1rem", background: "#0c1324" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <Gift size={17} color="#0284c7" />
                              <span style={{ background: "rgba(6, 182, 212, 0.14)", color: "#0284c7", fontWeight: 800, fontSize: "0.74rem", padding: "0.2rem 0.6rem", borderRadius: "999px" }}>{r.pointsRequired} PTS</span>
                            </div>
                            <div style={{ fontWeight: 800, fontSize: "0.95rem", marginTop: "0.55rem" }}>{r.title || r.name || r.rewardTitle || "Store Reward"}</div>
                            <div style={{ fontSize: "0.78rem", color: "#64748b", marginTop: "0.2rem" }}>{r.description || "Redeemable in-store"}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bento">
                    <h3 style={{ fontSize: "1rem", fontWeight: 800, marginBottom: "0.9rem" }}>Recent Store Ledger</h3>
                    <table>
                      <thead>
                        <tr><th>Customer</th><th>Type</th><th>Points</th><th>Bill Amount</th><th>Date</th></tr>
                      </thead>
                      <tbody>
                        {transactions.length === 0 ? (
                          <tr><td colSpan="5" style={{ textAlign: "center", color: "#64748b" }}>No transactions recorded yet.</td></tr>
                        ) : transactions.map((tx) => (
                          <tr key={tx._id}>
                            <td>{tx.customer?.email || "Member"}</td>
                            <td><span style={{ padding: "0.22rem 0.65rem", borderRadius: "999px", fontSize: "0.74rem", fontWeight: 700, background: tx.type === "earn" ? "rgba(6, 182, 212, 0.14)" : "rgba(6, 182, 212, 0.14)", color: tx.type === "earn" ? "#0284c7" : "#a78bfa" }}>{tx.type.toUpperCase()}</span></td>
                            <td className="mono" style={{ fontWeight: 700 }}>{tx.type === "earn" ? `+${tx.points}` : `-${tx.points}`}</td>
                            <td className="mono" style={{ fontWeight: 600 }}>{tx.amountSpent ? `Rs. ${Number(tx.amountSpent).toLocaleString()}` : "-"}</td>
                            <td style={{ color: "#64748b" }}>{new Date(tx.createdAt).toLocaleDateString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {activeTab === "rewards" && (
                <div className="bento">
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "1rem" }}>Active Store Rewards Catalog</h3>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "1rem" }}>
                    {rewards.length === 0 ? (
                      <p style={{ color: "#64748b" }}>No rewards created yet.</p>
                    ) : rewards.map((r) => (
                      <div key={r._id} style={{ border: "1px solid #e2e8f0", borderRadius: "16px", padding: "1.2rem", background: "#0c1324" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <Gift size={20} color="#0284c7" />
                          <span style={{ background: "rgba(6, 182, 212, 0.14)", color: "#0284c7", fontWeight: 800, fontSize: "0.78rem", padding: "0.25rem 0.65rem", borderRadius: "999px" }}>{r.pointsRequired} PTS</span>
                        </div>
                        <div style={{ fontWeight: 800, fontSize: "1.02rem", marginTop: "0.75rem" }}>{r.title || r.name || r.rewardTitle || "Store Reward"}</div>
                        <div style={{ fontSize: "0.82rem", color: "#64748b", marginTop: "0.25rem" }}>{r.description || "Redeemable in-store at POS"}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "leaderboard" && (
                <div className="bento">
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "1rem" }}>Top VIP Customers Leaderboard</h3>
                  <table>
                    <thead><tr><th>Rank</th><th>Member</th><th>Email</th><th>Store Visits</th><th>Total Earned</th></tr></thead>
                    <tbody>
                      {vipLeaderboard.length === 0 ? (
                        <tr><td colSpan="5" style={{ textAlign: "center", color: "#64748b" }}>No VIP member activity yet.</td></tr>
                      ) : vipLeaderboard.map((m, idx) => (
                        <tr key={m.email}>
                          <td style={{ fontWeight: 800, color: idx === 0 ? "#d97706" : "#475569" }}>#{idx + 1}</td>
                          <td style={{ fontWeight: 700 }}>{m.name}</td>
                          <td className="mono" style={{ fontSize: "0.82rem" }}>{m.email}</td>
                          <td>{m.visits}</td>
                          <td className="mono" style={{ fontWeight: 800, color: "#0284c7" }}>{m.earned} PTS</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ---------- CASHIER SMART POS TERMINAL VIEW ---------- */}
          {user.role === "cashier" && (
            activeTab === "history" ? (
              <div className="bento">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                  <div>
                    <h2 style={{ fontSize: "1.2rem", fontWeight: 800 }}>Cashier Shift Ledger</h2>
                    <p style={{ fontSize: "0.82rem", color: "#64748b" }}>Live POS point issuance and voucher redemption log for your store</p>
                  </div>
                  <button type="button" onClick={loadRoleData} className="btn btn-outline" style={{ fontSize: "0.78rem" }}>
                    <RefreshCw size={14} /> Refresh Ledger
                  </button>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>Action</th>
                      <th>Customer</th>
                      <th>Amount</th>
                      <th>Points Delta</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(transactions || []).length === 0 ? (
                      <tr>
                        <td colSpan="5" style={{ textAlign: "center", color: "#64748b" }}>
                          No POS transactions recorded in this shift yet.
                        </td>
                      </tr>
                    ) : (transactions || []).map((tx) => (
                      <tr key={tx._id}>
                        <td>
                          <span style={{
                            padding: "0.2rem 0.6rem", borderRadius: "999px", fontSize: "0.72rem", fontWeight: 800,
                            background: tx.type === "earn" ? "rgba(6, 182, 212, 0.14)" : "rgba(6, 182, 212, 0.14)",
                            color: tx.type === "earn" ? "#0284c7" : "#a78bfa"
                          }}>
                            {(tx.type || "EARN").toUpperCase()}
                          </span>
                        </td>
                        <td className="mono" style={{ fontSize: "0.8rem" }}>{tx.customer?.email || tx.customerEmail || "Member"}</td>
                        <td className="mono">Rs. {Number(tx.amountSpent || tx.amount || 0).toLocaleString()}</td>
                        <td className="mono" style={{ fontWeight: 800, color: tx.type === "earn" ? "#0284c7" : "#38bdf8" }}>
                          {tx.type === "earn" ? `+${tx.points}` : `-${tx.points}`} pts
                        </td>
                        <td style={{ color: "#64748b", fontSize: "0.8rem" }}>
                          {tx.createdAt ? new Date(tx.createdAt).toLocaleString() : "Just now"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
<div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "1.4rem", alignItems: "start" }}>
              <div className="bento">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.2rem" }}>
                  <div>
                    <h2 style={{ fontSize: "1.25rem", fontWeight: 800 }}>Smart POS Register</h2>
                    <p style={{ fontSize: "0.82rem", color: "#64748b" }}>Auto-sends branded Gmail E-Receipt</p>
                  </div>
                  <div style={{ display: "flex", gap: "0.35rem", background: "#f1f5f9", padding: "0.3rem", borderRadius: "10px" }}>
                    <button type="button" onClick={() => setPosMode("earn")} className={`btn ${posMode === "earn" ? "btn-emerald" : "btn-outline"}`} style={{ padding: "0.42rem 0.8rem" }}>Issue Points</button>
                    <button type="button" onClick={() => setPosMode("redeem")} className={`btn ${posMode === "redeem" ? "btn-primary" : "btn-outline"}`} style={{ padding: "0.42rem 0.8rem" }}>Redeem</button>
                  </div>
                </div>

                <form onSubmit={handlePosSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#475569", marginBottom: "0.35rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                      Select Enrolled Store Customer ({storeCustomers.length})
                    </label>
                    <select
                      value={posForm.customerEmail}
                      onChange={(e) => setPosForm({ ...posForm, customerEmail: e.target.value })}
                      required
                      style={{ width: "100%", padding: "0.78rem 0.9rem", borderRadius: "12px", border: "1px solid #cbd5e1", background: "#ffffff", color: "#0f172a", fontWeight: 600, fontSize: "0.9rem" }}
                    >
                      <option value="">-- Select Registered Store Member --</option>
                      {storeCustomers.map((c) => (
                        <option key={c._id} value={c.email}>
                          {c.name} — {c.email} ({c.pointsBalance} PTS)
                        </option>
                      ))}
                    </select>
                  </div>

                  {posMode === "earn" ? (
                    <>
                      <input type="number" placeholder="Bill Amount (LKR)" value={posForm.amountSpent} onChange={(e) => setPosForm({ ...posForm, amountSpent: e.target.value })} required />
                      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                        {[1000, 2000, 3000, 5000, 10000].map((amt) => (
                          <button key={amt} type="button" onClick={() => setPosForm({ ...posForm, amountSpent: amt })} className="btn btn-outline" style={{ padding: "0.4rem 0.75rem", fontSize: "0.78rem" }}>
                            Rs. {amt.toLocaleString()}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <select value={posForm.rewardId} onChange={(e) => setPosForm({ ...posForm, rewardId: e.target.value })} required>
                      <option value="">-- Select Reward to Redeem --</option>
                      {rewards.map((r) => (
                        <option key={r._id} value={r._id}>{r.title || r.name || r.rewardTitle || "Store Reward"} ({r.pointsRequired} pts)</option>
                      ))}
                    </select>
                  )}

                  <button type="submit" className="btn btn-emerald" style={{ padding: "0.92rem", fontSize: "0.94rem" }}>
                    <Mail size={16} /> {posMode === "earn" ? `Issue ${Math.floor((posForm.amountSpent || 0) / 1000)} Point${Math.floor((posForm.amountSpent || 0) / 1000) === 1 ? "" : "s"} & Email Receipt` : "Confirm Redemption & Email Receipt"}
                  </button>
                </form>
              </div>

              {/* Live Thermal E-Receipt Preview */}
              <div className="bento">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.9rem" }}>
                  <h3 style={{ fontSize: "1rem", fontWeight: 800 }}>Digital POS Receipt Preview</h3>
                  <span style={{ fontSize: "0.74rem", color: "#0284c7", fontWeight: 700 }}>● SMTP Auto-Mail Ready</span>
                </div>

                <div className="thermal-receipt">
                  <div style={{ textAlign: "center", borderBottom: "1px dashed #94a3b8", paddingBottom: "0.75rem", marginBottom: "0.85rem" }}>
                    <div style={{ fontWeight: 800, fontSize: "1rem" }}>{business?.businessName || "LOYALTY360 PARTNER STORE"}</div>
                    <div style={{ fontSize: "0.72rem", color: "#64748b" }}>
                      {lastPosReceipt ? `RECEIPT #${lastPosReceipt.receiptNo} • ${lastPosReceipt.time}` : "LIVE CHECKOUT PREVIEW"}
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem", fontSize: "0.8rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span>MEMBER:</span>
                      <strong>{lastPosReceipt?.customerEmail || posForm.customerEmail || "customer@gmail.com"}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span>ACTION:</span>
                      <strong>{lastPosReceipt?.type || posMode.toUpperCase()}</strong>
                    </div>
                    {posMode === "earn" && (
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span>BILL TOTAL:</span>
                        <strong>Rs. {Number(lastPosReceipt?.amountSpent || posForm.amountSpent || 0).toLocaleString()}</strong>
                      </div>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px dashed #94a3b8", paddingTop: "0.55rem", marginTop: "0.3rem", fontSize: "0.92rem" }}>
                      <span>POINTS EARNED (Rs. 1,000 = 1 PT):</span>
                      <strong style={{ color: "#0284c7" }}>
                        {lastPosReceipt
                          ? (lastPosReceipt.type === "EARN" ? `+${lastPosReceipt.points} PTS` : `-${lastPosReceipt.points} PTS`)
                          : `+${Math.floor((posForm.amountSpent || 0) / 1000)} PTS`}
                      </strong>
                    </div>
                    {lastPosReceipt && (
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem" }}>
                        <span>UPDATED BALANCE:</span>
                        <strong>{lastPosReceipt.newBalance} PTS</strong>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            )
          )}

          {/* ---------- CUSTOMER VIP WALLET + REAL QR VIEW ---------- */}
          {user.role === "customer" && (
            activeTab === "vouchers" ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "1.4rem", alignItems: "start" }}>
                <div className="bento" style={{ background: "linear-gradient(135deg, #11141d 0%, #141824 100%)", borderColor: "#94a3b8" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#0284c7", fontWeight: 800, fontSize: "0.82rem" }}>
                    <Ticket size={16} /> INSTANT REWARD VOUCHER GENERATOR
                  </div>
                  <h2 style={{ fontSize: "1.25rem", fontWeight: 800, marginTop: "0.35rem" }}>Claim In-Store Rewards</h2>
                  <p style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: "0.25rem", marginBottom: "1.1rem" }}>
                    Generate a one-time cashier claim code and present it with your registered email at any partner POS counter.
                  </p>

                  <button
                    type="button"
                    onClick={() => setGeneratedVoucher("VCH-" + Math.floor(100000 + Math.random() * 900000))}
                    className="btn btn-emerald"
                    style={{ width: "100%", padding: "0.85rem", fontSize: "0.92rem" }}
                  >
                    <Ticket size={16} /> Generate New Cashier Claim Code
                  </button>

                  {generatedVoucher && (
                    <div style={{ background: "#0b1722", border: "2px dashed #0284c7", borderRadius: "14px", padding: "1rem", marginTop: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <div style={{ fontSize: "0.72rem", color: "#38bdf8", fontWeight: 800 }}>ACTIVE VOUCHER CODE • SHOW AT POS</div>
                        <div className="mono" style={{ fontSize: "1.35rem", fontWeight: 800, color: "#94a3b8", marginTop: "0.15rem" }}>{generatedVoucher}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => { navigator.clipboard.writeText(generatedVoucher); setMessage("Voucher code copied!"); }}
                        className="btn btn-outline"
                        style={{ padding: "0.45rem 0.75rem", fontSize: "0.78rem" }}
                      >
                        <Copy size={14} /> Copy
                      </button>
                    </div>
                  )}
                </div>

                <div className="bento">
                  <h3 style={{ fontSize: "1.05rem", fontWeight: 800, marginBottom: "0.35rem" }}>Redeemable Store Balances</h3>
                  <p style={{ fontSize: "0.8rem", color: "#64748b", marginBottom: "0.95rem" }}>
                    Available loyalty points per partner merchant
                  </p>
                  {(customerWallet?.accounts || []).length === 0 ? (
                    <p style={{ color: "#64748b", fontSize: "0.86rem" }}>
                      Earn points at any Loyalty360 store first to unlock redeemable vouchers!
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                      {customerWallet.accounts.map((acc) => (
                        <div key={acc._id} style={{ padding: "0.95rem", border: "1px solid #e2e8f0", borderRadius: "14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div>
                            <div style={{ fontWeight: 800 }}>{acc.business?.businessName || "Partner Store"}</div>
                            <div style={{ fontSize: "0.76rem", color: "#64748b" }}>Tier: {acc.tier || currentTier}</div>
                          </div>
                          <div style={{ fontWeight: 800, color: "#0284c7", fontSize: "1.1rem" }}>{acc.pointsBalance} pts</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
<div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "1.4rem" }}>
              <div className="vip-card-3d">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <span style={{ fontSize: "0.74rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "#94a3b8", fontWeight: 800 }}>
                      {(customerWallet?.enrolledBusiness?.businessName || customerWallet?.accounts?.[0]?.business?.businessName || "LOYALTY360").toUpperCase()} • {currentTier.toUpperCase()} TIER
                    </span>
                    <div style={{ fontSize: "2.85rem", fontWeight: 800, lineHeight: 1.1, marginTop: "0.65rem" }}>
                      {customerPoints} <span style={{ fontSize: "1rem", fontWeight: 600, color: "#94a3b8" }}>PTS</span>
                    </div>
                  </div>
                  <div style={{ background: "#0b1722", padding: "0.45rem", borderRadius: "12px" }}>
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=92x92&data=${encodeURIComponent(user.email)}`}
                      alt="Member QR"
                      style={{ width: 78, height: 78, display: "block" }}
                    />
                  </div>
                </div>

                {/* Tier Progress Bar */}
                <div style={{ marginTop: "1.35rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.74rem", color: "#cbd5e1", marginBottom: "0.35rem" }}>
                    <span>Tier Progress ({currentTier})</span>
                    <span>{customerPoints} / {nextTierTarget} PTS</span>
                  </div>
                  <div style={{ height: "7px", background: "rgba(255,255,255,0.14)", borderRadius: "999px", overflow: "hidden" }}>
                    <div style={{ width: `${tierProgress}%`, height: "100%", background: "linear-gradient(90deg, #38bdf8, #38bdf8)" }} />
                  </div>
                </div>

                <div style={{ marginTop: "1.4rem", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                  <div>
                    <div style={{ fontSize: "0.7rem", color: "#94a3b8" }}>CARDHOLDER</div>
                    <div style={{ fontWeight: 700 }}>{user.name}</div>
                  </div>
                  <div className="mono" style={{ fontSize: "0.76rem", background: "rgba(255,255,255,0.1)", padding: "0.32rem 0.65rem", borderRadius: "8px" }}>
                    {user.email}
                  </div>
                </div>
              </div>

              <div className="bento">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.9rem" }}>
                  <h3 style={{ fontSize: "1.05rem", fontWeight: 800 }}>Enrolled Partner Stores</h3>
                  <button
                    onClick={() => setGeneratedVoucher("VCH-" + Math.floor(100000 + Math.random() * 900000))}
                    className="btn btn-emerald"
                    style={{ padding: "0.45rem 0.85rem", fontSize: "0.78rem" }}
                  >
                    <Ticket size={14} /> Generate Claim Code
                  </button>
                </div>

                {generatedVoucher && (
                  <div style={{ background: "rgba(6, 182, 212, 0.14)", border: "1px dashed #0284c7", borderRadius: "12px", padding: "0.85rem", marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: "0.72rem", color: "#38bdf8", fontWeight: 700 }}>SHOW AT CASHIER COUNTER</div>
                      <div className="mono" style={{ fontSize: "1.15rem", fontWeight: 800, color: "#94a3b8" }}>{generatedVoucher}</div>
                    </div>
                    <Copy size={16} style={{ cursor: "pointer", color: "#0284c7" }} onClick={() => { navigator.clipboard.writeText(generatedVoucher); setMessage("Voucher code copied!"); }} />
                  </div>
                )}

                {(customerWallet?.accounts || []).length === 0 ? (
                  <p style={{ color: "#64748b", fontSize: "0.88rem" }}>Show your QR pass at any Loyalty360 partner store to start earning points!</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {customerWallet.accounts.map((acc) => (
                      <div key={acc._id} style={{ padding: "0.95rem", border: "1px solid #e2e8f0", borderRadius: "14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                          <div style={{ fontWeight: 800 }}>{acc.business?.businessName || "Partner Store"}</div>
                          <div style={{ fontSize: "0.76rem", color: "#64748b" }}>Member Tier: {acc.tier || currentTier}</div>
                        </div>
                        <div style={{ fontWeight: 800, color: "#0284c7", fontSize: "1.1rem" }}>{acc.pointsBalance} pts</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            )
          )}

          {/* ---------- PLATFORM ADMIN VIEW ---------- */}
          {user.role === "admin" && (
              activeTab === "audit" ? (

              <div style={{ display: "grid", gap: "1.25rem" }}>
                <div className="bento" style={{ background: "#06070a", color: "#ffffff", borderColor: "#1e2433" }}>
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#38bdf8", fontWeight: 800, fontSize: "0.85rem" }}>
                        <Activity size={16} /> LIVE SECURITY & FRAUD AUDIT MONITOR
                      </div>
                      <p style={{ color: "#94a3b8", fontSize: "0.82rem", marginTop: "0.25rem" }}>
                        Real-time cross-tenant access logs, 2FA verification status, and privilege escalation tracking.
                      </p>
                    </div>
                    <button type="button" onClick={loadRoleData} className="btn btn-emerald" style={{ fontSize: "0.78rem" }}>
                      Refresh Audit Feed
                    </button>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "1rem" }}>
                  <div className="kpi-glass">
                    <div style={{ color: "#64748b", fontSize: "0.8rem" }}>Tenant Isolation</div>
                    <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0284c7", marginTop: "0.2rem" }}>ENFORCED</div>
                    <div style={{ fontSize: "0.74rem", color: "#64748b", marginTop: "0.2rem" }}>Strict businessId scoping</div>
                  </div>
                  <div className="kpi-glass">
                    <div style={{ color: "#64748b", fontSize: "0.8rem" }}>Unverified / Pending Accounts</div>
                    <div style={{ fontSize: "1.45rem", fontWeight: 800, color: (platformUsers || []).filter(u => !u.isVerified).length > 0 ? "#d97706" : "#0284c7", marginTop: "0.2rem" }}>
                      {(platformUsers || []).filter(u => !u.isVerified).length}
                    </div>
                    <div style={{ fontSize: "0.74rem", color: "#64748b", marginTop: "0.2rem" }}>Awaiting Gmail OTP check</div>
                  </div>
                  <div className="kpi-glass">
                    <div style={{ color: "#64748b", fontSize: "0.8rem" }}>Active POS Cashiers</div>
                    <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0284c7", marginTop: "0.2rem" }}>
                      {(platformUsers || []).filter(u => u.role === "cashier").length}
                    </div>
                    <div style={{ fontSize: "0.74rem", color: "#64748b", marginTop: "0.2rem" }}>Bound to verified Store IDs</div>
                  </div>
                  <div className="kpi-glass">
                    <div style={{ color: "#64748b", fontSize: "0.8rem" }}>Suspended Tenants</div>
                    <div style={{ fontSize: "1.45rem", fontWeight: 800, color: (adminOverview?.businesses || []).filter(b => !b.isActive).length > 0 ? "#38bdf8" : "#0284c7", marginTop: "0.2rem" }}>
                      {(adminOverview?.businesses || []).filter(b => !b.isActive).length}
                    </div>
                    <div style={{ fontSize: "0.74rem", color: "#64748b", marginTop: "0.2rem" }}>Zero fraud flags detected</div>
                  </div>
                </div>

                <div className="bento">
                  <h3 style={{ fontSize: "1.05rem", fontWeight: 800, marginBottom: "0.85rem" }}>Identity & Tenant Security Audit Trail</h3>
                  <table>
                    <thead>
                      <tr>
                        <th>Severity</th>
                        <th>Event Type</th>
                        <th>Subject / Email</th>
                        <th>Tenant / Role Scope</th>
                        <th>Verification State</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(platformUsers || []).map((u) => {
                        const isHighPriv = u.role === "admin";
                        const isPending = !u.isVerified;
                        return (
                          <tr key={u._id}>
                            <td>
                              <span style={{
                                padding: "0.22rem 0.6rem", borderRadius: "999px", fontSize: "0.72rem", fontWeight: 800,
                                background: isPending ? "#94a3b8" : isHighPriv ? "rgba(6, 182, 212, 0.14)" : "rgba(6, 182, 212, 0.14)",
                                color: isPending ? "#b45309" : isHighPriv ? "#a78bfa" : "#0284c7"
                              }}>
                                {isPending ? "WARN" : isHighPriv ? "PRIVILEGED" : "CLEAR"}
                              </span>
                            </td>
                            <td style={{ fontWeight: 700, fontSize: "0.84rem" }}>
                              {isHighPriv ? "Super Admin Access" : u.role === "cashier" ? "POS Terminal Binding" : u.role === "business" ? "Tenant Owner Provisioned" : "Customer Wallet Enrolled"}
                            </td>
                            <td className="mono" style={{ fontSize: "0.8rem" }}>{u.email}</td>
                            <td className="mono" style={{ fontSize: "0.78rem", color: "#94a3b8" }}>
                              {(u.role || "USER").toUpperCase()} {u.businessId ? `• ${String(u.businessId).slice(-6)}` : "• GLOBAL"}
                            </td>
                            <td>{u.isVerified ? "✅ OTP Verified" : "⏳ Pending OTP"}</td>
                          </tr>
                        );
                      })}
                      {(adminOverview?.businesses || []).map((b) => (
                        <tr key={b._id}>
                          <td>
                            <span style={{
                              padding: "0.22rem 0.6rem", borderRadius: "999px", fontSize: "0.72rem", fontWeight: 800,
                              background: b.isActive ? "rgba(6, 182, 212, 0.14)" : "#fee2e2",
                              color: b.isActive ? "#0284c7" : "#38bdf8"
                            }}>
                              {b.isActive ? "ACTIVE" : "LOCKED"}
                            </span>
                          </td>
                          <td style={{ fontWeight: 700, fontSize: "0.84rem" }}>Tenant Workspace Registry</td>
                          <td style={{ fontWeight: 700, fontSize: "0.84rem" }}>{b.businessName}</td>
                          <td className="mono" style={{ fontSize: "0.78rem", color: "#94a3b8" }}>
                            ID: {String(b._id).slice(-6)} • {(b.plan || "FREE").toUpperCase()}
                          </td>
                          <td>{b.isActive ? "✅ Operational" : "⛔ Suspended"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="bento">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.9rem" }}>
                    <h3 style={{ fontSize: "1.05rem", fontWeight: 800 }}>Global Transaction & Fraud Audit Feed</h3>
                    <span style={{ fontSize: "0.76rem", color: "#64748b" }}>Flags transactions ≥ 500 pts automatically</span>
                  </div>
                  <table>
                    <thead>
                      <tr>
                        <th>Risk Status</th>
                        <th>Type</th>
                        <th>Points</th>
                        <th>Amount</th>
                        <th>Timestamp</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(adminOverview?.recentTransactions || []).length === 0 ? (
                        <tr>
                          <td colSpan="5" style={{ textAlign: "center", color: "#64748b" }}>
                            No cross-tenant transactions recorded yet.
                          </td>
                        </tr>
                      ) : (adminOverview?.recentTransactions || []).map((tx) => {
                        const isFlagged = (tx.points || 0) >= 500;
                        return (
                          <tr key={tx._id}>
                            <td>
                              <span style={{
                                padding: "0.2rem 0.6rem", borderRadius: "999px", fontSize: "0.72rem", fontWeight: 800,
                                background: isFlagged ? "#fee2e2" : "rgba(6, 182, 212, 0.14)",
                                color: isFlagged ? "#38bdf8" : "#0284c7"
                              }}>
                                {isFlagged ? "FLAGGED (≥500)" : "NORMAL"}
                              </span>
                            </td>
                            <td style={{ fontWeight: 700, textTransform: "uppercase", fontSize: "0.8rem" }}>{tx.type || "EARN"}</td>
                            <td className="mono" style={{ fontWeight: 700 }}>{tx.points ?? 0} pts</td>
                            <td className="mono">${Number(tx.amount || 0).toFixed(2)}</td>
                            <td style={{ color: "#64748b", fontSize: "0.8rem" }}>{tx.createdAt ? new Date(tx.createdAt).toLocaleString() : "Just now"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              ) : (
<div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              <div className="bento" style={{ padding: "0.95rem 1.25rem", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", background: "#06070a", color: "#ffffff" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.82rem", fontWeight: 700, color: "#38bdf8" }}>
                  <Activity size={16} /> INFRASTRUCTURE HEALTH
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", fontSize: "0.76rem" }}>
                  <span style={{ background: "#141824", border: "1px solid #1f2937", padding: "0.3rem 0.7rem", borderRadius: "999px" }}>
                    ● MongoDB: <strong style={{ color: "#38bdf8" }}>{adminOverview?.systemHealth?.mongodb || "Connected"}</strong>
                  </span>
                  <span style={{ background: "#141824", border: "1px solid #1f2937", padding: "0.3rem 0.7rem", borderRadius: "999px" }}>
                    ● Gmail OTP & E-Receipts: <strong style={{ color: "#38bdf8" }}>{adminOverview?.systemHealth?.gmailOtp || "Active"}</strong>
                  </span>
                  <span style={{ background: "#141824", border: "1px solid #1f2937", padding: "0.3rem 0.7rem", borderRadius: "999px" }}>
                    ● Polar Billing: <strong style={{ color: "#94a3b8" }}>{adminOverview?.systemHealth?.polarBilling || "Sandbox"}</strong>
                  </span>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "1rem" }}>
                <div className="kpi-glass"><div style={{ color: "#64748b", fontSize: "0.8rem" }}>Total Tenants</div><div style={{ fontSize: "1.85rem", fontWeight: 800 }}>{adminOverview?.totalBusinesses ?? 0}</div></div>
                <div className="kpi-glass"><div style={{ color: "#64748b", fontSize: "0.8rem" }}>Platform Users</div><div style={{ fontSize: "1.85rem", fontWeight: 800 }}>{adminOverview?.totalUsers ?? 0}</div></div>
                <div className="kpi-glass"><div style={{ color: "#64748b", fontSize: "0.8rem" }}>Pro Subscriptions</div><div style={{ fontSize: "1.85rem", fontWeight: 800, color: "#0284c7" }}>{adminOverview?.proBusinesses ?? 0}</div></div>
                <div className="kpi-glass"><div style={{ color: "#64748b", fontSize: "0.8rem" }}>Super Admins</div><div style={{ fontSize: "1.85rem", fontWeight: 800, color: "#a78bfa" }}>{(platformUsers || []).filter((u) => u.role === "admin").length}</div></div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "1.25rem" }}>
                <div className="bento" style={{ background: "linear-gradient(135deg, #0d1d2b 0%, #09221d 100%)", borderColor: "rgba(251, 191, 36, 0.32)" }}>
                  <h3 style={{ fontSize: "1rem", fontWeight: 800 }}>Promote Registered Gmail to Super Admin</h3>
                  <p style={{ fontSize: "0.8rem", color: "#64748b", marginTop: "0.2rem", marginBottom: "0.85rem" }}>
                    Grant full platform control to another verified Gmail account.
                  </p>
                  <form
                    onSubmit={(e) => { e.preventDefault(); handlePromoteUser(promoteEmail, true); }}
                    style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap" }}
                  >
                    <input
                      type="email"
                      placeholder="Verified Gmail (e.g. teammate@gmail.com)"
                      value={promoteEmail}
                      onChange={(e) => setPromoteEmail(e.target.value)}
                      style={{ flex: 1, minWidth: "200px" }}
                      required
                    />
                    <button type="submit" className="btn btn-emerald">
                      <ShieldCheck size={16} /> Promote
                    </button>
                  </form>
                </div>

                <div className="bento">
                  <h3 style={{ fontSize: "1rem", fontWeight: 800 }}>Global Platform Broadcast Banner</h3>
                  <p style={{ fontSize: "0.8rem", color: "#64748b", marginTop: "0.2rem", marginBottom: "0.85rem" }}>
                    Announce promos or maintenance across all Business & Customer portals.
                  </p>
                  <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap" }}>
                    <input
                      type="text"
                      placeholder="e.g. Double Loyalty Points Weekend is Live!"
                      value={broadcastInput}
                      onChange={(e) => setBroadcastInput(e.target.value)}
                      style={{ flex: 1, minWidth: "200px" }}
                    />
                    <button type="button" onClick={() => handlePublishBroadcast(true)} className="btn btn-primary">
                      <Megaphone size={15} /> Publish
                    </button>
                    {globalBanner?.active && (
                      <button type="button" onClick={() => handlePublishBroadcast(false)} className="btn btn-outline">
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="bento">
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.85rem", marginBottom: "1rem" }}>
                  <h3 style={{ fontSize: "1.05rem", fontWeight: 800 }}>Platform Users & Role Access Control</h3>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
                    <div style={{ position: "relative", minWidth: "220px" }}>
                      <Search size={14} style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
                      <input
                        type="text"
                        placeholder="Search name or email..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        style={{ paddingLeft: "2.1rem", paddingTop: "0.5rem", paddingBottom: "0.5rem", fontSize: "0.82rem" }}
                      />
                    </div>
                    {["all", "admin", "business", "cashier", "customer"].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRoleFilter(r)}
                        className={`btn ${roleFilter === r ? "btn-primary" : "btn-outline"}`}
                        style={{ padding: "0.42rem 0.7rem", fontSize: "0.74rem", textTransform: "uppercase" }}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <table>
                  <thead><tr><th>Name</th><th>Email</th><th>Current Role</th><th>Verified</th><th>Admin Access</th></tr></thead>
                  <tbody>
                    {filteredUsers.length === 0 ? (
                      <tr><td colSpan="5" style={{ textAlign: "center", color: "#64748b" }}>No matching users found.</td></tr>
                    ) : filteredUsers.map((u) => (
                      <tr key={u._id}>
                        <td style={{ fontWeight: 700 }}>{u.name}</td>
                        <td className="mono" style={{ fontSize: "0.82rem" }}>{u.email}</td>
                        <td>
                          <span style={{
                            padding: "0.22rem 0.65rem", borderRadius: "999px", fontSize: "0.74rem", fontWeight: 700, textTransform: "uppercase",
                            background: u.role === "admin" ? "rgba(6, 182, 212, 0.14)" : "#f1f5f9",
                            color: u.role === "admin" ? "#a78bfa" : "#475569"
                          }}>
                            {u.role}
                          </span>
                        </td>
                        <td>{u.isVerified ? "✅ Verified" : "⏳ Pending"}</td>
                        <td style={{ display: "flex", gap: "0.45rem", alignItems: "center" }}>
                          {u.role === "admin" ? (
                            <button
                              onClick={() => handlePromoteUser(u.email, false)}
                              className="btn btn-outline"
                              style={{ padding: "0.38rem 0.7rem", fontSize: "0.76rem" }}
                            >
                              Revoke Admin
                            </button>
                          ) : (
                            <button
                              onClick={() => handlePromoteUser(u.email, true)}
                              className="btn btn-emerald"
                              style={{ padding: "0.38rem 0.7rem", fontSize: "0.76rem" }}
                            >
                              Promote Admin
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteUser(u._id, u.email)}
                            className="btn btn-danger"
                            style={{ padding: "0.38rem 0.55rem" }}
                            title="Delete User"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bento">
                <h3 style={{ fontSize: "1.05rem", fontWeight: 800, marginBottom: "0.9rem" }}>Registered SaaS Businesses</h3>
                <table>
                  <thead><tr><th>Business Name</th><th>Plan</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {(adminOverview?.businesses || []).length === 0 ? (
                      <tr><td colSpan="4" style={{ textAlign: "center", color: "#64748b" }}>No businesses registered yet.</td></tr>
                    ) : (adminOverview?.businesses || []).map((b) => (
                      <tr key={b._id}>
                        <td style={{ fontWeight: 700 }}>{b.businessName}</td>
                        <td>
                          <span style={{
                            padding: "0.2rem 0.6rem", borderRadius: "999px", fontSize: "0.74rem", fontWeight: 800, textTransform: "uppercase",
                            background: b.plan === "pro" ? "rgba(6, 182, 212, 0.14)" : "#f1f5f9",
                            color: b.plan === "pro" ? "#0284c7" : "#64748b"
                          }}>
                            {b.plan}
                          </span>
                        </td>
                        <td>{b.isActive ? "Active" : "Suspended"}</td>
                        <td style={{ display: "flex", gap: "0.45rem" }}>
                          <button onClick={() => handleTogglePlan(b._id)} className="btn btn-outline" style={{ padding: "0.38rem 0.7rem", fontSize: "0.76rem" }}>
                            Switch to {b.plan === "pro" ? "Free" : "Pro"}
                          </button>
                          <button onClick={() => handleToggleTenant(b._id)} className={`btn ${b.isActive ? "btn-danger" : "btn-emerald"}`} style={{ padding: "0.38rem 0.7rem", fontSize: "0.76rem" }}>
                            {b.isActive ? "Suspend" : "Activate"}
                          </button>
                        </td>
                      
                        <td style={{ padding: "0.75rem", textAlign: "right" }}>
                          <button
                            onClick={async () => {
                              if (!window.confirm(`Permanently delete "${b.businessName}" and all its owner, cashiers, rewards, and points?`)) return;
                              try {
                                await apiRequest(`/admin/businesses/${b._id}`, "DELETE");
                                setMessage(`Deleted company "${b.businessName}" & all tenant data.`);
                                setAdminOverview((prev) => prev ? ({
                                  ...prev,
                                  businesses: (prev.businesses || []).filter((x) => x._id !== b._id),
                                  users: (prev.users || []).filter((u) => String(u.businessId) !== String(b._id))
                                }) : prev);
                                
                                if (typeof setAdminData === "function") {
                                  setAdminData((prev) => prev ? ({
                                    ...prev,
                                    businesses: (prev.businesses || []).filter((x) => x._id !== b._id),
                                    users: (prev.users || []).filter((u) => u.businessId !== b._id)
                                  }) : prev);
                                }
                                if (typeof setBusinesses === "function") {
                                  setBusinesses((prev) => (prev || []).filter((x) => x._id !== b._id));
                                }
                                if (typeof setUsers === "function") {
                                  setUsers((prev) => (prev || []).filter((u) => u.businessId !== b._id));
                                }
                              } catch (err) {
                                setError(err.message);
                              }
                            }}
                            style={{
                              background: "#fee2e2",
                              color: "#b91c1c",
                              border: "1px solid #fecaca",
                              borderRadius: "8px",
                              padding: "0.35rem 0.75rem",
                              fontSize: "0.78rem",
                              fontWeight: 700,
                              cursor: "pointer"
                            }}
                          >
                            Delete Company
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

            </div>
              )
            )}
        </main>
      </div>

      {error && <div className="toast-box" style={{ background: "rgba(239, 68, 68, 0.14)", color: "#38bdf8", border: "1px solid #fecaca" }}><AlertCircle size={17} /> {error}</div>}
      {message && <div className="toast-box" style={{ background: "rgba(6, 182, 212, 0.14)", color: "#94a3b8", border: "1px solid #94a3b8" }}><CheckCircle2 size={17} /> {message}</div>}
    </div>
  );
}
