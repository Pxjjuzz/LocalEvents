import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { AdminUsersResponse } from "../../lib/types";
import { ErrorPanel, LoadingPanel, SectionHeading } from "../../components/ui";
import { formatDate } from "../../lib/format";

export function AdminUsersPage() {
  const users = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => api<AdminUsersResponse>("/api/admin/users"),
  });

  return (
    <div className="grid gap-6">
      <SectionHeading
        label="Accounts"
        title="People with a local account"
        action={<span className="text-sm text-muted">{users.data ? `${users.data.total} accounts` : "Loading"}</span>}
      />
      <p className="text-sm text-muted">
        Roles are changed from the command line, not this page. The admin bootstrap script can
        promote an existing account.
      </p>

      {users.isLoading ? <LoadingPanel label="Loading accounts" rows={4} /> : null}
      {users.isError ? <ErrorPanel message="Accounts could not be loaded." onRetry={() => void users.refetch()} /> : null}

      {users.data ? (
        <div className="overflow-x-auto rounded border border-line">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-surface-2/60 text-xs uppercase tracking-[0.08em] text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">#</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Account</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Role</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Joined</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Saved</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Bookings</th>
              </tr>
            </thead>
            <tbody>
              {users.data.items.map((user) => (
                <tr key={user.id} className="border-t border-line-soft">
                  <td className="px-4 py-3 text-muted">{user.id}</td>
                  <td className="px-4 py-3">
                    <span className="block font-medium text-ink">{user.displayName}</span>
                    <span className="block text-xs text-muted">
                      @{user.username} · {user.email}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-sm px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.08em] ${
                        user.role === "admin" ? "bg-accent/20 text-ink" : "bg-surface-2 text-muted"
                      }`}
                    >
                      {user.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted">{formatDate(user.createdAt.slice(0, 10))}</td>
                  <td className="px-4 py-3 text-ink">{user.savedCount}</td>
                  <td className="px-4 py-3 text-ink">{user.bookingCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
