import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Users,
  Search,
  RefreshCw,
  Mail,
  Phone,
  MapPin,
  ShoppingBag,
  IndianRupee,
  Copy,
  Eye,
  X,
  UserCheck,
  Clock,
  Sparkles,
  Package
} from 'lucide-react';
import { getAdminUsersDirectory } from '../../services/userService';
import { ORDER_STATUSES } from '../../services/orderService';
import { formatINR } from '../../data/products';
import { useToast } from '../../context/ToastContext';

export default function UsersManagement({ onUsersLoaded }) {
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [accountFilter, setAccountFilter] = useState('all'); // 'all' | 'registered' | 'ordered' | 'pending'
  const [sortBy, setSortBy] = useState('spent_high'); // 'spent_high' | 'orders_high' | 'newest' | 'name_asc'
  const [selectedUser, setSelectedUser] = useState(null);

  const dialogRef = useRef(null);

  const fetchUsers = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const result = await getAdminUsersDirectory();
      setUsers(result.users);
      if (typeof onUsersLoaded === 'function') {
        onUsersLoaded(result.users.length);
      }
    } catch (err) {
      console.error('Error loading users directory:', err);
      showToast('Could not fetch users list', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  // Native <dialog> modal lifecycle & light-dismiss fallback for browsers without closedby
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (selectedUser && !dialog.open) {
      dialog.showModal();
    } else if (!selectedUser && dialog.open) {
      dialog.close();
    }
  }, [selectedUser]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      setSelectedUser(null);
    };
    dialog.addEventListener('close', handleClose);

    let cleanupPointer = null;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onPointerDown = (e) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupPointer = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (cleanupPointer) cleanupPointer();
    };
  }, []);

  const copyToClipboard = (text, label) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    showToast(`${label} copied to clipboard!`, 'info');
  };

  const filteredUsers = useMemo(() => {
    return users
      .filter((u) => {
        if (accountFilter === 'registered' && !u.isRegistered) return false;
        if (accountFilter === 'ordered' && u.orderCount === 0) return false;
        if (accountFilter === 'pending' && u.pendingAmount <= 0) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = u.fullName?.toLowerCase().includes(q);
          const matchEmail = u.email?.toLowerCase().includes(q);
          const matchPhone = u.phone?.toLowerCase().includes(q);
          const matchCity = u.city?.toLowerCase().includes(q);
          const matchState = u.state?.toLowerCase().includes(q);
          const matchPin = u.pincode?.toLowerCase().includes(q);
          return matchName || matchEmail || matchPhone || matchCity || matchState || matchPin;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'spent_high') return b.totalSpent - a.totalSpent;
        if (sortBy === 'orders_high') return b.orderCount - a.orderCount;
        if (sortBy === 'name_asc') return (a.fullName || '').localeCompare(b.fullName || '');
        if (sortBy === 'newest') {
          return new Date(b.joinedAt || 0) - new Date(a.joinedAt || 0);
        }
        return 0;
      });
  }, [users, accountFilter, searchQuery, sortBy]);

  const stats = useMemo(() => {
    const totalUsers = users.length;
    const registeredUsers = users.filter((u) => u.isRegistered).length;
    const orderingUsers = users.filter((u) => u.orderCount > 0).length;
    const totalSpendAll = users.reduce((sum, u) => sum + (u.totalSpent || 0), 0);
    return { totalUsers, registeredUsers, orderingUsers, totalSpendAll };
  }, [users]);

  const formatAddress = (u) => {
    return [u.address, u.city, u.state, u.pincode].filter(Boolean).join(', ');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-brand-rose font-semibold mb-1">
            <Users className="w-4 h-4" />
            <span>Patron Directory &amp; Spend Summary</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-brand-navy font-normal">
            Users &amp; Customers
          </h1>
          <p className="text-xs sm:text-sm text-brand-muted font-light mt-0.5">
            View registered boutique patrons, contact details, delivery addresses, and total amount spent.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchUsers()}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-brand-border hover:border-brand-navy text-xs font-semibold text-brand-navy rounded-xl shadow-2xs hover:shadow-xs transition-all self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-brand-rose' : 'text-brand-navy'}`} />
          <span>Refresh Users</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-border shadow-2xs">
          <div className="flex items-center justify-between text-brand-muted mb-2">
            <span className="text-xs uppercase tracking-wider font-semibold">Total Patrons</span>
            <Users className="w-4 h-4 text-brand-rose" />
          </div>
          <p className="font-serif text-2xl sm:text-3xl text-brand-navy">{stats.totalUsers}</p>
          <p className="text-[11px] text-brand-muted mt-1 font-light">
            Registered accounts &amp; buyers
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-border shadow-2xs">
          <div className="flex items-center justify-between text-brand-muted mb-2">
            <span className="text-xs uppercase tracking-wider font-semibold">Registered Accounts</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-serif text-2xl sm:text-3xl text-brand-navy">{stats.registeredUsers}</p>
          <p className="text-[11px] text-emerald-700 font-light mt-1">
            Signed-up storefront profiles
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-border shadow-2xs">
          <div className="flex items-center justify-between text-brand-muted mb-2">
            <span className="text-xs uppercase tracking-wider font-semibold">Ordering Customers</span>
            <ShoppingBag className="w-4 h-4 text-purple-600" />
          </div>
          <p className="font-serif text-2xl sm:text-3xl text-brand-navy">{stats.orderingUsers}</p>
          <p className="text-[11px] text-brand-muted font-light mt-1">
            Patrons with 1+ orders
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-border shadow-2xs">
          <div className="flex items-center justify-between text-brand-muted mb-2">
            <span className="text-xs uppercase tracking-wider font-semibold">Total Customer Spend</span>
            <Sparkles className="w-4 h-4 text-brand-champagne" />
          </div>
          <p className="font-serif text-2xl sm:text-3xl text-brand-navy">{formatINR(stats.totalSpendAll)}</p>
          <p className="text-[11px] text-emerald-700 font-medium mt-1">
            Confirmed &amp; paid orders
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-brand-border shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-brand-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, email, phone, city, pincode..."
              className="w-full pl-10 pr-4 py-2 bg-brand-ivory/40 border border-brand-border rounded-xl text-xs sm:text-sm text-brand-navy placeholder-brand-muted/60 focus:outline-none focus:border-brand-rose"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-brand-muted hover:text-brand-navy"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-brand-muted">Show:</span>
              <select
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-brand-ivory/50 border border-brand-border rounded-xl text-xs text-brand-navy focus:outline-none focus:border-brand-rose"
              >
                <option value="all">All Users ({users.length})</option>
                <option value="registered">Registered Accounts</option>
                <option value="ordered">With Orders</option>
                <option value="pending">Pending Payment</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-brand-muted">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-2.5 py-1.5 bg-brand-ivory/50 border border-brand-border rounded-xl text-xs text-brand-navy focus:outline-none focus:border-brand-rose"
              >
                <option value="spent_high">Highest Amount Spent</option>
                <option value="orders_high">Most Orders</option>
                <option value="newest">Most Recent</option>
                <option value="name_asc">Name (A–Z)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Users List */}
      <div className="bg-white rounded-3xl border border-brand-border shadow-luxury overflow-hidden">
        <div className="px-6 py-4 border-b border-brand-border bg-brand-ivory/40 flex items-center justify-between">
          <p className="text-xs uppercase tracking-wider font-semibold text-brand-navy">
            Showing {filteredUsers.length} of {users.length} Users
          </p>
          <span className="text-[11px] text-brand-muted hidden sm:inline">
            Click view details to inspect address &amp; order history
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-brand-muted space-y-3">
            <RefreshCw className="w-8 h-8 animate-spin text-brand-rose mx-auto" />
            <p className="text-xs font-medium">Loading users and order totals...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-ivory border border-brand-border flex items-center justify-center mx-auto mb-3 text-brand-muted">
              <Users className="w-6 h-6" />
            </div>
            <h2 className="font-serif text-lg text-brand-navy font-normal mb-1">
              No matching users found
            </h2>
            <p className="text-xs text-brand-muted max-w-sm mx-auto mb-4 font-light">
              Users appear here automatically when patrons sign up or place an order.
            </p>
            {(searchQuery || accountFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setAccountFilter('all');
                }}
                className="px-4 py-2 bg-brand-navy text-brand-champagne rounded-xl text-xs uppercase tracking-wider font-semibold"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-brand-border">
            {filteredUsers.map((user) => {
              const fullAddress = formatAddress(user);
              const initial = (user.fullName || user.email || 'P').charAt(0).toUpperCase();

              return (
                <div
                  key={user.id || user.email}
                  className="p-4 sm:p-5 hover:bg-brand-ivory/30 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  {/* Left: User Identity & Details */}
                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-brand-navy text-brand-champagne flex items-center justify-center font-serif text-lg font-semibold shrink-0">
                      {initial}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-base text-brand-navy font-medium truncate">
                          {user.fullName}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                            user.isRegistered
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-brand-ivory text-brand-muted border-brand-border'
                          }`}
                        >
                          {user.isRegistered ? 'Registered' : 'Checkout Patron'}
                        </span>
                        {user.pendingAmount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-2.5 h-2.5" />
                            <span>{formatINR(user.pendingAmount)} Pending</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-brand-muted">
                        <span className="inline-flex items-center gap-1 text-brand-navy">
                          <Mail className="w-3.5 h-3.5 text-brand-rose shrink-0" />
                          <span className="truncate max-w-[240px]">{user.email}</span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(user.email, 'Email')}
                            className="text-brand-muted hover:text-brand-navy ml-0.5"
                            title="Copy email"
                            aria-label={`Copy email for ${user.fullName}`}
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </span>

                        {user.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-brand-champagne shrink-0" />
                            <span>{user.phone}</span>
                          </span>
                        )}
                      </div>

                      {fullAddress && (
                        <p className="text-[11px] text-brand-muted flex items-start gap-1 leading-snug">
                          <MapPin className="w-3.5 h-3.5 text-brand-rose/70 shrink-0 mt-0.5" />
                          <span className="line-clamp-1">{fullAddress}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Orders, Total Spent & Details CTA */}
                  <div className="flex items-center justify-between lg:justify-end gap-5 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-brand-border/60">
                    <div className="text-left lg:text-right">
                      <span className="text-[10px] uppercase tracking-wider text-brand-muted font-semibold block">
                        Total Spent ({user.orderCount} {user.orderCount === 1 ? 'order' : 'orders'})
                      </span>
                      <span className="font-serif text-lg sm:text-xl font-semibold text-brand-navy">
                        {formatINR(user.totalSpent)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedUser(user)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-brand-border hover:border-brand-navy text-xs font-semibold text-brand-navy hover:bg-brand-ivory transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Details</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Native Accessible User Details Dialog */}
      <dialog
        ref={dialogRef}
        aria-labelledby="user-details-dialog-title"
        {...({ closedby: 'any' })}
        className="rounded-3xl max-w-2xl w-[calc(100%-1.5rem)] p-0 shadow-luxury border border-brand-border bg-white text-brand-navy m-auto overflow-hidden"
      >
        {selectedUser && (
          <div className="flex flex-col max-h-[85vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-brand-navy text-white flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-brand-champagne block">
                  {selectedUser.isRegistered ? 'Registered Patron Profile' : 'Customer Order Profile'}
                </span>
                <h1 id="user-details-dialog-title" className="font-serif text-xl text-white font-normal">
                  {selectedUser.fullName}
                </h1>
              </div>
              <form method="dialog">
                <button
                  type="submit"
                  className="p-2 text-white/70 hover:text-white rounded-full hover:bg-white/10 transition-colors"
                  aria-label="Close user details"
                >
                  <X className="w-5 h-5" />
                </button>
              </form>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto p-6 space-y-6 text-xs">
              {/* Spend Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-brand-ivory border border-brand-border">
                  <span className="text-[10px] uppercase tracking-wider text-brand-muted font-semibold block">
                    Total Amount Spent
                  </span>
                  <span className="font-serif text-xl font-semibold text-brand-navy mt-0.5 block">
                    {formatINR(selectedUser.totalSpent)}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-brand-ivory border border-brand-border">
                  <span className="text-[10px] uppercase tracking-wider text-brand-muted font-semibold block">
                    Orders Placed
                  </span>
                  <span className="font-serif text-xl font-semibold text-brand-navy mt-0.5 block">
                    {selectedUser.orderCount}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-brand-ivory border border-brand-border col-span-2 sm:col-span-1">
                  <span className="text-[10px] uppercase tracking-wider text-brand-muted font-semibold block">
                    Pending Payment
                  </span>
                  <span className={`font-serif text-xl font-semibold mt-0.5 block ${selectedUser.pendingAmount > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                    {formatINR(selectedUser.pendingAmount)}
                  </span>
                </div>
              </div>

              {/* Contact & Address */}
              <div className="p-4 rounded-2xl bg-brand-ivory/50 border border-brand-border space-y-2.5">
                <h2 className="font-serif text-base text-brand-navy font-medium">Contact &amp; Delivery Details</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-brand-muted block">Email</span>
                    <span className="font-medium text-brand-navy break-all">{selectedUser.email}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-brand-muted block">Phone</span>
                    <span className="font-medium text-brand-navy">{selectedUser.phone || 'Not provided'}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[10px] uppercase tracking-wider text-brand-muted block">Saved / Latest Address</span>
                    <span className="font-medium text-brand-navy">
                      {formatAddress(selectedUser) || 'No delivery address recorded yet'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Orders History */}
              <div className="space-y-3">
                <h2 className="font-serif text-base text-brand-navy font-medium">
                  Order History ({selectedUser.orders.length})
                </h2>

                {selectedUser.orders.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl bg-brand-ivory/40 border border-brand-border text-brand-muted">
                    <Package className="w-6 h-6 mx-auto mb-1.5 opacity-50" />
                    <p>This registered user has not placed any orders yet.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-brand-border rounded-2xl border border-brand-border overflow-hidden">
                    {selectedUser.orders.map((order) => {
                      const statusInfo = ORDER_STATUSES[order.status] || {
                        label: order.status || 'Confirmed',
                        badgeClass: 'bg-blue-50 text-blue-700 border-blue-200'
                      };
                      const dateStr = new Date(order.created_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric'
                      });

                      return (
                        <div key={order.order_ref || order.id} className="p-3.5 flex items-center justify-between gap-3 bg-white">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-brand-navy">#{order.order_ref}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusInfo.badgeClass}`}>
                                {statusInfo.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-brand-muted mt-0.5">
                              {dateStr} • {order.items?.length || 0} item{order.items?.length !== 1 ? 's' : ''}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="font-serif text-sm font-semibold text-brand-navy block">
                              {formatINR(order.grand_total || 0)}
                            </span>
                            <span className="text-[10px] uppercase tracking-wider text-brand-muted">
                              {order.payment_status === 'paid' ? 'Paid' : order.payment_status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 bg-brand-ivory border-t border-brand-border flex justify-end shrink-0">
              <form method="dialog">
                <button
                  type="submit"
                  className="px-5 py-2 bg-brand-navy text-white text-xs font-semibold rounded-xl hover:bg-brand-navy-light transition-colors"
                >
                  Close
                </button>
              </form>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
