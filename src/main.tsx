import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import App from './App'
import AdminLayout from './admin/AdminLayout'
import SiteContentPage from './admin/SiteContentPage'
import FrequentlyAskedQuestionsPage from './admin/FrequentlyAskedQuestionsPage'
import TicketsPage from './admin/TicketsPage'
import TicketErrorsPage from './admin/TicketErrorsPage'
import TourContentsPage from './admin/TourContentsPage'
import UsersPage from './admin/UsersPage'
import { AuthProvider } from './auth/AuthContext'
import ProtectedAdminRoute, { PanelHomeRedirect } from './auth/ProtectedAdminRoute'
import ProtectedAccountRoute from './auth/ProtectedAccountRoute'
import LoginPage from './pages/LoginPage'
import ContactPage from './pages/ContactPage'
import FaqPage from './pages/FaqPage'
import KvkkPage from './pages/KvkkPage'
import TourPage from './pages/TourPage'
import TourPagesPage from './admin/TourPagesPage'
import FloatingSupport from './components/FloatingSupport'
import ScrollToTop from './components/ScrollToTop'
import './styles.css'

// This entry point mounts the application; the admin-only screen is intentionally loaded on demand.
// eslint-disable-next-line react-refresh/only-export-components
const FeedbackPage = lazy(() => import('./admin/FeedbackPage'))
// eslint-disable-next-line react-refresh/only-export-components
const AnnouncementsPage = lazy(() => import('./admin/AnnouncementsPage'))
// eslint-disable-next-line react-refresh/only-export-components
const ContactContentPage = lazy(() => import('./admin/ContactContentPage'))
// eslint-disable-next-line react-refresh/only-export-components
const ContentPagesAdminPage = lazy(() => import('./admin/ContentPagesAdminPage'))
// eslint-disable-next-line react-refresh/only-export-components
const AccountPage = lazy(() => import('./pages/AccountPage'))
// eslint-disable-next-line react-refresh/only-export-components
const ContractPage = lazy(() => import('./pages/ContractPage'))
// eslint-disable-next-line react-refresh/only-export-components
const BlogListPage = lazy(() => import('./pages/BlogPages').then(module => ({ default: module.BlogListPage })))
// eslint-disable-next-line react-refresh/only-export-components
const BlogPostPage = lazy(() => import('./pages/BlogPages').then(module => ({ default: module.BlogPostPage })))
// eslint-disable-next-line react-refresh/only-export-components
const StandalonePage = lazy(() => import('./pages/BlogPages').then(module => ({ default: module.StandalonePage })))
// eslint-disable-next-line react-refresh/only-export-components
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))
const pageFallback = <div className="site-content-loading"><span className="button-spinner" /></div>

// Pages prerendered at build time (scripts/prerender.mjs) carry static markup for crawlers that do not run
// JavaScript; index.html keeps it hidden while the bundle loads, and the app always renders from scratch.
const container = document.getElementById('root')!
if (container.hasAttribute('data-prerendered')) {
  container.replaceChildren()
  container.removeAttribute('data-prerendered')
}

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/turlar/:categorySlug" element={<TourPage />} />
          <Route path="/tur/:tourId" element={<TourPage />} />
          {/* English address of a tour detail page that has one. */}
          <Route path="/en/tour/:tourId" element={<TourPage english />} />
          <Route path="/login" element={<LoginPage key="login" />} />
          <Route path="/sifremi-unuttum" element={<LoginPage key="forgot" initialMode="forgot" />} />
          <Route path="/sifre-sifirla" element={<LoginPage key="reset" initialMode="reset" />} />
          <Route element={<ProtectedAccountRoute />}><Route path="/hesabim" element={<Suspense fallback={<div className="site-content-loading"><span className="button-spinner" /></div>}><AccountPage /></Suspense>} /><Route path="/account" element={<Suspense fallback={<div className="site-content-loading"><span className="button-spinner" /></div>}><AccountPage /></Suspense>} /></Route>
          <Route path="/iletisim" element={<ContactPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/sikca-sorulan-sorular" element={<FaqPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/kvkk-aydinlatma-metni" element={<KvkkPage />} />
          <Route path="/kvkk" element={<KvkkPage />} />
          <Route path="/mesafeli-satis-sozlesmesi" element={<Suspense fallback={<div className="site-content-loading"><span className="button-spinner" /></div>}><ContractPage /></Suspense>} />
          <Route path="/distance-sales-agreement" element={<Suspense fallback={<div className="site-content-loading"><span className="button-spinner" /></div>}><ContractPage /></Suspense>} />
          <Route element={<ProtectedAdminRoute />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<PanelHomeRedirect />} />
              <Route path="tickets" element={<TicketsPage />} />
              <Route path="ticket-errors" element={<TicketErrorsPage />} />
              <Route path="tour-contents" element={<TourContentsPage />} />
              <Route path="tour-pages" element={<TourPagesPage />} />
              <Route path="site-content" element={<SiteContentPage />} />
              <Route path="contact-page" element={<Suspense fallback={pageFallback}><ContactContentPage /></Suspense>} />
              <Route path="announcements" element={<Suspense fallback={<div className="site-content-loading"><span className="button-spinner" /></div>}><AnnouncementsPage /></Suspense>} />
              <Route path="blog" element={<Suspense fallback={pageFallback}><ContentPagesAdminPage key="blog" kind="blog" /></Suspense>} />
              <Route path="pages" element={<Suspense fallback={pageFallback}><ContentPagesAdminPage key="page" kind="page" /></Suspense>} />
              <Route path="faqs" element={<FrequentlyAskedQuestionsPage />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="feedback" element={<Suspense fallback={<div className="site-content-loading"><span className="button-spinner" /></div>}><FeedbackPage /></Suspense>} />
            </Route>
          </Route>
          <Route path="/blog" element={<Suspense fallback={pageFallback}><BlogListPage /></Suspense>} />
          <Route path="/blog/:slug" element={<Suspense fallback={pageFallback}><BlogPostPage /></Suspense>} />
          <Route path="/en/blog" element={<Suspense fallback={pageFallback}><BlogListPage /></Suspense>} />
          <Route path="/en/blog/:slug" element={<Suspense fallback={pageFallback}><BlogPostPage /></Suspense>} />
          {/* Standalone pages created in the admin; fixed routes above always win over these. */}
          <Route path="/en/:slug" element={<Suspense fallback={pageFallback}><StandalonePage /></Suspense>} />
          <Route path="/:slug" element={<Suspense fallback={pageFallback}><StandalonePage /></Suspense>} />
          <Route path="*" element={<Suspense fallback={pageFallback}><NotFoundPage /></Suspense>} />
        </Routes>
        <FloatingSupport />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
