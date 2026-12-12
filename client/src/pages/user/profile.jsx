import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, LogOut, Trash2, User as UserIcon, AlertTriangle, Loader2, CalendarDays, Info, HelpCircle, Camera, Edit2, Check, X, Newspaper, Shield, Download, Smartphone, ChevronDown, Share, CheckCircle2, Gift, Upload } from "../../components/icons";
import { logoutFromServer } from "../../api";
import useMe, { userIdOf } from "../../hooks/useMe";
import useOfflineTasks from "../../offline/useOfflineTasks";
import useDashboardTasks from "../../hooks/useDashboardTasks";
import { parseDueDate } from "../../utils/date";
import useTaskStats from "../../hooks/useTaskStats";
import { useSocial } from "../../hooks/useSocial";
import StatsStrip from "../../components/profile/StatsStrip";
import FriendsCard from "../../components/profile/FriendsCard";
import { shareStreakCard } from "../../utils/shareCard";
import { useDeleteAccount, useRenameUser, useSetAvatarUrl, useUploadAvatar } from "../../hooks/useProfileMutations";
import { useUnreadUpdates } from "../../hooks/useUpdates";
import notify from "../../utils/notify";
import { forgetLearning } from "../../utils/learning";
import usePageMeta from "../../utils/usePageMeta";
import { clearSession } from "../../utils/auth";
import { resolveAvatarSrc } from "../../utils/avatar";
import MenuItem from "../components/MenuItems";
import AvatarPickerModal from "../components/AvatarPickerModal";
import AppearanceSettings from "../components/AppearanceSettings";
import LanguageSwitcher from "../../components/LanguageSwitcher";
import AppPage from "../../components/AppPage";
import InstallSheet from "../../components/InstallSheet";
import useInstall, { isIos, promptInstall } from "../../utils/install";
import { flushPending } from "../../offline/sync";
import { countPending } from "../../offline/db";

// Direct link to the newest Android build (GitHub Release). Keep the file name `remindme.apk` on every release.
const APK_URL = "https://github.com/rickypanu/Remind.me/releases/latest/download/remindme.apk";

const INSTALL_STEPS = [
  "Tap Download app. Your browser may say the file \"can harm your device\": tap Download anyway. It is the normal warning for apps outside the Play Store.",
  "Open the downloaded GetRemindMe.apk from the notification or your Downloads folder.",
  "If Android asks, tap Settings, switch on Allow from this source, then go back and tap Install.",
  "Open GetRemindMe, log in with the same account, and allow notifications so your reminders can ring.",
  "For alarms that never get late: allow exact alarms and set the app's battery use to Unrestricted.",
];

/**
 * "Get the app" shows BOTH ways to have GetRemindMe on a phone:
 *   1. the web app (Add to Home Screen / Install app): iPhone, Android and desktop
 *   2. the Android app (APK) with native alarms: always offered on Android and desktop, never hidden by the web app
 */
