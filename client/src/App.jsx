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

  useEffect(() => {
    fetch((import.meta.env.VITE_API_URL || "http://localhost:5000/api") + "/auth/stores")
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
  const [business, setBusiness] = useState(() => JSON.parse(localStorage.getItem("loyalty360_business") || "null"));
  const [isRegister, setIsRegister] = useState(false);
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
  const [posForm, setPosForm] = useState({ customerEmail: "", amountSpent: 1500, rewardId: "" });
  const [posMode, setPosMode] = useState("earn");
  const [lastPosReceipt, setLastPosReceipt] = useState(null);
  const [generatedVoucher, setGeneratedVoucher] = useState(null);

  useEffect(() => {
    fetch((import.meta.env.VITE_API_URL || "http://localhost:5000/api") + "/auth/stores")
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
        const [rew, txs] = await Promise.all([
          apiRequest(`/loyalty/rewards/${user.businessId}`),
          apiRequest("/loyalty/transactions")
        ]);
        setRewards(Array.isArray(rew) ? rew : (rew?.rewards || []));
        setTransactions(Array.isArray(txs) ? txs : (txs?.transactions || []));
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
      const data = await apiRequest(isRegister ? "/auth/register" : "/auth/login", "POST", formData);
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

  const handleCreateReward = async (e) => {
    e.preventDefault();
    try {
      await apiRequest("/loyalty/rewards", "POST", { ...rewardForm, businessId: user.businessId });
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
        const pts = Math.floor(Number(posForm.amountSpent) / 100);
        const res = await apiRequest("/loyalty/earn", "POST", {
          customerEmail: posForm.customerEmail,
          amountSpent: Number(posForm.amountSpent)
        });
        setLastPosReceipt({
          receiptNo: "L360-" + Math.floor(100000 + Math.random() * 900000),
          customerEmail: posForm.customerEmail,
          type: "EARN",
          amountSpent: Number(posForm.amountSpent),
          points: pts,
          newBalance: res.account?.pointsBalance ?? pts,
          time: new Date().toLocaleTimeString()
        });
        setMessage(res.message || "Points issued & E-Receipt emailed!");
      } else {
        const selectedReward = rewards.find((r) => r._id === posForm.rewardId);
        const res = await apiRequest("/loyalty/redeem", "POST", {
          customerEmail: posForm.customerEmail,
          rewardId: posForm.rewardId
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
      setPosForm({ ...posForm, customerEmail: "" });
      loadRoleData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpgradePolar = async () => {
    try {
      const res = await apiRequest("/integrations/polar/checkout", "POST");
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

  const filteredUsers = platformUsers.filter((u) => {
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

  // ==================== 1. SPLIT-SCREEN ENTERPRISE AUTH ====================
  if (!user) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", background: "#ffffff" }}>
        <div style={{ background: "radial-gradient(circle at top right, #064e3b 0%, #070b14 60%)", color: "#ffffff", padding: "3.5rem", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: "0.6rem", background: "rgba(16,185,129,0.14)", border: "1px solid rgba(16,185,129,0.35)", color: "#34d399", padding: "0.42rem 0.9rem", borderRadius: "999px", fontSize: "0.76rem", fontWeight: 800 }}>
              <Sparkles size={14} /> LOYALTY360 ENTERPRISE CLOUD
            </div>
            <h1 style={{ fontSize: "2.75rem", fontWeight: 800, lineHeight: 1.14, marginTop: "1.5rem", letterSpacing: "-0.03em" }}>
              Turn every checkout into a <span style={{ color: "#10b981" }}>repeat customer.</span>
            </h1>
            <p style={{ color: "#94a3b8", marginTop: "1rem", fontSize: "1rem", lineHeight: 1.65, maxWidth: "460px" }}>
              Multi-tenant loyalty infrastructure powered by MongoDB Atlas, Gmail Digital E-Receipts, Polar SaaS Billing, and instant QR Member Passes.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginTop: "2.5rem" }}>
            <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", padding: "1.15rem", borderRadius: "16px" }}>
              <div style={{ color: "#10b981", fontWeight: 800, fontSize: "1.35rem" }}>Live E-Receipts</div>
              <div style={{ color: "#cbd5e1", fontSize: "0.8rem", marginTop: "0.2rem" }}>Branded HTML invoice on every POS scan</div>
            </div>
            <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", padding: "1.15rem", borderRadius: "16px" }}>
              <div style={{ color: "#38bdf8", fontWeight: 800, fontSize: "1.35rem" }}>QR VIP Passes</div>
              <div style={{ color: "#cbd5e1", fontSize: "0.8rem", marginTop: "0.2rem" }}>Scannable wallets & tier multipliers</div>
            </div>
          </div>
        </div>

        <div style={{ padding: "3rem 2.5rem", display: "flex", alignItems: "center", justifyContent: "center", background: "#f1f5f9" }}>
          <div style={{ width: "100%", maxWidth: "420px", background: "#ffffff", padding: "2.3rem", borderRadius: "22px", border: "1px solid #e2e8f0", boxShadow: "0 16px 35px -8px rgba(15,23,42,0.08)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", marginBottom: "1.4rem" }}>
              <div style={{ width: 40, height: 40, borderRadius: "12px", background: "linear-gradient(135deg, #059669, #047857)", color: "#fff", display: "grid", placeItems: "center", fontWeight: 800 }}>L3</div>
              <div>
                <div style={{ fontWeight: 800, fontSize: "1.12rem" }}>Loyalty360</div>
                <div style={{ fontSize: "0.76rem", color: "#64748b" }}>NIBM NoSQL Cloud Edition</div>
              </div>
            </div>

            <h2 style={{ fontSize: "1.45rem", fontWeight: 800, marginBottom: "0.3rem" }}>
              {pendingOtpEmail ? "Verify your inbox" : isRegister ? "Create workspace account" : "Welcome back"}
            </h2>
            <p style={{ color: "#64748b", fontSize: "0.86rem", marginBottom: "1.4rem" }}>
              {pendingOtpEmail ? `Enter the 6-digit code sent to ${pendingOtpEmail}` : isRegister ? "Verified email & strong password required." : "Sign in to access your role portal."}
            </p>

            {pendingOtpEmail ? (
              <form onSubmit={handleVerifyOtp} style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
                <input
                  type="text" maxLength={6} placeholder="000000" value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                  className="mono"
                  style={{ textAlign: "center", fontSize: "1.5rem", fontWeight: 700, letterSpacing: "0.4em" }}
                  required
                />
                <button type="submit" disabled={authLoading} className="btn btn-emerald" style={{ width: "100%", padding: "0.85rem" }}>
                  {authLoading ? "Verifying..." : "Verify & Activate Account"} <Check size={17} />
                </button>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem" }}>
                  <span onClick={async () => { const r = await apiRequest("/auth/resend-otp", "POST", { email: pendingOtpEmail }); setMessage(r.message); }} style={{ color: "#059669", fontWeight: 700, cursor: "pointer" }}>Resend OTP</span>
                  <span onClick={() => { setPendingOtpEmail(""); setOtpInput(""); }} style={{ color: "#64748b", cursor: "pointer" }}>Change Email</span>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAuthSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                {isRegister && (
                  <>
                    <input type="text" placeholder="Full Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
                    <select value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })}>
                      <option value="business">Business Owner (Tenant Admin)</option>
                      <option value="cashier">Cashier (Store POS Terminal)</option>
                      <option value="customer">Customer (VIP Member Wallet)</option>
                    </select>
                    {formData.role === "business" && (
                      <input type="text" placeholder="Store / Brand Name" value={formData.businessName} onChange={(e) => setFormData({ ...formData, businessName: e.target.value })} required />
                    )}
                    {formData.role === "cashier" && (
                      <div style={{ display: "grid", gap: "0.65rem" }}>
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
                        style={{ fontFamily: "monospace", fontSize: "0.8rem", background: "#f8fafc" }}
                        required
                      />
                    </div>
                    )}
                    {formData.role === "customer" && (
                      <input type="text" placeholder="WhatsApp Number (+94771234567)" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
                    )}
                  </>
                )}
                <input type="email" placeholder="Real Email (e.g. name@gmail.com)" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} required />
                <input type="password" placeholder="Password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} required />

                {isRegister && (
                  <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "0.65rem 0.8rem", fontSize: "0.75rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.3rem" }}>
                    <span style={{ color: pwChecks.length ? "#059669" : "#64748b", fontWeight: 600 }}>{pwChecks.length ? "✓" : "○"} 8+ Characters</span>
                    <span style={{ color: pwChecks.upper ? "#059669" : "#64748b", fontWeight: 600 }}>{pwChecks.upper ? "✓" : "○"} 1 Capital (A-Z)</span>
                    <span style={{ color: pwChecks.lower ? "#059669" : "#64748b", fontWeight: 600 }}>{pwChecks.lower ? "✓" : "○"} 1 Small (a-z)</span>
                    <span style={{ color: pwChecks.number ? "#059669" : "#64748b", fontWeight: 600 }}>{pwChecks.number ? "✓" : "○"} 1 Number (0-9)</span>
                    <span style={{ color: pwChecks.special ? "#059669" : "#64748b", fontWeight: 600, gridColumn: "span 2" }}>{pwChecks.special ? "✓" : "○"} 1 Symbol (@$!%*?&#)</span>
                  </div>
                )}

                <button type="submit" disabled={authLoading || (isRegister && !isPasswordValid)} className="btn btn-emerald" style={{ width: "100%", padding: "0.85rem", marginTop: "0.3rem", opacity: authLoading || (isRegister && !isPasswordValid) ? 0.55 : 1 }}>
                  {authLoading ? "Please wait..." : isRegister ? "Send Verification OTP" : "Sign In"} <ArrowRight size={16} />
                </button>
              </form>
            )}

            <div style={{ textAlign: "center", marginTop: "1.25rem", fontSize: "0.84rem", color: "#64748b" }}>
              {isRegister ? "Already verified?" : "New to Loyalty360?"}{" "}
              <span onClick={() => { setIsRegister(!isRegister); setPendingOtpEmail(""); setError(""); }} style={{ color: "#059669", fontWeight: 700, cursor: "pointer" }}>
                {isRegister ? "Sign In" : "Create Account"}
              </span>
            </div>
          </div>
        </div>

        {error && <div className="toast-box" style={{ background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca" }}><AlertCircle size={17} /> {error}</div>}
        {message && <div className="toast-box" style={{ background: "#ecfdf5", color: "#065f46", border: "1px solid #a7f3d0" }}><CheckCircle2 size={17} /> {message}</div>}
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
        <div style={{ background: "linear-gradient(90deg, #059669, #047857)", color: "#ffffff", padding: "0.55rem 1.5rem", fontSize: "0.84rem", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}>
          <Megaphone size={15} /> {globalBanner.message}
        </div>
      )}

      <div style={{ display: "flex", flex: 1, flexWrap: "wrap" }}>
        {/* Left Obsidian Sidebar */}
        <aside style={{ width: "250px", background: "#070b14", color: "#ffffff", padding: "1.5rem 1.1rem", display: "flex", flexDirection: "column", justifyContent: "space-between", borderRight: "1px solid #1e293b", flexShrink: 0 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.7rem", padding: "0 0.5rem 1.5rem", borderBottom: "1px solid #1e293b" }}>
              <div style={{ width: 36, height: 36, borderRadius: "10px", background: "linear-gradient(135deg, #10b981, #059669)", display: "grid", placeItems: "center", fontWeight: 800 }}>L3</div>
              <div>
                <div style={{ fontWeight: 800, fontSize: "1.05rem" }}>Loyalty360</div>
                <div style={{ fontSize: "0.7rem", color: "#34d399", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>{user.role} PORTAL</div>
              </div>
            </div>

            <nav style={{ marginTop: "1.25rem", display: "flex", flexDirection: "column", gap: "0.35rem" }}>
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

          <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: "14px", padding: "0.9rem" }}>
            <div style={{ fontSize: "0.78rem", fontWeight: 700 }}>{user.name}</div>
            <div style={{ fontSize: "0.72rem", color: "#94a3b8", marginBottom: "0.75rem", wordBreak: "break-all" }}>{user.email}</div>
            <div style={{ display: "flex", gap: "0.45rem" }}>
              <button onClick={loadRoleData} className="btn btn-outline" style={{ flex: 1, padding: "0.45rem", background: "#1e293b", color: "#e2e8f0", borderColor: "#334155", fontSize: "0.76rem" }}>
                <RefreshCw size={13} /> Sync
              </button>
              <button onClick={handleLogout} className="btn btn-danger" style={{ padding: "0.45rem 0.65rem" }}>
                <LogOut size={14} />
              </button>
            </div>
          </div>
        </aside>

        {/* Right Main Workspace */}
        <main style={{ flex: 1, minWidth: "320px", padding: "1.75rem", maxWidth: "1220px" }}>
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
                    <Copy size={14} style={{ cursor: "pointer", color: "#059669" }} onClick={() => { navigator.clipboard.writeText(user.businessId); setMessage("Tenant ID copied for Cashier signup!"); }} />
                  </div>

                  {business?.plan === "pro" ? (
                    <span style={{ background: "#ecfdf5", color: "#059669", border: "1px solid #a7f3d0", padding: "0.52rem 0.9rem", borderRadius: "10px", fontWeight: 800, fontSize: "0.82rem" }}>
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
                      <div style={{ color: "#059669", fontSize: "0.76rem", fontWeight: 600, marginTop: "0.25rem" }}>Active tenant wallets</div>
                    </div>
                    <div className="kpi-glass">
                      <div style={{ color: "#64748b", fontSize: "0.8rem", fontWeight: 600 }}>Points Issued</div>
                      <div style={{ fontSize: "1.9rem", fontWeight: 800, marginTop: "0.35rem", color: "#059669" }}>{analytics?.totalPointsIssued ?? 0}</div>
                      <div style={{ color: "#64748b", fontSize: "0.76rem", marginTop: "0.25rem" }}>1 pt per Rs. 100 spent</div>
                    </div>
                    <div className="kpi-glass">
                      <div style={{ color: "#64748b", fontSize: "0.8rem", fontWeight: 600 }}>Points Redeemed</div>
                      <div style={{ fontSize: "1.9rem", fontWeight: 800, marginTop: "0.35rem", color: "#4f46e5" }}>{analytics?.totalPointsRedeemed ?? 0}</div>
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
                        <span style={{ fontSize: "0.75rem", color: "#059669", fontWeight: 700 }}>Live MongoDB Metrics</span>
                      </div>
                      <div style={{ height: 230 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="day" fontSize={12} />
                            <YAxis fontSize={12} />
                            <Tooltip />
                            <Area type="monotone" dataKey="points" stroke="#059669" fill="#d1fae5" strokeWidth={2.5} />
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
                          <div key={r._id} style={{ border: "1px solid #e2e8f0", borderRadius: "14px", padding: "1rem", background: "#f8fafc" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <Gift size={17} color="#059669" />
                              <span style={{ background: "#ecfdf5", color: "#059669", fontWeight: 800, fontSize: "0.74rem", padding: "0.2rem 0.6rem", borderRadius: "999px" }}>{r.pointsRequired} PTS</span>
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
                            <td><span style={{ padding: "0.22rem 0.65rem", borderRadius: "999px", fontSize: "0.74rem", fontWeight: 700, background: tx.type === "earn" ? "#ecfdf5" : "#eef2ff", color: tx.type === "earn" ? "#059669" : "#4f46e5" }}>{tx.type.toUpperCase()}</span></td>
                            <td className="mono" style={{ fontWeight: 700 }}>{tx.type === "earn" ? `+${tx.points}` : `-${tx.points}`}</td>
                            <td>{tx.amountSpent ? `Rs. ${tx.amountSpent}` : "-"}</td>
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
                      <div key={r._id} style={{ border: "1px solid #e2e8f0", borderRadius: "16px", padding: "1.2rem", background: "#f8fafc" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <Gift size={20} color="#059669" />
                          <span style={{ background: "#ecfdf5", color: "#059669", fontWeight: 800, fontSize: "0.78rem", padding: "0.25rem 0.65rem", borderRadius: "999px" }}>{r.pointsRequired} PTS</span>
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
                          <td className="mono" style={{ fontWeight: 800, color: "#059669" }}>{m.earned} PTS</td>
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
                  <input type="email" placeholder="Customer Registered Email" value={posForm.customerEmail} onChange={(e) => setPosForm({ ...posForm, customerEmail: e.target.value })} required />

                  {posMode === "earn" ? (
                    <>
                      <input type="number" placeholder="Bill Amount (LKR)" value={posForm.amountSpent} onChange={(e) => setPosForm({ ...posForm, amountSpent: e.target.value })} required />
                      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                        {[500, 1000, 2500, 5000, 10000].map((amt) => (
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
                    <Mail size={16} /> {posMode === "earn" ? `Issue ${Math.floor(posForm.amountSpent / 100)} Points & Email Receipt` : "Confirm Redemption & Email Receipt"}
                  </button>
                </form>
              </div>

              {/* Live Thermal E-Receipt Preview */}
              <div className="bento">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.9rem" }}>
                  <h3 style={{ fontSize: "1rem", fontWeight: 800 }}>Digital POS Receipt Preview</h3>
                  <span style={{ fontSize: "0.74rem", color: "#059669", fontWeight: 700 }}>● SMTP Auto-Mail Ready</span>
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
                      <span>POINTS DELTA:</span>
                      <strong style={{ color: "#059669" }}>
                        {lastPosReceipt
                          ? (lastPosReceipt.type === "EARN" ? `+${lastPosReceipt.points} PTS` : `-${lastPosReceipt.points} PTS`)
                          : `+${Math.floor((posForm.amountSpent || 0) / 100)} PTS`}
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
          )}

          {/* ---------- CUSTOMER VIP WALLET + REAL QR VIEW ---------- */}
          {user.role === "customer" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "1.4rem" }}>
              <div className="vip-card-3d">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <span style={{ fontSize: "0.74rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "#6ee7b7", fontWeight: 800 }}>
                      LOYALTY360 • {currentTier.toUpperCase()} TIER
                    </span>
                    <div style={{ fontSize: "2.85rem", fontWeight: 800, lineHeight: 1.1, marginTop: "0.65rem" }}>
                      {customerPoints} <span style={{ fontSize: "1rem", fontWeight: 600, color: "#a7f3d0" }}>PTS</span>
                    </div>
                  </div>
                  <div style={{ background: "#ffffff", padding: "0.45rem", borderRadius: "12px" }}>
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
                    <div style={{ width: `${tierProgress}%`, height: "100%", background: "linear-gradient(90deg, #34d399, #fbbf24)" }} />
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
                  <div style={{ background: "#ecfdf5", border: "1px dashed #059669", borderRadius: "12px", padding: "0.85rem", marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: "0.72rem", color: "#047857", fontWeight: 700 }}>SHOW AT CASHIER COUNTER</div>
                      <div className="mono" style={{ fontSize: "1.15rem", fontWeight: 800, color: "#065f46" }}>{generatedVoucher}</div>
                    </div>
                    <Copy size={16} style={{ cursor: "pointer", color: "#059669" }} onClick={() => { navigator.clipboard.writeText(generatedVoucher); setMessage("Voucher code copied!"); }} />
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
                        <div style={{ fontWeight: 800, color: "#059669", fontSize: "1.1rem" }}>{acc.pointsBalance} pts</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------- PLATFORM ADMIN VIEW ---------- */}
          {user.role === "admin" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              <div className="bento" style={{ padding: "0.95rem 1.25rem", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", background: "#070b14", color: "#ffffff" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.82rem", fontWeight: 700, color: "#34d399" }}>
                  <Activity size={16} /> INFRASTRUCTURE HEALTH
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", fontSize: "0.76rem" }}>
                  <span style={{ background: "#111827", border: "1px solid #1f2937", padding: "0.3rem 0.7rem", borderRadius: "999px" }}>
                    ● MongoDB: <strong style={{ color: "#34d399" }}>{adminOverview?.systemHealth?.mongodb || "Connected"}</strong>
                  </span>
                  <span style={{ background: "#111827", border: "1px solid #1f2937", padding: "0.3rem 0.7rem", borderRadius: "999px" }}>
                    ● Gmail OTP & E-Receipts: <strong style={{ color: "#34d399" }}>{adminOverview?.systemHealth?.gmailOtp || "Active"}</strong>
                  </span>
                  <span style={{ background: "#111827", border: "1px solid #1f2937", padding: "0.3rem 0.7rem", borderRadius: "999px" }}>
                    ● Polar Billing: <strong style={{ color: "#38bdf8" }}>{adminOverview?.systemHealth?.polarBilling || "Sandbox"}</strong>
                  </span>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "1rem" }}>
                <div className="kpi-glass"><div style={{ color: "#64748b", fontSize: "0.8rem" }}>Total Tenants</div><div style={{ fontSize: "1.85rem", fontWeight: 800 }}>{adminOverview?.totalBusinesses ?? 0}</div></div>
                <div className="kpi-glass"><div style={{ color: "#64748b", fontSize: "0.8rem" }}>Platform Users</div><div style={{ fontSize: "1.85rem", fontWeight: 800 }}>{adminOverview?.totalUsers ?? 0}</div></div>
                <div className="kpi-glass"><div style={{ color: "#64748b", fontSize: "0.8rem" }}>Pro Subscriptions</div><div style={{ fontSize: "1.85rem", fontWeight: 800, color: "#059669" }}>{adminOverview?.proBusinesses ?? 0}</div></div>
                <div className="kpi-glass"><div style={{ color: "#64748b", fontSize: "0.8rem" }}>Super Admins</div><div style={{ fontSize: "1.85rem", fontWeight: 800, color: "#4f46e5" }}>{platformUsers.filter((u) => u.role === "admin").length}</div></div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "1.25rem" }}>
                <div className="bento" style={{ background: "linear-gradient(135deg, #ffffff 0%, #f0fdf4 100%)", borderColor: "#bbf7d0" }}>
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
                            background: u.role === "admin" ? "#eef2ff" : "#f1f5f9",
                            color: u.role === "admin" ? "#4f46e5" : "#475569"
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
                            background: b.plan === "pro" ? "#ecfdf5" : "#f1f5f9",
                            color: b.plan === "pro" ? "#059669" : "#64748b"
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

              <div className="bento">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.9rem" }}>
                  <h3 style={{ fontSize: "1.05rem", fontWeight: 800 }}>Global Transaction & Fraud Audit Feed</h3>
                  <span style={{ fontSize: "0.76rem", color: "#64748b" }}>Flags transactions ≥ 500 pts automatically</span>
                </div>
                <table>
                  <thead><tr><th>Store</th><th>Member</th><th>Type</th><th>Points</th><th>Audit Status</th><th>Time</th></tr></thead>
                  <tbody>
                    {(adminOverview?.recentTransactions || []).length === 0 ? (
                      <tr><td colSpan="6" style={{ textAlign: "center", color: "#64748b" }}>No cross-tenant transactions recorded yet.</td></tr>
                    ) : (adminOverview?.recentTransactions || []).map((tx) => {
                      const isFlagged = (tx.points || 0) >= 500;
                      return (
                        <tr key={tx._id}>
                          <td style={{ fontWeight: 700 }}>{tx.business?.businessName || "Tenant Store"}</td>
                          <td className="mono" style={{ fontSize: "0.8rem" }}>{tx.customer?.email || "Member"}</td>
                          <td><span style={{ fontWeight: 700, textTransform: "uppercase", fontSize: "0.75rem", color: tx.type === "earn" ? "#059669" : "#4f46e5" }}>{tx.type}</span></td>
                          <td className="mono" style={{ fontWeight: 700 }}>{tx.type === "earn" ? `+${tx.points}` : `-${tx.points}`}</td>
                          <td>
                            {isFlagged ? (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", background: "#fef3c7", color: "#92400e", padding: "0.2rem 0.6rem", borderRadius: "999px", fontSize: "0.73rem", fontWeight: 700 }}>
                                <AlertTriangle size={13} /> High-Value Review
                              </span>
                            ) : (
                              <span style={{ color: "#059669", fontSize: "0.76rem", fontWeight: 600 }}>✓ Normal</span>
                            )}
                          </td>
                          <td style={{ color: "#64748b", fontSize: "0.8rem" }}>{new Date(tx.createdAt).toLocaleString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {error && <div className="toast-box" style={{ background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca" }}><AlertCircle size={17} /> {error}</div>}
      {message && <div className="toast-box" style={{ background: "#ecfdf5", color: "#065f46", border: "1px solid #a7f3d0" }}><CheckCircle2 size={17} /> {message}</div>}
    </div>
  );
}
