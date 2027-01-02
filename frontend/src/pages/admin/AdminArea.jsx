import { Route, Routes } from 'react-router-dom'
import AdminShell from './AdminShell'
import { AdminAudit, AdminOutbox, AdminReports, AdminToday, AdminTrip, AdminTrips, AdminUser, AdminUsers, AdminVerification, AdminVerifications } from './AdminPages'
import { AdminDisputes, AdminPayments } from './AdminMoney'
import { AdminAnalytics, AdminStaff, AdminSupport, AdminTicket } from './AdminTeam'
import AdminLanguages from './AdminLanguages'
import AdminLaunch from './AdminLaunch'
import AdminSettings from './AdminSettings'
import Security from '../me/Security'
import NotFound from '../NotFound'

// The admin console: its own layout, no public navbar or footer
export default function AdminArea() {
  return (
    <AdminShell>
      <Routes>
        <Route index element={<AdminToday />} />
        <Route path="verifications" element={<AdminVerifications />} />
        <Route path="verifications/:id" element={<AdminVerification />} />
        <Route path="trips" element={<AdminTrips />} />
        <Route path="trips/:code" element={<AdminTrip />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="users/:id" element={<AdminUser />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="disputes" element={<AdminDisputes />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="support" element={<AdminSupport />} />
        <Route path="support/:id" element={<AdminTicket />} />
        <Route path="staff" element={<AdminStaff />} />
        <Route path="numbers" element={<AdminAnalytics />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="languages" element={<AdminLanguages />} />
        <Route path="launch" element={<AdminLaunch />} />
        <Route path="security" element={<Security />} />
        <Route path="audit" element={<AdminAudit />} />
        <Route path="outbox" element={<AdminOutbox />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AdminShell>
  )
}
