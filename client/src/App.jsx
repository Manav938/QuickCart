import { Navigate, Route, Routes } from 'react-router-dom';
import { AccountLayout } from './components/AccountLayout.jsx';
import { AdminLayout } from './components/AdminLayout.jsx';
import { DeliveryLayout } from './components/DeliveryLayout.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { StoreLayout } from './components/StoreLayout.jsx';
import Account from './pages/Account.jsx';
import AccountAddresses from './pages/AccountAddresses.jsx';
import AccountProfile from './pages/AccountProfile.jsx';
import Cart from './pages/Cart.jsx';
import Category from './pages/Category.jsx';
import Checkout from './pages/Checkout.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import Home from './pages/Home.jsx';
import Lists from './pages/Lists.jsx';
import Login from './pages/Login.jsx';
import NotFound from './pages/NotFound.jsx';
import Orders from './pages/Orders.jsx';
import OrderSuccess from './pages/OrderSuccess.jsx';
import OrderTracking from './pages/OrderTracking.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import Register from './pages/Register.jsx';
import Shop from './pages/Shop.jsx';
import SmartBasket from './pages/SmartBasket.jsx';
import Wishlist from './pages/Wishlist.jsx';
import AdminAnalytics from './pages/admin/AdminAnalytics.jsx';
import AdminCategories from './pages/admin/AdminCategories.jsx';
import AdminCoupons from './pages/admin/AdminCoupons.jsx';
import AdminCustomers from './pages/admin/AdminCustomers.jsx';
import AdminDelivery from './pages/admin/AdminDelivery.jsx';
import AdminInventory from './pages/admin/AdminInventory.jsx';
import AdminNotifications from './pages/admin/AdminNotifications.jsx';
import AdminOrders from './pages/admin/AdminOrders.jsx';
import AdminOverview from './pages/admin/AdminOverview.jsx';
import AdminProducts from './pages/admin/AdminProducts.jsx';
import AdminProfile from './pages/admin/AdminProfile.jsx';
import AdminReviews from './pages/admin/AdminReviews.jsx';
import AdminSettings from './pages/admin/AdminSettings.jsx';
import DeliveryDashboard from './pages/delivery/DeliveryDashboard.jsx';
import DeliveryEarnings from './pages/delivery/DeliveryEarnings.jsx';
import DeliveryNotifications from './pages/delivery/DeliveryNotifications.jsx';
import DeliveryOrderDetail from './pages/delivery/DeliveryOrderDetail.jsx';
import DeliveryOrders from './pages/delivery/DeliveryOrders.jsx';
import DeliveryProfile from './pages/delivery/DeliveryProfile.jsx';
import DeliverySettings from './pages/delivery/DeliverySettings.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<StoreLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/category/:slug" element={<Category />} />
        <Route path="/product/:id" element={<ProductDetail />} />
        <Route path="/smart-basket" element={<SmartBasket />} />
        <Route path="/cart" element={<Cart />} />

        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        <Route
          path="/lists"
          element={
            <ProtectedRoute>
              <Lists />
            </ProtectedRoute>
          }
        />
        <Route
          path="/wishlist"
          element={
            <ProtectedRoute>
              <Wishlist />
            </ProtectedRoute>
          }
        />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute>
              <Checkout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/order-success/:id"
          element={
            <ProtectedRoute>
              <OrderSuccess />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders/:id"
          element={
            <ProtectedRoute>
              <OrderTracking />
            </ProtectedRoute>
          }
        />

        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <AccountLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Account />} />
          <Route path="orders" element={<Orders />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="lists" element={<Lists />} />
          <Route path="addresses" element={<AccountAddresses />} />
          <Route path="profile" element={<AccountProfile />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute admin>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="inventory" element={<AdminInventory />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="customers" element={<AdminCustomers />} />
        <Route path="delivery" element={<AdminDelivery />} />
        <Route path="coupons" element={<AdminCoupons />} />
        <Route path="reviews" element={<AdminReviews />} />
        <Route path="analytics" element={<AdminAnalytics />} />
        <Route path="notifications" element={<AdminNotifications />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="profile" element={<AdminProfile />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>

      <Route
        path="/delivery"
        element={
          <ProtectedRoute delivery>
            <DeliveryLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DeliveryDashboard />} />
        <Route path="available" element={<DeliveryOrders scope="available" />} />
        <Route path="orders" element={<DeliveryOrders scope="assigned" />} />
        <Route path="active" element={<DeliveryOrders scope="active" />} />
        <Route path="completed" element={<DeliveryOrders scope="completed" />} />
        <Route path="history" element={<DeliveryOrders scope="history" />} />
        <Route path="orders/:id" element={<DeliveryOrderDetail />} />
        <Route path="earnings" element={<DeliveryEarnings />} />
        <Route path="notifications" element={<DeliveryNotifications />} />
        <Route path="profile" element={<DeliveryProfile />} />
        <Route path="settings" element={<DeliverySettings />} />
        <Route path="*" element={<Navigate to="/delivery" replace />} />
      </Route>
    </Routes>
  );
}