function InstallAppCard() {
  const [showSteps, setShowSteps] = useState(false);
  const [sheet, setSheet] = useState(false);
  const install = useInstall();
  const isIphone = install.ios || isIos();
  const isAndroidDevice = install.android;
  const pageUrl = typeof window !== "undefined" ? window.location.origin : "";

  const onInstall = async () => {
    if (install.canPrompt) {
      if (await promptInstall()) notify.success("Installing GetRemindMe…");
    } else {
      setSheet(true);
    }
  };

  const primaryClass =
    "flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl bg-blue-600 text-white text-[15px] font-bold hover:bg-blue-700 active:scale-[0.99] transition shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2";

  return (
    <div className="mx-1 mb-8 mt-10 space-y-5 sm:mx-2">
      <h3 className="px-3 text-[11px] font-bold text-gray-600 uppercase tracking-wider -mb-1">Get the app</h3>

      {/* 1. Web app (hidden only inside the Android app itself, where it makes no sense) */}
      {!install.webview && (
        <div className="rm-ios-card bg-white border-[1.5px] border-slate-900 rounded-[24px] overflow-hidden shadow-[4px_4px_0_0_#14161f]">
          <div className="p-5 flex items-center gap-4">
            <img src="/icon-192x192.png" alt="" width="52" height="52" className="h-[52px] w-[52px] shrink-0 rounded-[14px] shadow-sm" />
            <div className="min-w-0">
              <p className="font-bold text-gray-900 text-[16px] leading-tight">Web app on your Home Screen</p>
              <p className="text-[13px] text-gray-600 font-medium mt-0.5">Works on iPhone and Android. Opens full screen, works offline.</p>
            </div>
          </div>
          <div className="px-5 pb-5">
            {install.standalone ? (
              <p className="flex items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm font-semibold text-emerald-800">
                <CheckCircle2 size={18} strokeWidth={2.5} aria-hidden="true" />
                You are using the installed web app.
              </p>
            ) : install.ios || install.canPrompt ? (
              <button type="button" onClick={onInstall} className={primaryClass}>
                {install.ios ? <Share size={18} strokeWidth={2.5} /> : <Download size={18} strokeWidth={2.5} />}
                {install.ios ? "Add to Home Screen" : "Install web app"}
              </button>
            ) : (
              <p className="text-[13px] text-gray-700 bg-gray-50 border border-gray-100 rounded-2xl p-3.5 leading-relaxed">
                Open your browser menu (⋮ or the install icon in the address bar) and choose <strong>Install app</strong> or{" "}
                <strong>Add to Home screen</strong>.
              </p>
            )}
          </div>
        </div>
      )}

      {/* 2. Android app (APK): exactly as before, on every device except iPhone */}
      <div className="rm-ios-card bg-white border-[1.5px] border-slate-900 rounded-[24px] overflow-hidden shadow-[4px_4px_0_0_#14161f]">
        <div className="p-5 flex items-center gap-4">
          <div className="h-[52px] w-[52px] shrink-0 rounded-[14px] bg-blue-50 text-blue-700 flex items-center justify-center">
            <Smartphone size={24} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-gray-900 text-[16px] leading-tight">GetRemindMe for Android</p>
            <p className="text-[13px] text-gray-600 font-medium mt-0.5">Alarms that ring on your phone, even offline. Voice quick add.</p>
          </div>
        </div>

        <div className="px-5 pb-5">
          {isIphone ? (
            <p className="text-sm text-gray-700 bg-gray-50 border border-gray-100 rounded-xl p-3">
              The Android app is for Android phones. On iPhone, use the web app above.
            </p>
          ) : (
            <a
              href={APK_URL}
              download="GetRemindMe.apk"
              className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl bg-blue-600 text-white text-[15px] font-bold hover:bg-blue-700 active:scale-[0.99] transition shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              <Download size={18} strokeWidth={2.5} />
              Download app (Android)
            </a>
          )}

          {!isAndroidDevice && !isIphone && pageUrl && (
            <div className="mt-4 flex items-center gap-4 p-3 rounded-xl bg-gray-50 border border-gray-100">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=4&data=${encodeURIComponent(pageUrl + "/profile")}`}
                alt="QR code to open GetRemindMe on your phone"
                width={80}
                height={80}
                loading="lazy"
                className="rounded-lg bg-white"
              />
              <p className="text-xs text-gray-700 font-medium leading-relaxed">
                On a computer? Scan this with your Android phone, log in, then open Profile and tap Download app.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowSteps((v) => !v)}
            aria-expanded={showSteps}
            className="mt-4 w-full flex items-center justify-between text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors"
          >
            How to install
            <ChevronDown size={16} className={`transition-transform ${showSteps ? "rotate-180" : ""}`} />
          </button>

          {showSteps && (
            <div className="mt-3">
              <ol className="space-y-2.5">
                {INSTALL_STEPS.map((text, i) => (
                  <li key={text} className="flex gap-3 text-[13px] text-gray-700 leading-relaxed">
                    <span className="h-5 w-5 shrink-0 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold flex items-center justify-center mt-0.5">{i + 1}</span>
                    <span>{text}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs text-gray-600 leading-relaxed">
                To update, download the new file the same way and install it over the old app. Your reminders and login are kept.
              </p>
            </div>
          )}
        </div>
      </div>
      {sheet && <InstallSheet iosSafari={install.iosSafari} onClose={() => setSheet(false)} />}
    </div>
  );
}

export default function Profile() {
  usePageMeta({ title: 'Profile & settings', description: 'Manage your GetRemindMe profile, appearance, notifications and account.', noindex: true });
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // --- Data (see src/hooks and src/api: this page never touches axios) ---
  const me = useMe();
  const userInfo = me.data ?? null;
  const loading = me.isPending;
  const unreadUpdatesCount = useUnreadUpdates();
  const stats = useTaskStats().data;
  const { tasks, ready: tasksReady } = useOfflineTasks(loading ? undefined : userIdOf(userInfo));
  const groups = useDashboardTasks(tasks);
  const counts = React.useMemo(() => {
    if (!tasksReady) return null;
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const done = groups.completed.length;
    const week = groups.completed.filter((x) => {
      const d = parseDueDate(x.completed_at || x.due_date);
      return d && d.getTime() >= weekAgo && d.getTime() <= Date.now() + 864e5;
    }).length;
    const closed = done + groups.missed.length;
    return {
      done,
      week,
      pending: groups.today.length + groups.upcoming.length,
      overdue: groups.missed.length,
      rate: closed ? Math.round((done / closed) * 100) : null,
    };
  }, [tasksReady, groups]);
  const reward = !!useSocial().data?.reward_unlocked;
  const renameUser = useRenameUser();
  const setAvatarUrlOnServer = useSetAvatarUrl();
  const uploadAvatar = useUploadAvatar();
  const deleteAccount = useDeleteAccount();

  // --- Modals & Confirmation States ---
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [showAvatarModal, setShowAvatarModal] = useState(false);

  // --- Profile editing ---
  const [isEditingName, setIsEditingName] = useState(false);
  const [editNameValue, setEditNameValue] = useState("");
  const isUpdatingName = renameUser.isPending;
  const deleteLoading = deleteAccount.isPending;

  // --- Avatar: a local preview shows instantly while the upload runs; `undefined` means "use the saved one" ---
  const [avatarPreview, setAvatarPreview] = useState(undefined);
  const avatarUrl = avatarPreview !== undefined ? avatarPreview : userInfo?.avatar_url || null;
  const isUploadingImage = uploadAvatar.isPending || setAvatarUrlOnServer.isPending;

  // A failed profile load is reported once (a 401 is handled globally by the API client).
  useEffect(() => {
    if (me.isError && me.error?.response?.status !== 401) {
      notify.error(me.error, "Could not load your profile. Please refresh the page.");
    }
  }, [me.isError, me.error]);

  // --- Action Handlers ---

  const handleLogout = async () => {
    // Reminders changed offline live only on this device until they upload: try now, and warn if any remain.
    if (navigator.onLine) await flushPending().catch(() => {});
    const waiting = await countPending().catch(() => 0);
    if (waiting > 0) {
      const leave = window.confirm(
        `${waiting} change${waiting === 1 ? " hasn't" : "s haven't"} been uploaded yet. Logging out now will discard ${waiting === 1 ? "it" : "them"}. Log out anyway?`
      );
      if (!leave) return;
    }
    await logoutFromServer(); // revoke this device's session on the server, then clear it locally
    clearSession();
    navigate("/", { replace: true });
  };

  const handleDeleteAccount = async () => {
    if (deleteText.trim().toUpperCase() !== "DELETE") return;
    try {
      await deleteAccount.mutateAsync();
      clearSession();
      notify.success("Your account and all your data were deleted.");
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Failed to delete account:", error);
      notify.error(error, "Could not delete your account. Please try again later.");
    }
  };

  const startEditingName = () => {
    setEditNameValue(userInfo?.username || "Student");
    setIsEditingName(true);
  };

  const handleUpdateName = async () => {
    const trimmedName = editNameValue.trim();
    if (!trimmedName || trimmedName === userInfo?.username) {
      setIsEditingName(false);
      return;
    }
    try {
      await renameUser.mutateAsync(trimmedName);
      setIsEditingName(false);
      notify.success("Name updated.");
    } catch (error) {
      console.error("Failed to update name:", error);
      notify.error(error, "Could not update your name. Please try again.");
    }
  };

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setShowAvatarModal(false);
    const tempPreviewUrl = URL.createObjectURL(file);
    setAvatarPreview(tempPreviewUrl);

    try {
      const result = await uploadAvatar.mutateAsync(file);
      if (result?.avatar_url) notify.success("Profile picture updated.");
    } catch (error) {
      console.error("Failed to upload avatar:", error);
      notify.error(error, "Could not upload that image. Use a picture under 2 MB.");
    } finally {
      setAvatarPreview(undefined); // the cached profile now carries the saved picture (or the old one on failure)
      URL.revokeObjectURL(tempPreviewUrl);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleIllustrationSelect = async (illustrationUrl) => {
    setShowAvatarModal(false);
    setAvatarPreview(illustrationUrl);
    try {
      await setAvatarUrlOnServer.mutateAsync(illustrationUrl);
      notify.success("Profile picture updated.");
    } catch (error) {
      console.error("Failed to update avatar illustration:", error);
      notify.error(error, "Could not set that picture. Please try again.");
    } finally {
      setAvatarPreview(undefined);
    }
  };

  const handleShareStreak = async () => {
    const result = await shareStreakCard({
      name: userInfo?.username,
      streak: stats?.streak ?? 0,
      best: stats?.best_streak ?? 0,
      doneToday: stats?.completed_today ?? 0,
    });
    if (result === "downloaded") notify.success("Streak card saved. Post it anywhere.");
    else if (result === "failed") notify.error("Could not make the streak card. Please try again.");
  };

  // --- Render Loading Skeleton ---
  if (loading) {
    return (
      <div className="min-h-screen bg-[color:var(--rm-page)] pt-20 px-4 flex flex-col items-center">
        <div className="h-24 w-24 rounded-full bg-gray-100 animate-pulse mb-4" />
        <div className="h-6 w-32 bg-gray-100 animate-pulse rounded-lg mb-2" />
        <div className="h-4 w-48 bg-gray-100 animate-pulse rounded-lg mb-8" />
        <div className="w-full max-w-xl bg-white rounded-[2rem] h-48 animate-pulse border border-gray-100 shadow-sm" />
      </div>
    );
  }

  return (
    <AppPage title="Profile" backTo="/u" backLabel="Dashboard" width="narrow" centerHeader>
        {/* Identity card: theme card colour with grain, avatar beside the name, share as a small round button */}
        <section className="st-grain relative mb-3 overflow-hidden rounded-[1.75rem] bg-[color:var(--st-card-b)] p-4 text-white sm:p-5">
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full bg-[color:var(--st-lime)] opacity-90" />
          <span aria-hidden="true" className="pointer-events-none absolute right-16 top-16 h-8 w-8 rounded-full border-[3px] border-white/35" />
          <div className="relative flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => !isUploadingImage && setShowAvatarModal(true)}
              disabled={isUploadingImage}
              aria-label="Change profile picture"
              className={`group relative h-[4.5rem] w-[4.5rem] shrink-0 cursor-pointer overflow-hidden rounded-full bg-white/15 text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                reward ? "ring-[3px] ring-[color:var(--st-lime)]" : "ring-[3px] ring-white/80"
              }`}
            >
              {avatarUrl ? (
                <img src={resolveAvatarSrc(avatarUrl)} alt="Profile Avatar" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center"><UserIcon size={30} strokeWidth={2} /></span>
              )}
              <span className="absolute inset-x-0 bottom-0 flex h-6 items-center justify-center bg-black/45">
                <Camera className="text-white" size={13} strokeWidth={2.2} />
              </span>
              {isUploadingImage && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                  <Loader2 className="animate-spin text-white" size={22} />
                </span>
              )}
            </button>

            <input type="file" accept="image/*" ref={fileInputRef} onChange={handleImageUpload} className="hidden" />

            <div className="min-w-0 flex-1">
              {isEditingName ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={editNameValue}
                    onChange={(e) => setEditNameValue(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleUpdateName()}
                    aria-label="Your name"
                    className="min-w-0 flex-1 rounded-full border-0 bg-white px-3.5 py-2 text-[15px] font-medium text-[#1c1c1e] focus:outline-none focus:ring-2 focus:ring-[color:var(--st-lime)]"
                    autoFocus
                  />
                  <button type="button" onClick={handleUpdateName} disabled={isUpdatingName} aria-label="Save name" className="st-round st-round-lime h-9 w-9">
                    {isUpdatingName ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} strokeWidth={2.5} />}
                  </button>
                  <button type="button" aria-label="Cancel" onClick={() => { setIsEditingName(false); setEditNameValue(userInfo?.username || "Student"); }} className="st-round h-9 w-9 bg-white/15 text-white hover:bg-white/25">
                    <X size={15} strokeWidth={2.5} />
                  </button>
                </div>
              ) : (
                <button type="button" className="group flex max-w-full items-center gap-1.5 text-left focus:outline-none focus-visible:underline" onClick={startEditingName} aria-label="Edit your name">
                  <h2 className="truncate text-[1.3rem] font-semibold leading-tight tracking-tight">{userInfo?.username || "User"}</h2>
                  <Edit2 size={14} className="shrink-0 text-white/70 group-hover:text-white" />
                </button>
              )}
              <p className="mt-0.5 truncate text-[13px] font-medium text-white/75">{userInfo?.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {userInfo?.created_at && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white">
                    <CalendarDays size={12} strokeWidth={2} />
                    Joined {new Date(userInfo.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                  </span>
                )}
                {reward && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--st-lime)] px-2.5 py-1 text-[11px] font-bold text-[#1c1c1e]">
                    <Gift size={12} strokeWidth={2.4} /> Connector
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleShareStreak}
            className="relative mt-3.5 flex w-full items-center gap-3 rounded-full bg-white/12 py-1.5 pl-4 pr-1.5 text-left backdrop-blur-sm transition hover:bg-white/20 active:scale-[.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            style={{ backgroundColor: "rgb(255 255 255 / .13)" }}
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold">Share my streak</span>
              <span className="block text-[11.5px] text-white/70">Keep each other going</span>
            </span>
            <span className="st-round st-round-lime h-9 w-9"><Share size={16} strokeWidth={2} /></span>
          </button>
        </section>

        <section aria-label="Your progress" className="mb-6">
          <StatsStrip stats={stats} counts={counts} />
        </section>

        {/* Action Menu Groups */}
        <div className="space-y-5">
          {/* General Section */}
          <div>
            <h3 className="px-3 text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">Quick actions</h3>
            <div className="mb-5 grid grid-cols-2 gap-2">
              {[
                { to: "/notifications", Icon: Bell, label: "Notifications", sub: "Push, Telegram, sound", tone: "st-tile-lime" },
                { to: "/import", Icon: Upload, label: "Import", sub: "Date sheet or CSV", tone: "st-tile-lav" },
                { to: "/report", Icon: Download, label: "Report (PDF)", sub: "Week, month, year", tone: "st-tile-lav" },
                { to: "/help/reminders", Icon: HelpCircle, label: "Did not ring?", sub: "Fix your phone", tone: "st-tile-lime" },
              ].map(({ to, Icon, label, sub, tone }) => (
                <Link key={to} to={to} className={`flex min-w-0 flex-col gap-2.5 rounded-[1.25rem] ${tone} p-3 transition active:scale-[.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500`}>
                  <span className="st-round st-round-white h-8 w-8" aria-hidden="true"><Icon size={16} strokeWidth={2} /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold text-slate-900">{label}</span>
                    <span className="block truncate text-[11.5px] font-medium text-slate-600">{sub}</span>
                  </span>
                </Link>
              ))}
            </div>
            <h3 className="px-3 text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">General</h3>
            <div className="bg-white border-[1.5px] border-slate-900 rounded-[24px] overflow-hidden shadow-[4px_4px_0_0_#14161f]">
              {userInfo?.is_admin && <MenuItem icon={Shield} label="Admin" subLabel="Delivery and browser errors" to="/admin" />}
              <MenuItem icon={Newspaper} label="Updates" to="/updates" badge={unreadUpdatesCount} />
              <MenuItem icon={HelpCircle} label="FAQs" to="/faqs" />
              <MenuItem icon={Shield} label="Legal & Privacy" to="/terms" />
              <MenuItem icon={Info} label="About App" to="/about" />
            </div>
          </div>

          <FriendsCard myName={userInfo?.username} />

          {/* Install on the Home screen (iPhone, Android, desktop) + Android APK */}
          <InstallAppCard />

          {/* Appearance: dark mode + Minimalism theme toggles */}
          <div>
            <h3 className="px-3 text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">Language</h3>
            <div className="bg-white border border-gray-100 rounded-[24px] p-4 shadow-[0_4px_20px_rgb(0,0,0,0.03)]"><LanguageSwitcher /></div>
          </div>
          <AppearanceSettings />

          {/* Quick add: what it learned from the person's own category choices (stored on this device only) */}
          <div>
            <h3 className="px-3 text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">Quick add</h3>
            <div className="bg-white border-[1.5px] border-slate-900 rounded-[24px] p-4 shadow-[4px_4px_0_0_#14161f] flex items-center justify-between gap-4">
              <div className="text-left">
                <p className="font-medium text-gray-900">Forget what quick add learned</p>
                <p className="text-xs text-gray-500 mt-0.5">It learns your categories, usual times and short forms (like DBMS), kept encrypted with your account. Forgetting clears them on every device. Your reminders stay as they are.</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await forgetLearning();
                  notify.success("Quick add has forgotten what it learned.");
                }}
                className="shrink-0 rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Forget
              </button>
            </div>
          </div>

          {/* Account Section */}
          <div>
            <h3 className="px-3 text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">Account</h3>
            <div className="bg-white border-[1.5px] border-slate-900 rounded-[24px] overflow-hidden shadow-[4px_4px_0_0_#14161f]">
              
              {/* Logout Toggle */}
              {!showLogoutConfirm ? (
                <MenuItem icon={LogOut} label="Log Out" onClick={() => setShowLogoutConfirm(true)} />
              ) : (
                <div className="p-6 bg-gray-50/50 border-b border-gray-100">
                  <h3 className="font-bold text-gray-900 text-sm mb-3">Log out of your account?</h3>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setShowLogoutConfirm(false)}
                      className="flex-1 py-3 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-50 transition-colors shadow-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex-1 py-3 bg-gray-900 text-white rounded-xl text-sm font-semibold hover:bg-black transition-colors shadow-sm"
                    >
                      Yes, Log Out
                    </button>
                  </div>
                </div>
              )}

              {/* Delete Account Toggle */}
              {!showDeleteConfirm ? (
                <MenuItem
                  icon={Trash2}
                  label="Delete Account"
                  danger
                  onClick={() => setShowDeleteConfirm(true)}
                  rightElement={
                    <span className="text-[11px] font-bold text-red-500 bg-red-50 px-2.5 py-0.5 rounded-md">
                      Danger
                    </span>
                  }
                />
              ) : (
                <div className="p-6 bg-red-50/50 border-t border-red-100">
                  <div className="flex items-start gap-3 mb-5">
                    <AlertTriangle className="text-red-500 shrink-0 mt-0.5" size={20} />
                    <div>
                      <h3 className="font-bold text-red-700 text-sm">Are you absolutely sure?</h3>
                      <p className="text-xs text-red-600 font-medium mt-0.5">
                        This permanently deletes your account, reminders and profile picture. It cannot be undone.
                      </p>
                    </div>
                  </div>
                  <label htmlFor="delete-confirm" className="block text-xs font-semibold text-red-700 mb-1.5">
                    Type DELETE to confirm
                  </label>
                  <input
                    id="delete-confirm"
                    type="text"
                    value={deleteText}
                    onChange={(e) => setDeleteText(e.target.value)}
                    autoComplete="off"
                    placeholder="DELETE"
                    className="w-full mb-4 px-3 py-2.5 rounded-xl border border-red-200 bg-white text-gray-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                  />
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setShowDeleteConfirm(false);
                        setDeleteText("");
                      }}
                      className="flex-1 py-3 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-50 transition-colors shadow-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteAccount}
                      disabled={deleteLoading || deleteText.trim().toUpperCase() !== "DELETE"}
                      className="flex-1 py-3 bg-red-600 text-white rounded-xl text-sm font-semibold flex justify-center items-center hover:bg-red-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {deleteLoading ? <Loader2 size={16} className="animate-spin" /> : "Delete My Data"}
                    </button>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      {/* Avatar Selector Modal */}
      <AvatarPickerModal
        isOpen={showAvatarModal}
        onClose={() => setShowAvatarModal(false)}
        onUploadClick={() => fileInputRef.current?.click()}
        onSelectIllustration={handleIllustrationSelect}
      />
    </AppPage>
  );
}