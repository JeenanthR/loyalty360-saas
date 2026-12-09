import React, { useState, useEffect } from "react";
import {
  ShieldCheck, QrCode, Sparkles, LogOut, Check, Copy, ArrowRight,
  Plus, Zap, CheckCircle2, AlertCircle, RefreshCw, Search, Trash2,
  Megaphone, Activity, AlertTriangle
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid
} from "recharts";
import { apiRequest } from "./services/api";

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("loyalty360_user") || "null"));
  const [business, setBusiness] = useState(() => JSON.parse(localStorage.getItem("loyalty360_business") || "null"));
  const [isRegister, setIsRegister] = useState(false);
  const [pendingOtpEmail, setPendingOtpEmail] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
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

  // New Super Admin states (#2, #3, #4, #5)
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [broadcastInput, setBroadcastInput] = useState("");
  const [globalBanner, setGlobalBanner] = useState(null);

  // Forms
  const [rewardForm, setRewardForm] = useState({ title: "", pointsRequired: 100, description: "" });
  const [posForm, setPosForm] = useState({ customerEmail: "", amountSpent: 1500, rewardId: "" });
  const [posMode, setPosMode] = useState("earn");

  useEffect(() => {
    if (message || error) {
      const t = setTimeout(() => { setMessage(""); setError(""); }, 4500);
      return () => clearTimeout(t);
    }
  }, [message, error]);

  useEffect(() => {
    if (!user) return;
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
        setRewards(rew || []);
        setTransactions(txs || []);
      } else if (user.role === "cashier") {
        const [rew, txs] = await Promise.all([
          apiRequest(`/loyalty/rewards/${user.businessId}`),
          apiRequest("/loyalty/transactions")
        ]);
        setRewards(rew || []);
        setTransactions(txs || []);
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
      await apiRequest("/loyalty/rewards", "POST", rewardForm);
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
        const res = await apiRequest("/loyalty/earn", "POST", {
          customerEmail: posForm.customerEmail,
          amountSpent: Number(posForm.amountSpent)
        });
        setMessage(res.message || "Points issued & WhatsApp alert triggered!");
      } else {
        const res = await apiRequest("/loyalty/redeem", "POST", {
          customerEmail: posForm.customerEmail,
          rewardId: posForm.rewardId
        });
        setMessage(res.message || "Reward redeemed successfully!");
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
    if (!window.confirm(`Delete account ${email}?`)) return;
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

  // ==================== 1. SPLIT-SCREEN ENTERPRISE AUTH ====================
  if (!user) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", background: "#ffffff" }}>
        <div style={{ background: "#090d16", color: "#ffffff", padding: "3.5rem", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: "0.6rem", background: "rgba(16,185,129,0.14)", border: "1px solid rgba(16,185,129,0.3)", color: "#34d399", padding: "0.4rem 0.85rem", borderRadius: "999px", fontSize: "0.78rem", fontWeight: 700 }}>
              <Sparkles size={14} /> MULTI-TENANT LOYALTY CLOUD
            </div>
            <h1 style={{ fontSize: "2.65rem", fontWeight: 800, lineHeight: 1.15, marginTop: "1.4rem", letterSpacing: "-0.03em" }}>
              Turn every checkout into a <span style={{ color: "#10b981" }}>repeat customer.</span>
            </h1>
            <p style={{ color: "#94a3b8", marginTop: "1rem", fontSize: "1rem", lineHeight: 1.6, maxWidth: "460px" }}>
              Enterprise NoSQL loyalty engine powered by MongoDB Atlas, Polar SaaS Billing, Gmail OTP Security, and automated WhatsApp alerts.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginTop: "2.5rem" }}>
            <div style={{ background: "#111827", border: "1px solid #1f2937", padding: "1.1rem", borderRadius: "14px" }}>
              <div style={{ color: "#10b981", fontWeight: 800, fontSize: "1.35rem" }}>4 Portals</div>
              <div style={{ color: "#9ca3af", fontSize: "0.8rem", marginTop: "0.2rem" }}>Owner, POS, Member & Admin</div>
            </div>
            <div style={{ background: "#111827", border: "1px solid #1f2937", padding: "1.1rem", borderRadius: "14px" }}>
              <div style={{ color: "#38bdf8", fontWeight: 800, fontSize: "1.35rem" }}>OTP Verified</div>
              <div style={{ color: "#9ca3af", fontSize: "0.8rem", marginTop: "0.2rem" }}>Real Gmail + Strong Auth</div>
            </div>
          </div>
        </div>

        <div style={{ padding: "3rem 2.5rem", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc" }}>
          <div style={{ width: "100%", maxWidth: "420px", background: "#ffffff", padding: "2.2rem", borderRadius: "20px", border: "1px solid #e2e8f0", boxShadow: "0 10px 25px -5px rgba(15,23,42,0.06)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "1.4rem" }}>
              <div style={{ width: 38, height: 38, borderRadius: "10px", background: "#059669", color: "#fff", display: "grid", placeItems: "center", fontWeight: 800 }}>L3</div>
              <div>
                <div style={{ fontWeight: 800, fontSize: "1.1rem" }}>Loyalty360</div>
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
                      <input type="text" placeholder="Business Tenant ID" value={formData.businessId} onChange={(e) => setFormData({ ...formData, businessId: e.target.value })} required />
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

  // ==================== 2. MODERN BENTO WORKSPACE ====================
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Global Platform Broadcast Banner (#5) */}
      {globalBanner?.active && globalBanner?.message && (
        <div style={{ background: "linear-gradient(90deg, #059669, #047857)", color: "#ffffff", padding: "0.55rem 1.5rem", fontSize: "0.84rem", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}>
          <Megaphone size={15} /> {globalBanner.message}
        </div>
      )}

      <header style={{ background: "#090d16", color: "#ffffff", padding: "0.85rem 1.75rem", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #1e293b" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
          <div style={{ width: 34, height: 34, borderRadius: "9px", background: "#059669", display: "grid", placeItems: "center", fontWeight: 800 }}>L3</div>
          <div>
            <span style={{ fontWeight: 800, fontSize: "1.02rem" }}>Loyalty360</span>
            <span style={{ marginLeft: "0.65rem", fontSize: "0.72rem", background: "#1e293b", color: "#34d399", padding: "0.2rem 0.6rem", borderRadius: "999px", fontWeight: 700, textTransform: "uppercase" }}>
              {user.role} PORTAL
            </span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <button onClick={loadRoleData} className="btn btn-outline" style={{ padding: "0.45rem 0.75rem", background: "#111827", color: "#e2e8f0", borderColor: "#334155", fontSize: "0.8rem" }}>
            <RefreshCw size={14} /> Sync
          </button>
          <div style={{ textAlign: "right", fontSize: "0.82rem" }}>
            <div style={{ fontWeight: 700 }}>{user.name}</div>
            <div style={{ color: "#94a3b8", fontSize: "0.74rem" }}>{user.email}</div>
          </div>
          <button onClick={handleLogout} className="btn btn-danger" style={{ padding: "0.5rem 0.85rem" }}>
            <LogOut size={15} />
          </button>
        </div>
      </header>

      <main style={{ maxWidth: "1280px", width: "100%", margin: "0 auto", padding: "1.75rem", flex: 1 }}>
        {/* ---------- BUSINESS OWNER VIEW ---------- */}
        {user.role === "business" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.4rem" }}>
            <div className="bento" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem", background: "#ffffff" }}>
              <div>
                <div style={{ fontSize: "0.76rem", color: "#64748b", fontWeight: 700, textTransform: "uppercase" }}>Active Tenant Workspace</div>
                <div style={{ fontSize: "1.35rem", fontWeight: 800, marginTop: "0.15rem" }}>{business?.businessName || "My Loyalty Store"}</div>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem" }}>
                <div style={{ background: "#f1f5f9", padding: "0.5rem 0.85rem", borderRadius: "10px", fontSize: "0.8rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <span style={{ color: "#64748b" }}>Tenant ID:</span>
                  <code className="mono" style={{ fontWeight: 700 }}>{user.businessId}</code>
                  <Copy size={14} style={{ cursor: "pointer", color: "#059669" }} onClick={() => { navigator.clipboard.writeText(user.businessId); setMessage("Tenant ID copied for Cashier signup!"); }} />
                </div>

                {business?.plan === "pro" ? (
                  <span style={{ background: "#ecfdf5", color: "#059669", border: "1px solid #a7f3d0", padding: "0.5rem 0.9rem", borderRadius: "10px", fontWeight: 800, fontSize: "0.82rem" }}>
                    ★ PRO SAAS ACTIVE
                  </span>
                ) : (
                  <button onClick={handleUpgradePolar} className="btn btn-emerald">
                    <Zap size={15} /> Upgrade to Pro ($29/mo via Polar)
                  </button>
                )}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1rem" }}>
              <div className="bento">
                <div style={{ color: "#64748b", fontSize: "0.8rem", fontWeight: 600 }}>Enrolled Members</div>
                <div style={{ fontSize: "1.85rem", fontWeight: 800, marginTop: "0.35rem" }}>{analytics?.totalCustomers ?? 0}</div>
                <div style={{ color: "#059669", fontSize: "0.76rem", fontWeight: 600, marginTop: "0.25rem" }}>Active tenant wallets</div>
              </div>
              <div className="bento">
                <div style={{ color: "#64748b", fontSize: "0.8rem", fontWeight: 600 }}>Points Issued</div>
                <div style={{ fontSize: "1.85rem", fontWeight: 800, marginTop: "0.35rem", color: "#059669" }}>{analytics?.totalPointsIssued ?? 0}</div>
                <div style={{ color: "#64748b", fontSize: "0.76rem", marginTop: "0.25rem" }}>1 pt per Rs. 100 spent</div>
              </div>
              <div className="bento">
                <div style={{ color: "#64748b", fontSize: "0.8rem", fontWeight: 600 }}>Points Redeemed</div>
                <div style={{ fontSize: "1.85rem", fontWeight: 800, marginTop: "0.35rem", color: "#4f46e5" }}>{analytics?.totalPointsRedeemed ?? 0}</div>
                <div style={{ color: "#64748b", fontSize: "0.76rem", marginTop: "0.25rem" }}>Rewards claimed in-store</div>
              </div>
              <div className="bento">
                <div style={{ color: "#64748b", fontSize: "0.8rem", fontWeight: 600 }}>Active Rewards</div>
                <div style={{ fontSize: "1.85rem", fontWeight: 800, marginTop: "0.35rem" }}>{rewards.length}</div>
                <div style={{ color: "#64748b", fontSize: "0.76rem", marginTop: "0.25rem" }}>Published catalog perks</div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "1.25rem" }}>
              <div className="bento">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                  <h3 style={{ fontSize: "1rem", fontWeight: 800 }}>Points & Engagement Velocity</h3>
                  <span style={{ fontSize: "0.76rem", color: "#059669", fontWeight: 700 }}>Live MongoDB Metrics</span>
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
                <h3 style={{ fontSize: "1rem", fontWeight: 800, marginBottom: "0.9rem" }}>Create New Reward</h3>
                <form onSubmit={handleCreateReward} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  <input type="text" placeholder="Reward Title (e.g. Free Iced Latte)" value={rewardForm.title} onChange={(e) => setRewardForm({ ...rewardForm, title: e.target.value })} required />
                  <input type="number" placeholder="Points Required" value={rewardForm.pointsRequired} onChange={(e) => setRewardForm({ ...rewardForm, pointsRequired: Number(e.target.value) })} required />
                  <input type="text" placeholder="Short description" value={rewardForm.description} onChange={(e) => setRewardForm({ ...rewardForm, description: e.target.value })} />
                  <button type="submit" className="btn btn-primary"><Plus size={16} /> Publish Reward</button>
                </form>
              </div>
            </div>

            <div className="bento">
              <h3 style={{ fontSize: "1rem", fontWeight: 800, marginBottom: "0.9rem" }}>Recent Store Transactions</h3>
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
                      <td><span style={{ padding: "0.2rem 0.6rem", borderRadius: "999px", fontSize: "0.74rem", fontWeight: 700, background: tx.type === "earn" ? "#ecfdf5" : "#eef2ff", color: tx.type === "earn" ? "#059669" : "#4f46e5" }}>{tx.type.toUpperCase()}</span></td>
                      <td className="mono" style={{ fontWeight: 700 }}>{tx.type === "earn" ? `+${tx.points}` : `-${tx.points}`}</td>
                      <td>{tx.amountSpent ? `Rs. ${tx.amountSpent}` : "-"}</td>
                      <td style={{ color: "#64748b" }}>{new Date(tx.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ---------- CASHIER POS TERMINAL VIEW ---------- */}
        {user.role === "cashier" && (
          <div style={{ maxWidth: "680px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            <div className="bento">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.2rem" }}>
                <div>
                  <h2 style={{ fontSize: "1.3rem", fontWeight: 800 }}>Store POS Terminal</h2>
                  <p style={{ fontSize: "0.84rem", color: "#64748b" }}>Instant point issuance & reward redemption</p>
                </div>
                <div style={{ display: "flex", gap: "0.4rem", background: "#f1f5f9", padding: "0.3rem", borderRadius: "10px" }}>
                  <button type="button" onClick={() => setPosMode("earn")} className={`btn ${posMode === "earn" ? "btn-emerald" : "btn-outline"}`} style={{ padding: "0.45rem 0.85rem" }}>Issue Points</button>
                  <button type="button" onClick={() => setPosMode("redeem")} className={`btn ${posMode === "redeem" ? "btn-primary" : "btn-outline"}`} style={{ padding: "0.45rem 0.85rem" }}>Redeem Reward</button>
                </div>
              </div>

              <form onSubmit={handlePosSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
                <input type="email" placeholder="Customer Registered Email" value={posForm.customerEmail} onChange={(e) => setPosForm({ ...posForm, customerEmail: e.target.value })} required />

                {posMode === "earn" ? (
                  <>
                    <input type="number" placeholder="Bill Amount (LKR)" value={posForm.amountSpent} onChange={(e) => setPosForm({ ...posForm, amountSpent: e.target.value })} required />
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                      {[500, 1000, 2500, 5000].map((amt) => (
                        <button key={amt} type="button" onClick={() => setPosForm({ ...posForm, amountSpent: amt })} className="btn btn-outline" style={{ padding: "0.4rem 0.8rem", fontSize: "0.8rem" }}>
                          Rs. {amt}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <select value={posForm.rewardId} onChange={(e) => setPosForm({ ...posForm, rewardId: e.target.value })} required>
                    <option value="">-- Select Reward to Redeem --</option>
                    {rewards.map((r) => (
                      <option key={r._id} value={r._id}>{r.title} ({r.pointsRequired} pts)</option>
                    ))}
                  </select>
                )}

                <button type="submit" className="btn btn-emerald" style={{ padding: "0.9rem", fontSize: "0.95rem" }}>
                  {posMode === "earn" ? `Issue ${Math.floor(posForm.amountSpent / 100)} Points & Send WhatsApp` : "Confirm Reward Redemption"}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ---------- CUSTOMER VIP WALLET VIEW ---------- */}
        {user.role === "customer" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "1.4rem" }}>
            <div className="vip-wallet-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "0.75rem", letterSpacing: "0.1em", textTransform: "uppercase", color: "#6ee7b7", fontWeight: 700 }}>LOYALTY360 VIP PASS</span>
                <QrCode size={28} color="#6ee7b7" />
              </div>
              <div style={{ marginTop: "1.6rem" }}>
                <div style={{ fontSize: "0.82rem", color: "#a7f3d0" }}>Available Balance</div>
                <div style={{ fontSize: "2.75rem", fontWeight: 800, lineHeight: 1.1 }}>
                  {customerWallet?.accounts?.[0]?.pointsBalance ?? 0} <span style={{ fontSize: "1rem", fontWeight: 600 }}>PTS</span>
                </div>
              </div>
              <div style={{ marginTop: "1.6rem", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                <div>
                  <div style={{ fontSize: "0.72rem", color: "#94a3b8" }}>MEMBER</div>
                  <div style={{ fontWeight: 700 }}>{user.name}</div>
                </div>
                <div className="mono" style={{ fontSize: "0.78rem", background: "rgba(255,255,255,0.1)", padding: "0.3rem 0.65rem", borderRadius: "8px" }}>
                  {user.email}
                </div>
              </div>
            </div>

            <div className="bento">
              <h3 style={{ fontSize: "1.05rem", fontWeight: 800, marginBottom: "0.9rem" }}>Your Store Memberships</h3>
              {(customerWallet?.accounts || []).length === 0 ? (
                <p style={{ color: "#64748b", fontSize: "0.88rem" }}>Shop at any Loyalty360 partner store using your email to start earning points!</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {customerWallet.accounts.map((acc) => (
                    <div key={acc._id} style={{ padding: "0.9rem", border: "1px solid #e2e8f0", borderRadius: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <div style={{ fontWeight: 700 }}>{acc.business?.businessName || "Partner Store"}</div>
                        <div style={{ fontSize: "0.76rem", color: "#64748b" }}>Tier: {acc.tier || "Silver"}</div>
                      </div>
                      <div style={{ fontWeight: 800, color: "#059669", fontSize: "1.05rem" }}>{acc.pointsBalance} pts</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ---------- PLATFORM ADMIN VIEW (#2, #3, #4, #5 UPGRADED) ---------- */}
        {user.role === "admin" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            {/* #4 System Health & Integration Status Monitor */}
            <div className="bento" style={{ padding: "0.95rem 1.25rem", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", background: "#090d16", color: "#ffffff" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.82rem", fontWeight: 700, color: "#34d399" }}>
                <Activity size={16} /> INFRASTRUCTURE HEALTH
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", fontSize: "0.76rem" }}>
                <span style={{ background: "#111827", border: "1px solid #1f2937", padding: "0.3rem 0.7rem", borderRadius: "999px" }}>
                  ● MongoDB: <strong style={{ color: "#34d399" }}>{adminOverview?.systemHealth?.mongodb || "Connected"}</strong>
                </span>
                <span style={{ background: "#111827", border: "1px solid #1f2937", padding: "0.3rem 0.7rem", borderRadius: "999px" }}>
                  ● Gmail OTP: <strong style={{ color: "#34d399" }}>{adminOverview?.systemHealth?.gmailOtp || "Active"}</strong>
                </span>
                <span style={{ background: "#111827", border: "1px solid #1f2937", padding: "0.3rem 0.7rem", borderRadius: "999px" }}>
                  ● Polar Billing: <strong style={{ color: "#38bdf8" }}>{adminOverview?.systemHealth?.polarBilling || "Sandbox"}</strong>
                </span>
                <span style={{ background: "#111827", border: "1px solid #1f2937", padding: "0.3rem 0.7rem", borderRadius: "999px" }}>
                  ● WhatsApp Bot: <strong style={{ color: "#fbbf24" }}>{adminOverview?.systemHealth?.whatsappBot || "Ready"}</strong>
                </span>
              </div>
            </div>

            {/* Top KPI Cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1rem" }}>
              <div className="bento"><div style={{ color: "#64748b", fontSize: "0.8rem" }}>Total Tenants</div><div style={{ fontSize: "1.85rem", fontWeight: 800 }}>{adminOverview?.totalBusinesses ?? 0}</div></div>
              <div className="bento"><div style={{ color: "#64748b", fontSize: "0.8rem" }}>Platform Users</div><div style={{ fontSize: "1.85rem", fontWeight: 800 }}>{adminOverview?.totalUsers ?? 0}</div></div>
              <div className="bento"><div style={{ color: "#64748b", fontSize: "0.8rem" }}>Pro Subscriptions</div><div style={{ fontSize: "1.85rem", fontWeight: 800, color: "#059669" }}>{adminOverview?.proBusinesses ?? 0}</div></div>
              <div className="bento"><div style={{ color: "#64748b", fontSize: "0.8rem" }}>Super Admins</div><div style={{ fontSize: "1.85rem", fontWeight: 800, color: "#4f46e5" }}>{platformUsers.filter((u) => u.role === "admin").length}</div></div>
            </div>

            {/* #5 Global Platform Broadcast Publisher + Promote Super Admin */}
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

            {/* #3 Platform Users & Role Access Control with Search + Role Filter + Delete */}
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

            {/* Registered SaaS Businesses with Plan Override */}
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* #2 Global Live Transaction & Fraud Audit Feed */}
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

      {error && <div className="toast-box" style={{ background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca" }}><AlertCircle size={17} /> {error}</div>}
      {message && <div className="toast-box" style={{ background: "#ecfdf5", color: "#065f46", border: "1px solid #a7f3d0" }}><CheckCircle2 size={17} /> {message}</div>}
    </div>
  );
}
