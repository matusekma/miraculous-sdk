import { useEffect } from 'react'
import { useOS } from '../store/os'

export function NotificationCenter() {
  const open = useOS((s) => s.notificationCenterOpen)
  const notifications = useOS((s) => s.notifications)
  const unreadNotifications = notifications.some((notification) => !notification.read)
  const { clearNotifications, dismissNotification, openNotification, setNotificationCenterOpen } = useOS.getState()
  useEffect(() => {
    if (!open) return
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setNotificationCenterOpen(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [open, setNotificationCenterOpen])
  if (!open) return null
  return <aside id="notification-center" className={`notification-center ${unreadNotifications ? 'is-unread' : ''}`} aria-label="Notification Center" role="region">
    <header className="notification-center__head"><div><h2>Notification Center</h2><p>{notifications.length ? `${notifications.length} saved alert${notifications.length === 1 ? '' : 's'}` : 'No saved alerts'}</p></div><button className="icon-btn" aria-label="Close Notification Center" onClick={() => setNotificationCenterOpen(false)}>✕</button></header>
    {notifications.length ? <><ol className="notification-center__list">{[...notifications].reverse().map((notification) => <li key={notification.id} className={notification.read ? '' : 'is-unread'}><button className="notification-center__open" onClick={() => openNotification(notification.id)}><span className="notification-center__icon">{notification.icon}</span><span><b>{notification.title}</b>{notification.body && <small>{notification.body}</small>}</span></button><button className="notification-center__dismiss" aria-label={`Dismiss ${notification.title}`} onClick={() => dismissNotification(notification.id)}>✕</button></li>)}</ol><button className="btn btn--ghost" onClick={clearNotifications}>Clear saved alerts</button></> : <p className="notification-center__empty">New delivery incidents stay here until you open or dismiss them.</p>}
  </aside>
}
