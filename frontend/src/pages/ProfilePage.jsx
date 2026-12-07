import { LogOut, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import NotificationBell from "@/components/NotificationBell";
import UserEventSwitcher from "@/components/UserEventSwitcher";
import useAuth from "@/hooks/useAuth";
import { getDashboardPath } from "@/lib/auth";
import { getRoleNavigation } from "@/lib/roleNavigation";
import { apiRequest } from "@/lib/api";

const getProfileImageUrl = (profileImage) =>
  typeof profileImage === "string" ? profileImage : profileImage?.url || "";

const formatJoinedDate = (date) => {
  if (!date || Number.isNaN(new Date(date).getTime())) return "-";
  return new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(
    new Date(date),
  );
};

function ProfilePage() {
  const { user, token, logout, updateUserProfile } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [name, setName] = useState(user.name || "");
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(
    getProfileImageUrl(user.profileImage),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const profileImageUrl = getProfileImageUrl(user.profileImage);

  useEffect(() => {
    if (!selectedPhoto) {
      setPhotoPreview(profileImageUrl);
      return undefined;
    }

    const previewUrl = URL.createObjectURL(selectedPhoto);
    setPhotoPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [profileImageUrl, selectedPhoto]);

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const formData = new FormData();
    formData.append("name", name.trim());
    if (selectedPhoto) formData.append("profileImage", selectedPhoto);

    setSaving(true);
    try {
      const data = await apiRequest("/auth/profile", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      updateUserProfile(data.user);
      setName(data.user.name);
      setSelectedPhoto(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSuccess("Profile updated.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  const hasChanges =
    name.trim() !== user.name || Boolean(selectedPhoto);
  const headerControls = () => (
    <div className="grid w-full gap-2 xl:flex xl:w-auto xl:items-center">
      {user.role === "user" && <UserEventSwitcher />}
      {["user", "committee", "admin", "checkin_staff"].includes(user.role) && (
        <div className="flex justify-end">
          <NotificationBell />
        </div>
      )}
    </div>
  );

  return (
    <AppLayout
      headerProps={{
        brandTo: getDashboardPath(user.role),
        links: getRoleNavigation(user.role),
        roleLabel: `${user.role} account`,
        controls: headerControls,
      }}
    >
      <section className="app-container py-8 sm:py-10">
        <div className="mx-auto max-w-3xl">
          <div className="mb-6">
            <p className="text-sm font-semibold text-slate-500">
              Account settings
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">
              My profile
            </h1>
          </div>

          <form
            onSubmit={handleSave}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
          >
            <div className="flex flex-col gap-8 sm:flex-row">
              <div className="flex shrink-0 flex-col items-center gap-3 sm:w-40">
                <div className="grid size-28 place-items-center overflow-hidden rounded-full bg-brand-50 text-3xl font-bold text-brand-700 ring-1 ring-slate-200">
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt={`${user.name}'s profile`}
                      className="size-full object-cover"
                    />
                  ) : (
                    <UserRound className="size-12" />
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) =>
                    setSelectedPhoto(event.target.files?.[0] || null)
                  }
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-sm font-semibold text-brand-700 hover:text-brand-800"
                >
                  Change photo
                </button>
                {selectedPhoto && (
                  <p className="max-w-36 truncate text-xs text-slate-500">
                    Preview: {selectedPhoto.name}
                  </p>
                )}
              </div>

              <div className="grid min-w-0 flex-1 gap-5 sm:grid-cols-2">
                <label className="sm:col-span-2">
                  <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Name
                  </span>
                  <input
                    required
                    maxLength={80}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="h-11 w-full rounded-xl border border-[#E5E7EB] px-3 text-sm text-[#111827] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                  />
                </label>
                <ReadOnlyField label="Email" value={user.email} />
                <ReadOnlyField label="User ID" value={user.userCode || "-"} mono />
                <ReadOnlyField
                  label="Role"
                  value={user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                />
                <ReadOnlyField
                  label="Joined"
                  value={formatJoinedDate(user.createdAt)}
                />
              </div>
            </div>

            {error && (
              <p className="mt-6 text-sm text-red-600" role="alert">
                {error}
              </p>
            )}
            {success && (
              <p className="mt-6 text-sm text-emerald-700" role="status">
                {success}
              </p>
            )}

            <div className="mt-8 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="size-4" />
                Logout
              </button>
              <button
                type="submit"
                disabled={
                  saving ||
                  !name.trim() ||
                  name.trim().length > 80 ||
                  !hasChanges
                }
                className="h-10 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      </section>
    </AppLayout>
  );
}

function ReadOnlyField({ label, value, mono = false }) {
  return (
    <label>
      <span className="mb-1.5 block text-sm font-semibold text-slate-700">
        {label}
      </span>
      <input
        readOnly
        value={value || ""}
        className={`h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-600 ${
          mono ? "font-mono" : ""
        }`}
      />
    </label>
  );
}

export default ProfilePage;
