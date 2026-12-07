import { useEffect, useMemo, useState } from "react";
import { Search, Trash2, Upload, UserPlus, X } from "lucide-react";
import FormAlert from "@/components/FormAlert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/api";

const emptyGuestForm = { name: "", email: "", phone: "" };

function GuestManagementDialog({ event, token, onClose }) {
  const [guests, setGuests] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [guestForm, setGuestForm] = useState(emptyGuestForm);
  const [csvFile, setCsvFile] = useState(null);
  const [uploadResult, setUploadResult] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [fileInputKey, setFileInputKey] = useState(0);
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token],
  );

  useEffect(() => {
    let cancelled = false;
    const loadGuests = async () => {
      setLoading(true);
      setError("");
      try {
        const query = search.trim()
          ? `?search=${encodeURIComponent(search.trim())}`
          : "";
        const data = await apiRequest(
          `/admin/events/${event._id}/guests${query}`,
          { headers },
        );
        if (!cancelled) {
          setGuests(data.guests);
          setTotal(data.total);
        }
      } catch (requestError) {
        if (!cancelled) setError(requestError.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadGuests();
    return () => {
      cancelled = true;
    };
  }, [event._id, headers, refreshKey, search]);

  const uploadCsv = async (submitEvent) => {
    submitEvent.preventDefault();
    if (!csvFile) {
      setError("Choose a CSV file to upload.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    setUploadResult(null);
    const body = new FormData();
    body.append("file", csvFile);
    try {
      const result = await apiRequest(
        `/admin/events/${event._id}/guest-list/upload`,
        { method: "POST", headers, body },
      );
      setUploadResult(result);
      setNotice("");
      setCsvFile(null);
      setFileInputKey((current) => current + 1);
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const addGuest = async (submitEvent) => {
    submitEvent.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/events/${event._id}/guests`, {
        method: "POST",
        headers,
        body: JSON.stringify(guestForm),
      });
      setGuestForm(emptyGuestForm);
      setNotice("Guest added.");
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteGuest = async (guest) => {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/events/${event._id}/guests/${guest._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotice(`${guest.name} was removed.`);
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] grid items-end bg-slate-950/60 sm:place-items-center sm:p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="guest-management-title"
        className="app-modal-panel flex max-h-[100dvh] w-full flex-col overflow-hidden rounded-t-2xl sm:max-h-[92vh] sm:max-w-4xl sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-brand-600">
              Private event guest list
            </p>
            <h2
              id="guest-management-title"
              className="mt-1 text-xl font-bold text-slate-950"
            >
              Manage guests
            </h2>
            <p className="mt-1 text-sm text-slate-500">{event.name}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close guest management"
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </header>

        <div className="overflow-y-auto px-5 py-5 sm:px-7">
          {(error || notice || uploadResult) && (
            <div className="mb-5 space-y-3">
              {error && <FormAlert>{error}</FormAlert>}
              {notice && <FormAlert type="success">{notice}</FormAlert>}
              {uploadResult && (
                <FormAlert type="success">
                  Upload complete: {uploadResult.inserted} inserted,{" "}
                  {uploadResult.duplicatesSkipped} duplicates skipped,{" "}
                  {uploadResult.invalidRows} invalid rows.
                </FormAlert>
              )}
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <form
              onSubmit={uploadCsv}
              className="rounded-xl border border-slate-200 p-4"
            >
              <h3 className="font-bold text-slate-900">Upload CSV</h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                CSV columns: name, email, phone.
              </p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <Input
                  key={fileInputKey}
                  type="file"
                  accept=".csv,text/csv"
                  aria-label="Guest list CSV file"
                  className="h-auto min-h-11 py-2"
                  onChange={(inputEvent) =>
                    setCsvFile(inputEvent.target.files?.[0] || null)
                  }
                />
                <Button type="submit" disabled={saving || !csvFile}>
                  <Upload className="size-4" />
                  Upload
                </Button>
              </div>
            </form>

            <form
              onSubmit={addGuest}
              className="rounded-xl border border-slate-200 p-4"
            >
              <h3 className="font-bold text-slate-900">Add a guest</h3>
              <div className="mt-3 grid gap-3">
                <Input
                  required
                  maxLength={120}
                  placeholder="Name"
                  value={guestForm.name}
                  onChange={(inputEvent) =>
                    setGuestForm((current) => ({
                      ...current,
                      name: inputEvent.target.value,
                    }))
                  }
                />
                <Input
                  required
                  type="email"
                  placeholder="Email"
                  value={guestForm.email}
                  onChange={(inputEvent) =>
                    setGuestForm((current) => ({
                      ...current,
                      email: inputEvent.target.value,
                    }))
                  }
                />
                <div className="flex gap-3">
                  <Input
                    type="tel"
                    placeholder="Phone (optional)"
                    value={guestForm.phone}
                    onChange={(inputEvent) =>
                      setGuestForm((current) => ({
                        ...current,
                        phone: inputEvent.target.value,
                      }))
                    }
                  />
                  <Button type="submit" disabled={saving}>
                    <UserPlus className="size-4" />
                    Add
                  </Button>
                </div>
              </div>
            </form>
          </div>

          <div className="mt-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-bold text-slate-900">Guest list</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {total} {total === 1 ? "guest" : "guests"}
                </p>
              </div>
              <div className="relative w-full sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-3 size-4 text-slate-400" />
                <Input
                  type="search"
                  aria-label="Search guests"
                  placeholder="Search name, email, or phone"
                  className="h-10 pl-9"
                  value={search}
                  onChange={(inputEvent) => setSearch(inputEvent.target.value)}
                />
              </div>
            </div>

            <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
              {loading ? (
                <p className="p-5 text-sm text-slate-500">Loading guests...</p>
              ) : guests.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">
                  {search ? "No guests match this search." : "No guests added yet."}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {guests.map((guest) => (
                    <li
                      key={guest._id}
                      className="flex items-center justify-between gap-3 p-4"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {guest.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {guest.email}
                          {guest.phone ? ` · ${guest.phone}` : ""}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${guest.name}`}
                        className="shrink-0 text-red-600"
                        onClick={() => deleteGuest(guest)}
                      >
                        <Trash2 className="size-4" />
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default GuestManagementDialog;
