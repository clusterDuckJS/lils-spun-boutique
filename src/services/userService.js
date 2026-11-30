import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { getAllOrders } from './orderService';

/**
 * Determine whether an order counts toward total spent (completed/confirmed/paid orders,
 * excluding cancelled or abandoned payment_pending sessions).
 */
function isPaidOrConfirmedOrder(order) {
  const status = (order.status || '').toLowerCase();
  const paymentStatus = (order.payment_status || '').toLowerCase();
  if (status === 'cancelled') return false;
  if (paymentStatus === 'paid') return true;
  return ['confirmed', 'processing', 'dispatched', 'out_for_delivery', 'delivered'].includes(status);
}

function isPendingPaymentOrder(order) {
  const status = (order.status || '').toLowerCase();
  const paymentStatus = (order.payment_status || '').toLowerCase();
  return status !== 'cancelled' && !isPaidOrConfirmedOrder(order) && paymentStatus === 'pending';
}

/**
 * Fetch all registered profiles + order history, merged by email into a unified
 * customer/user directory for the Admin Console.
 */
export async function getAdminUsersDirectory() {
  let profiles = [];
  let profilesError = null;

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        profiles = data;
      } else if (error) {
        profilesError = error.message;
        console.warn('Notice fetching profiles for admin directory:', error.message);
      }
    } catch (err) {
      profilesError = err.message;
      console.warn('Exception fetching profiles for admin directory:', err);
    }
  }

  const orders = await getAllOrders();
  const usersByEmail = new Map();

  // 1. Seed with registered user profiles
  for (const p of profiles) {
    const emailKey = (p.email || '').trim().toLowerCase();
    if (!emailKey) continue;

    usersByEmail.set(emailKey, {
      id: p.id,
      email: p.email || emailKey,
      fullName: p.full_name || p.email?.split('@')[0] || 'Registered Patron',
      phone: p.phone || '',
      address: p.address || '',
      city: p.city || '',
      state: p.state || '',
      pincode: p.pincode || '',
      isRegistered: true,
      joinedAt: p.created_at || null,
      orders: [],
      orderCount: 0,
      paidOrderCount: 0,
      totalSpent: 0,
      pendingAmount: 0,
      lastOrderAt: null
    });
  }

  // 2. Merge orders by customer_email (adds guest/order-only patrons & enriches missing details)
  for (const order of orders) {
    const emailKey = (order.customer_email || '').trim().toLowerCase();
    if (!emailKey) continue;

    let entry = usersByEmail.get(emailKey);
    if (!entry) {
      entry = {
        id: `guest-${emailKey}`,
        email: order.customer_email || emailKey,
        fullName: order.customer_name || emailKey.split('@')[0] || 'Boutique Patron',
        phone: order.customer_phone || '',
        address: order.shipping_address || '',
        city: order.city || '',
        state: order.state || '',
        pincode: order.pincode || '',
        isRegistered: false,
        joinedAt: order.created_at || null,
        orders: [],
        orderCount: 0,
        paidOrderCount: 0,
        totalSpent: 0,
        pendingAmount: 0,
        lastOrderAt: null
      };
      usersByEmail.set(emailKey, entry);
    } else {
      // Enrich missing profile fields from latest order
      if (!entry.fullName && order.customer_name) entry.fullName = order.customer_name;
      if (!entry.phone && order.customer_phone) entry.phone = order.customer_phone;
      if (!entry.address && order.shipping_address) entry.address = order.shipping_address;
      if (!entry.city && order.city) entry.city = order.city;
      if (!entry.state && order.state) entry.state = order.state;
      if (!entry.pincode && order.pincode) entry.pincode = order.pincode;
    }

    entry.orders.push(order);
    entry.orderCount += 1;

    const amount = Number(order.grand_total || 0);
    if (isPaidOrConfirmedOrder(order)) {
      entry.totalSpent += amount;
      entry.paidOrderCount += 1;
    } else if (isPendingPaymentOrder(order)) {
      entry.pendingAmount += amount;
    }

    if (!entry.lastOrderAt || new Date(order.created_at) > new Date(entry.lastOrderAt)) {
      entry.lastOrderAt = order.created_at;
    }
    if (!entry.joinedAt || new Date(order.created_at) < new Date(entry.joinedAt)) {
      entry.joinedAt = order.created_at;
    }
  }

  const users = Array.from(usersByEmail.values()).sort((a, b) => {
    if (b.totalSpent !== a.totalSpent) return b.totalSpent - a.totalSpent;
    return new Date(b.lastOrderAt || b.joinedAt || 0) - new Date(a.lastOrderAt || a.joinedAt || 0);
  });

  return {
    users,
    profilesCount: profiles.length,
    profilesError
  };
}
