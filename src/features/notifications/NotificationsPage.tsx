import { Bell, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTradingStore } from '@/stores/useTradingStore';

export function NotificationsPage() {
  const { account, markNotificationRead, markAllNotificationsRead } = useTradingStore();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Notifications &amp; Activity</h1>
          <p className="text-xs text-muted mt-0.5">
            Persistent alerts for order submissions, executions, partial fills, rejections, and cancellations.
          </p>
        </div>
        <button
          type="button"
          onClick={markAllNotificationsRead}
          className="inline-flex items-center gap-1.5 rounded border border-subtle px-3 py-1.5 text-xs font-medium hover:border-blue-500"
        >
          <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Mark All Read
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 surface-card p-4 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Bell className="h-4 w-4 text-blue-500" aria-hidden="true" />
            Notification Inbox ({account.notifications.length})
          </h2>
          {account.notifications.length === 0 ? (
            <p className="text-xs text-muted py-6 text-center">No notifications yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] text-xs">
              {account.notifications.map((n) => (
                <li
                  key={n.id}
                  className={`py-3 flex items-start justify-between gap-3 ${
                    n.read ? 'opacity-75' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {!n.read && <span className="h-2 w-2 rounded-full bg-blue-500" aria-label="Unread" />}
                      <span className="font-semibold">{n.title}</span>
                      <span className="text-[10px] rounded border border-subtle px-1.5 py-0.5 text-muted">
                        {n.type}
                      </span>
                    </div>
                    <p className="text-muted">{n.message}</p>
                    <div className="text-[11px] text-muted">
                      {new Date(n.createdAt).toLocaleString()}
                      {n.orderId && (
                        <>
                          {' · '}
                          <Link to="/orders" className="text-blue-500 hover:underline">
                            View Order
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="text-[11px] text-blue-500 hover:underline shrink-0"
                    >
                      Mark read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-5 surface-card p-4 space-y-3">
          <h2 className="text-sm font-semibold">Activity Timeline</h2>
          <ol className="space-y-2.5 text-xs border-l border-subtle ml-2 pl-4">
            {account.activities.slice(0, 20).map((act) => (
              <li key={act.id}>
                <div className="font-medium">{act.summary}</div>
                {act.detail && <div className="text-[11px] text-muted">{act.detail}</div>}
                <div className="text-[10px] text-muted">
                  {act.category} · {new Date(act.timestamp).toLocaleTimeString()}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
