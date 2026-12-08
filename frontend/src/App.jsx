import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout, GuestOnly, RequireAuth } from './components/layout/AppLayout.jsx';

const Landing = lazy(() => import('./pages/Landing.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const Browse = lazy(() => import('./pages/Browse.jsx'));
const ListingDetail = lazy(() => import('./pages/ListingDetail.jsx'));
const Overview = lazy(() => import('./pages/Overview.jsx'));
const MyListings = lazy(() => import('./pages/MyListings.jsx'));
const ListingEditor = lazy(() => import('./pages/ListingEditor.jsx'));
const Requests = lazy(() => import('./pages/Requests.jsx'));
const RequestDetail = lazy(() => import('./pages/RequestDetail.jsx'));
const Account = lazy(() => import('./pages/Account.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<GuestOnly><Landing /></GuestOnly>} />
        <Route path="login" element={<GuestOnly><Login /></GuestOnly>} />
        <Route path="register" element={<GuestOnly><Register /></GuestOnly>} />
        <Route path="browse" element={<Browse />} />
        <Route path="food/:id" element={<ListingDetail />} />

        <Route element={<RequireAuth />}>
          <Route path="overview" element={<Overview />} />
          <Route path="requests" element={<Requests />} />
          <Route path="requests/:id" element={<RequestDetail />} />
          <Route path="account" element={<Account />} />
        </Route>

        <Route element={<RequireAuth role="donor" />}>
          <Route path="listings" element={<MyListings />} />
          <Route path="listings/new" element={<ListingEditor />} />
          <Route path="listings/:id/edit" element={<ListingEditor />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
